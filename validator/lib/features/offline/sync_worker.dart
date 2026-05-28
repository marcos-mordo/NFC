import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/validator_repository.dart';
import 'offline_queue.dart';

/// Worker que envía la cola offline al backend en lotes cuando hay red.
///
/// Estrategia:
///   - Suscripción a `Connectivity().onConnectivityChanged`. Cuando pasa a online,
///     dispara un ciclo de sync.
///   - Adicionalmente, `triggerWhenOnline()` permite forzar un intento (lo
///     llama el controller tras encolar un viaje, por si la red volvió ya).
///   - Reintento con backoff exponencial 5s → 5min hasta vaciar la cola.
///   - Idempotente: el backend descarta duplicados por `localId`.
///   - Cancelable: `dispose()` cierra todo limpiamente.
class SyncWorker {
  SyncWorker(this._repo, this._queue) {
    _connectivitySub = Connectivity().onConnectivityChanged.listen((r) {
      final online = r.any((c) =>
          c == ConnectivityResult.wifi ||
          c == ConnectivityResult.mobile ||
          c == ConnectivityResult.ethernet);
      if (online) {
        triggerWhenOnline();
      } else {
        _online = false;
      }
    });
    // Disparar al arrancar — puede haber cola pendiente del cierre anterior.
    triggerWhenOnline();
  }

  static const _batchSize = 100;
  static const _maxBackoffSec = 300; // 5 min
  static const _startBackoffSec = 5;

  final ValidatorRepository _repo;
  final OfflineQueue _queue;
  late final StreamSubscription<List<ConnectivityResult>> _connectivitySub;

  bool _running = false;
  bool _online = true;
  int _backoffSec = _startBackoffSec;
  Timer? _retryTimer;

  void triggerWhenOnline() {
    _online = true;
    _backoffSec = _startBackoffSec;
    _retryTimer?.cancel();
    unawaited(_run());
  }

  Future<void> _run() async {
    if (_running) return;
    _running = true;
    try {
      while (_online) {
        final batch = await _queue.nextBatch(size: _batchSize);
        if (batch.isEmpty) break;

        try {
          final result = await _repo.syncBatch(
            batch.map((t) => t.toJson()).toList(growable: false),
          );
          // Eliminar todos los que el backend aceptó O marcó como duplicados
          // (esos ya estaban procesados). Los rejected se eliminan también
          // porque reintentarlos no va a cambiar el motivo (saldo insuficiente,
          // tarjeta bloqueada, etc.) — se loguean para análisis posterior.
          final toRemove = <String>[
            ...result.applied,
            ...result.duplicated,
            ...result.rejected,
          ];
          await _queue.removeByLocalIds(toRemove);
          _backoffSec = _startBackoffSec;
        } catch (_) {
          // Fallo de red: salir y programar reintento con backoff
          _scheduleRetry();
          break;
        }
      }
    } finally {
      _running = false;
    }
  }

  void _scheduleRetry() {
    _retryTimer?.cancel();
    _retryTimer = Timer(Duration(seconds: _backoffSec), () {
      _backoffSec = (_backoffSec * 2).clamp(_startBackoffSec, _maxBackoffSec);
      unawaited(_run());
    });
  }

  Future<void> dispose() async {
    _retryTimer?.cancel();
    await _connectivitySub.cancel();
  }
}

final syncWorkerProvider = Provider<SyncWorker>((ref) {
  final worker = SyncWorker(
    ref.watch(validatorRepositoryProvider),
    ref.watch(offlineQueueProvider),
  );
  ref.onDispose(worker.dispose);
  return worker;
});

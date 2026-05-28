import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nfc_manager/nfc_manager.dart';

import '../../core/validator_repository.dart';
import '../offline/offline_queue.dart';
import '../offline/sync_worker.dart';

/// Estado del boarding (lo que pinta `BoardingScreen`).
sealed class BoardingUiState {
  const BoardingUiState();
}

class BoardingIdle extends BoardingUiState {
  const BoardingIdle();
}

class BoardingProcessing extends BoardingUiState {
  const BoardingProcessing();
}

class BoardingAllow extends BoardingUiState {
  const BoardingAllow({required this.fareCents, this.newBalanceCents, this.fraudScore = 0, this.queuedOffline = false});
  final int fareCents;
  final int? newBalanceCents;
  final int fraudScore;
  final bool queuedOffline;
}

class BoardingDeny extends BoardingUiState {
  const BoardingDeny(this.reason);
  final String reason;
}

/// Controlador del flujo de boarding del validador.
///
///  1. Lee NFC continuamente en background (`NfcManager.startSession`).
///  2. Cuando detecta un UID, lanza `processUid` → online o cola offline.
///  3. La UI muestra `Allow` / `Deny` durante 3 segundos y vuelve a idle.
class BoardingController extends StateNotifier<BoardingUiState> {
  BoardingController(this._repo, this._queue, this._sync) : super(const BoardingIdle()) {
    unawaited(_startNfcLoop());
  }

  static const _feedbackDuration = Duration(seconds: 3);

  final ValidatorRepository _repo;
  final OfflineQueue _queue;
  final SyncWorker _sync;

  bool _scanning = false;
  Timer? _resetTimer;

  Future<void> _startNfcLoop() async {
    if (!await NfcManager.instance.isAvailable()) return;
    _scanning = true;
    await NfcManager.instance.startSession(
      pollingOptions: <NfcPollingOption>{NfcPollingOption.iso14443, NfcPollingOption.iso15693},
      onDiscovered: (tag) async {
        final uid = _extractUid(tag);
        if (uid != null) {
          await processUid(uid);
        }
      },
    );
  }

  Future<void> stopNfcLoop() async {
    if (!_scanning) return;
    _scanning = false;
    await NfcManager.instance.stopSession();
  }

  Future<void> processUid(String uid) async {
    _resetTimer?.cancel();
    state = const BoardingProcessing();
    try {
      final result = await _repo.board(uid: uid);
      if (result.duplicated) {
        // ignorar — fue un rebote NFC
        _scheduleReset();
        return;
      }
      if (result.allow) {
        state = BoardingAllow(
          fareCents: result.fareCents ?? 0,
          newBalanceCents: result.newBalanceCents,
          fraudScore: result.fraudScore,
        );
      } else {
        state = BoardingDeny(result.errorMessage ?? 'Acceso denegado');
      }
    } catch (e) {
      // Sin red → encolar offline. La cola lo enviará al recuperar conexión.
      await _queue.enqueue(uid: uid, virtualToken: null, boardedAt: DateTime.now());
      _sync.triggerWhenOnline();
      state = const BoardingAllow(
        fareCents: 0,
        queuedOffline: true,
      );
    }
    _scheduleReset();
  }

  Future<void> processVirtualToken(String token) async {
    _resetTimer?.cancel();
    state = const BoardingProcessing();
    try {
      final result = await _repo.board(virtualToken: token);
      if (result.duplicated) {
        _scheduleReset();
        return;
      }
      if (result.allow) {
        state = BoardingAllow(
          fareCents: result.fareCents ?? 0,
          newBalanceCents: result.newBalanceCents,
          fraudScore: result.fraudScore,
        );
      } else {
        state = BoardingDeny(result.errorMessage ?? 'Token inválido');
      }
    } catch (e) {
      await _queue.enqueue(uid: null, virtualToken: token, boardedAt: DateTime.now());
      _sync.triggerWhenOnline();
      state = const BoardingAllow(fareCents: 0, queuedOffline: true);
    }
    _scheduleReset();
  }

  void _scheduleReset() {
    _resetTimer?.cancel();
    _resetTimer = Timer(_feedbackDuration, () {
      state = const BoardingIdle();
    });
  }

  String? _extractUid(NfcTag tag) {
    final data = tag.data as Map<dynamic, dynamic>?;
    if (data == null) return null;
    final candidates = <List<int>?>[
      _bytes(data['mifare']?['identifier']),
      _bytes(data['nfca']?['identifier']),
      _bytes(data['iso7816']?['identifier']),
      _bytes(data['nfcb']?['identifier']),
      _bytes(data['nfcv']?['identifier']),
    ];
    for (final bytes in candidates) {
      if (bytes != null && bytes.isNotEmpty) {
        return bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join().toUpperCase();
      }
    }
    return null;
  }

  List<int>? _bytes(dynamic raw) {
    if (raw == null) return null;
    if (raw is List<int>) return raw;
    if (raw is List) return raw.whereType<int>().toList();
    return null;
  }

  @override
  void dispose() {
    _resetTimer?.cancel();
    unawaited(stopNfcLoop());
    super.dispose();
  }
}

final boardingControllerProvider =
    StateNotifierProvider<BoardingController, BoardingUiState>((ref) {
  return BoardingController(
    ref.watch(validatorRepositoryProvider),
    ref.watch(offlineQueueProvider),
    ref.watch(syncWorkerProvider),
  );
});

import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/auth/auth_storage.dart';
import '../data/virtual_card_repository.dart';

/// Estado expuesto por [VirtualCardController].
sealed class VirtualCardUiState {
  const VirtualCardUiState();
}

class VirtualCardLoading extends VirtualCardUiState {
  const VirtualCardLoading();
}

class VirtualCardError extends VirtualCardUiState {
  const VirtualCardError(this.message);
  final String message;
}

class VirtualCardActive extends VirtualCardUiState {
  const VirtualCardActive({
    required this.virtualCardId,
    required this.token,
    required this.expiresAt,
    required this.ttlSeconds,
  });

  final String virtualCardId;
  final String token;
  final DateTime expiresAt;
  final int ttlSeconds;
}

/// Controlador de la tarjeta virtual.
///
/// Responsabilidades:
///   1. Provisionar la tarjeta virtual al primer uso (o reusar la existente).
///   2. Rotar el token cada `ttlSeconds - 5` segundos: la app siempre tiene
///      un token fresco listo cuando se acerca al validador.
///   3. En Android, inyectar el token activo al `HceCardService` nativo vía
///      MethodChannel para que el servicio responda APDUs sin la app abierta.
///
/// El timer se cancela al disponer el provider (ej: cuando el usuario sale
/// de la pantalla) — para no quemar batería y no consumir tokens innecesarios.
class VirtualCardController extends StateNotifier<VirtualCardUiState> {
  VirtualCardController(this._repo, this._storage) : super(const VirtualCardLoading()) {
    unawaited(start());
  }

  static const _hceChannel = MethodChannel('nfctransporte/hce');
  final VirtualCardRepository _repo;
  final AuthStorage _storage;

  Timer? _rotationTimer;
  String? _virtualCardId;

  Future<void> start() async {
    state = const VirtualCardLoading();
    try {
      final deviceId = await _ensureDeviceId();
      final vc = await _repo.provision(deviceFingerprint: deviceId);
      _virtualCardId = vc.id;
      await _issueAndSchedule();
    } on ApiException catch (e) {
      state = VirtualCardError(e.userMessage);
    } catch (_) {
      state = const VirtualCardError('No se pudo activar la tarjeta virtual');
    }
  }

  Future<void> _issueAndSchedule() async {
    final id = _virtualCardId;
    if (id == null) return;
    try {
      final tok = await _repo.issueToken(id);
      state = VirtualCardActive(
        virtualCardId: id,
        token: tok.token,
        expiresAt: tok.expiresAt,
        ttlSeconds: tok.ttlSeconds,
      );

      // En Android, inyectar al HCE service nativo para que responda APDUs
      if (Platform.isAndroid) {
        unawaited(_pushTokenToHce(tok.token, tok.expiresAt));
      }

      // Programar siguiente rotación 5 segundos antes de expirar
      _rotationTimer?.cancel();
      final delay = Duration(seconds: (tok.ttlSeconds - 5).clamp(15, 600));
      _rotationTimer = Timer(delay, _issueAndSchedule);
    } on ApiException catch (e) {
      state = VirtualCardError(e.userMessage);
    } catch (_) {
      state = const VirtualCardError('Error rotando el token');
    }
  }

  Future<void> _pushTokenToHce(String token, DateTime expiresAt) async {
    try {
      await _hceChannel.invokeMethod<void>('setToken', <String, dynamic>{
        'token': token,
        'expiresAt': expiresAt.toIso8601String(),
      });
    } on PlatformException catch (e) {
      // Si el servicio nativo no está disponible (versión sin HCE), no es fatal.
      // La pantalla muestra QR igual y el usuario puede pagar así.
      // En fase 2.B+ logueamos a Sentry.
      // ignore: avoid_print
      print('HCE bridge no disponible: ${e.message}');
    }
  }

  /// Fingerprint estable del dispositivo. Lo persistimos en secure storage —
  /// sirve también para detectar instalación nueva (token re-emitido).
  Future<String> _ensureDeviceId() async {
    final existing = await _storage.readDeviceId();
    if (existing != null && existing.isNotEmpty) return existing;
    // Generamos UUID v4-ish (no necesitamos true uuid, basta para fingerprint).
    final id = 'dev-${DateTime.now().microsecondsSinceEpoch.toRadixString(36)}-'
        '${(DateTime.now().millisecondsSinceEpoch ^ 0xDEAD).toRadixString(36)}';
    await _storage.writeDeviceId(id);
    return id;
  }

  @override
  void dispose() {
    _rotationTimer?.cancel();
    if (Platform.isAndroid) {
      _hceChannel.invokeMethod<void>('clearToken').catchError((_) {});
    }
    super.dispose();
  }
}

final virtualCardControllerProvider =
    StateNotifierProvider.autoDispose<VirtualCardController, VirtualCardUiState>((ref) {
  return VirtualCardController(
    ref.watch(virtualCardRepositoryProvider),
    ref.watch(authStorageProvider),
  );
});

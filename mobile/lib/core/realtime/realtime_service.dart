import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:logger/logger.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

import '../auth/auth_storage.dart';
import '../env.dart';
import 'realtime_event.dart';

/// Cliente Socket.IO conectado al namespace `/ws` del backend.
///
/// Características:
///   - Autenticación por `auth.token` con el access token actual.
///   - Reconexión automática con backoff exponencial (manejada por socket_io_client).
///   - Stream broadcast multiplexado de [RealtimeEvent]. Múltiples partes
///     de la app pueden suscribirse sin colisionar.
///   - Reinicio limpio al cambiar el token (post-refresh) o al logout.
class RealtimeService {
  RealtimeService(this._storage);

  final AuthStorage _storage;
  final Logger _log = Logger(printer: SimplePrinter());
  final StreamController<RealtimeEvent> _controller = StreamController<RealtimeEvent>.broadcast();

  io.Socket? _socket;

  /// Stream broadcast de eventos. Mientras nadie escuche, los eventos se
  /// descartan — comportamiento deseado (no nos interesa colear backlogs).
  Stream<RealtimeEvent> get events => _controller.stream;

  /// Conecta si hay token y aún no estamos conectados. Idempotente.
  Future<void> connect() async {
    if (_socket?.connected ?? false) return;
    final token = await _storage.readAccessToken();
    if (token == null || token.isEmpty) {
      _log.w('Realtime: no hay access token, no conectamos');
      return;
    }

    _socket?.dispose();
    final socket = io.io(
      '${AppEnv.wsUrl}/ws',
      io.OptionBuilder()
          .setTransports(<String>['websocket'])
          .disableAutoConnect()
          .setAuth(<String, String>{'token': token})
          .enableReconnection()
          .setReconnectionAttempts(0) // 0 = ilimitados; backoff exponencial
          .setReconnectionDelay(2000)
          .setReconnectionDelayMax(30000)
          .build(),
    );

    socket
      ..onConnect((_) {
        _log.i('Realtime conectado');
        _controller.add(const RealtimeEvent.connectionState(connected: true));
      })
      ..onDisconnect((reason) {
        _log.w('Realtime desconectado: $reason');
        _controller.add(RealtimeEvent.connectionState(connected: false, reason: reason as String?));
      })
      ..onConnectError((err) => _log.w('Realtime error de conexión: $err'))
      ..on('balance:updated', _handleBalanceUpdated)
      ..on('trip:boarded', _handleTripBoarded)
      ..on('notification:new', _handleNotificationNew)
      ..connect();

    _socket = socket;
  }

  Future<void> reconnectWithNewToken() async {
    await disconnect();
    await connect();
  }

  Future<void> disconnect() async {
    _socket?.disconnect();
    _socket?.dispose();
    _socket = null;
  }

  void dispose() {
    _socket?.dispose();
    _controller.close();
  }

  // ----- handlers -----
  void _handleBalanceUpdated(dynamic data) {
    if (data is! Map) return;
    final map = Map<String, dynamic>.from(data as Map);
    final inner = map['data'] is Map ? Map<String, dynamic>.from(map['data'] as Map) : map;
    _controller.add(RealtimeEvent.balanceUpdated(
      newBalanceCents: (inner['amountCents'] ?? inner['newBalanceCents'] ?? 0) as int,
      cardId: inner['cardId'] as String?,
      transactionId: inner['transactionId'] as String?,
    ));
  }

  void _handleTripBoarded(dynamic data) {
    if (data is! Map) return;
    final map = Map<String, dynamic>.from(data as Map);
    _controller.add(RealtimeEvent.tripBoarded(
      tripId: map['tripId'] as String? ?? '',
      fareCents: (map['fareCents'] ?? 0) as int,
      newBalanceCents: (map['newBalanceCents'] ?? 0) as int,
    ));
  }

  void _handleNotificationNew(dynamic data) {
    if (data is! Map) return;
    final map = Map<String, dynamic>.from(data as Map);
    _controller.add(RealtimeEvent.notificationNew(
      notificationId: map['notificationId'] as String? ?? '',
      title: map['title'] as String? ?? '',
      body: map['body'] as String? ?? '',
    ));
  }
}

final realtimeServiceProvider = Provider<RealtimeService>((ref) {
  final service = RealtimeService(ref.watch(authStorageProvider));
  ref.onDispose(service.dispose);
  return service;
});

import 'package:freezed_annotation/freezed_annotation.dart';

part 'realtime_event.freezed.dart';

/// Eventos servidor → cliente recibidos por el WebSocket.
///
/// Mantenido como sealed class para que el consumidor pueda hacer pattern
/// matching exhaustivo y nunca olvidar manejar un caso nuevo.
@freezed
sealed class RealtimeEvent with _$RealtimeEvent {
  const factory RealtimeEvent.balanceUpdated({
    required int newBalanceCents,
    String? cardId,
    String? transactionId,
  }) = RealtimeBalanceUpdated;

  const factory RealtimeEvent.tripBoarded({
    required String tripId,
    required int fareCents,
    required int newBalanceCents,
  }) = RealtimeTripBoarded;

  const factory RealtimeEvent.notificationNew({
    required String notificationId,
    required String title,
    required String body,
  }) = RealtimeNotificationNew;

  const factory RealtimeEvent.connectionState({
    required bool connected,
    String? reason,
  }) = RealtimeConnectionState;
}

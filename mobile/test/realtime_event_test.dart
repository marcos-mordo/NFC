import 'package:flutter_test/flutter_test.dart';
import 'package:nfc_transporte/core/realtime/realtime_event.dart';

/// Verifica que el pattern matching exhaustivo de `RealtimeEvent` cubra
/// todas las variantes — útil para detectar nuevas variantes no manejadas.
void main() {
  test('balanceUpdated tiene todos los campos', () {
    const e = RealtimeEvent.balanceUpdated(
      newBalanceCents: 1234,
      cardId: 'c1',
      transactionId: 't1',
    );
    expect(e, isA<RealtimeBalanceUpdated>());
    final v = e as RealtimeBalanceUpdated;
    expect(v.newBalanceCents, 1234);
    expect(v.cardId, 'c1');
  });

  test('switch exhaustivo cubre todas las variantes', () {
    final events = <RealtimeEvent>[
      const RealtimeEvent.balanceUpdated(newBalanceCents: 100),
      const RealtimeEvent.tripBoarded(tripId: 't', fareCents: 130, newBalanceCents: 0),
      const RealtimeEvent.notificationNew(notificationId: 'n', title: 'T', body: 'B'),
      const RealtimeEvent.connectionState(connected: true),
    ];
    final labels = <String>[];
    for (final e in events) {
      labels.add(switch (e) {
        RealtimeBalanceUpdated() => 'balance',
        RealtimeTripBoarded() => 'trip',
        RealtimeNotificationNew() => 'notification',
        RealtimeConnectionState() => 'connection',
      });
    }
    expect(labels, <String>['balance', 'trip', 'notification', 'connection']);
  });
}

import 'package:freezed_annotation/freezed_annotation.dart';

part 'card.freezed.dart';
part 'card.g.dart';

/// Tipos válidos de tarjeta — alineado con el enum `CardType` del backend.
enum CardType { PHYSICAL_NFC, VIRTUAL_HCE, VIRTUAL_QR }

enum CardStatus { ACTIVE, BLOCKED, LOST, EXPIRED, PENDING_ACTIVATION }

/// Saldo embebido. `version` es el contador de optimistic locking — útil para
/// detectar updates remotos vs locales.
@freezed
class Balance with _$Balance {
  const factory Balance({
    required String id,
    required String cardId,
    required int amountCents,
    @Default('EUR') String currency,
    required int version,
    DateTime? lastMovementAt,
  }) = _Balance;

  factory Balance.fromJson(Map<String, dynamic> json) => _$BalanceFromJson(json);
}

@freezed
class TransportCard with _$TransportCard {
  const factory TransportCard({
    required String id,
    required CardType type,
    required CardStatus status,
    String? uid,
    String? serialNumber,
    String? alias,
    DateTime? activatedAt,
    DateTime? blockedAt,
    String? blockReason,
    Balance? balance,
  }) = _TransportCard;

  factory TransportCard.fromJson(Map<String, dynamic> json) => _$TransportCardFromJson(json);
}

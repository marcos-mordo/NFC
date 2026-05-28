import 'package:freezed_annotation/freezed_annotation.dart';

part 'recharge.freezed.dart';
part 'recharge.g.dart';

/// Métodos de pago aceptados por el backend. Coincide con `PaymentMethod` enum.
enum PaymentMethod { CARD_STRIPE, GOOGLE_PAY, APPLE_PAY }

@freezed
class RechargeIntent with _$RechargeIntent {
  const factory RechargeIntent({
    required String transactionId,
    required String externalId,
    String? clientSecret,
    required int amountCents,
    required String currency,
    required String gateway,
  }) = _RechargeIntent;

  factory RechargeIntent.fromJson(Map<String, dynamic> json) => _$RechargeIntentFromJson(json);
}

@freezed
class RechargeHistoryItem with _$RechargeHistoryItem {
  const factory RechargeHistoryItem({
    required String id,
    required int amountCents,
    required String paymentMethod,
    required String source,
    required DateTime createdAt,
  }) = _RechargeHistoryItem;

  factory RechargeHistoryItem.fromJson(Map<String, dynamic> json) =>
      _$RechargeHistoryItemFromJson(json);
}

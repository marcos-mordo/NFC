import 'package:freezed_annotation/freezed_annotation.dart';

part 'virtual_card.freezed.dart';
part 'virtual_card.g.dart';

@freezed
class VirtualCard with _$VirtualCard {
  const factory VirtualCard({
    required String id,
    required String userId,
    required String cardId,
    required String platform,
    required int rotationCount,
    DateTime? tokenExpiresAt,
    @Default(true) bool isActive,
  }) = _VirtualCard;

  factory VirtualCard.fromJson(Map<String, dynamic> json) => _$VirtualCardFromJson(json);
}

/// Token efímero emitido para ser leído por el validador (QR o inyectado al HCE).
@freezed
class VirtualCardToken with _$VirtualCardToken {
  const factory VirtualCardToken({
    required String token,
    required DateTime expiresAt,
    required int ttlSeconds,
  }) = _VirtualCardToken;

  factory VirtualCardToken.fromJson(Map<String, dynamic> json) => _$VirtualCardTokenFromJson(json);
}

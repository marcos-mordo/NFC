import 'package:freezed_annotation/freezed_annotation.dart';

part 'trip.freezed.dart';
part 'trip.g.dart';

enum TripStatus { IN_PROGRESS, COMPLETED, CANCELLED, FRAUD_FLAGGED }

@freezed
class LineSummary with _$LineSummary {
  const factory LineSummary({
    required String code,
    required String name,
    String? color,
  }) = _LineSummary;

  factory LineSummary.fromJson(Map<String, dynamic> json) => _$LineSummaryFromJson(json);
}

@freezed
class Trip with _$Trip {
  const factory Trip({
    required String id,
    required String cardId,
    String? userId,
    String? validatorId,
    required int fareCents,
    required TripStatus status,
    required DateTime boardedAt,
    DateTime? alightedAt,
    LineSummary? line,
    int? fraudScore,
  }) = _Trip;

  factory Trip.fromJson(Map<String, dynamic> json) => _$TripFromJson(json);
}

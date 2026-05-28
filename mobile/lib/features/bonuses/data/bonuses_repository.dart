import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';

class FarePlanDto {
  const FarePlanDto({
    required this.id,
    required this.code,
    required this.name,
    required this.priceCents,
    this.description,
    this.tripsIncluded,
    this.validityDays,
  });

  factory FarePlanDto.fromJson(Map<String, dynamic> json) => FarePlanDto(
        id: json['id'] as String,
        code: json['code'] as String,
        name: json['name'] as String,
        priceCents: json['priceCents'] as int,
        description: json['description'] as String?,
        tripsIncluded: json['tripsIncluded'] as int?,
        validityDays: json['validityDays'] as int?,
      );

  final String id;
  final String code;
  final String name;
  final int priceCents;
  final String? description;
  final int? tripsIncluded;
  final int? validityDays;
}

class BonusPurchaseDto {
  const BonusPurchaseDto({
    required this.id,
    required this.farePlanCode,
    required this.farePlanName,
    required this.validFrom,
    this.tripsRemaining,
    this.validUntil,
  });

  factory BonusPurchaseDto.fromJson(Map<String, dynamic> json) {
    final plan = json['farePlan'] as Map<String, dynamic>?;
    return BonusPurchaseDto(
      id: json['id'] as String,
      farePlanCode: (plan?['code'] ?? '') as String,
      farePlanName: (plan?['name'] ?? '') as String,
      tripsRemaining: json['tripsRemaining'] as int?,
      validFrom: DateTime.parse(json['validFrom'] as String),
      validUntil: json['validUntil'] != null ? DateTime.parse(json['validUntil'] as String) : null,
    );
  }

  final String id;
  final String farePlanCode;
  final String farePlanName;
  final int? tripsRemaining;
  final DateTime validFrom;
  final DateTime? validUntil;
}

class BonusesRepository {
  BonusesRepository(this._client);

  final ApiClient _client;

  Future<List<FarePlanDto>> listPlans() async {
    try {
      final res = await _client.dio.get<List<dynamic>>('/fare-plans');
      return res.data!.cast<Map<String, dynamic>>().map(FarePlanDto.fromJson).toList(growable: false);
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<List<BonusPurchaseDto>> listMine() async {
    try {
      final res = await _client.dio.get<List<dynamic>>('/bonuses/mine');
      return res.data!
          .cast<Map<String, dynamic>>()
          .map(BonusPurchaseDto.fromJson)
          .toList(growable: false);
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<int> buy({required String cardId, required String farePlanCode}) async {
    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/bonuses/buy',
        data: <String, String>{'cardId': cardId, 'farePlanCode': farePlanCode},
      );
      return res.data!['newBalanceCents'] as int;
    } catch (e) {
      throw _client.mapError(e);
    }
  }
}

final bonusesRepositoryProvider = Provider<BonusesRepository>(
  (ref) => BonusesRepository(ref.watch(apiClientProvider)),
);

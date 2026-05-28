import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'api_client.dart';

/// Resultado de boarding (lo que pinta la pantalla de feedback).
class BoardResult {
  const BoardResult({
    required this.allow,
    this.tripId,
    this.fareCents,
    this.newBalanceCents,
    this.fraudScore = 0,
    this.duplicated = false,
    this.errorMessage,
  });

  factory BoardResult.fromJson(Map<String, dynamic> json) {
    return BoardResult(
      allow: (json['allow'] as bool?) ?? true,
      tripId: json['tripId'] as String?,
      fareCents: json['fareCents'] as int?,
      newBalanceCents: json['newBalanceCents'] as int?,
      fraudScore: (json['fraudScore'] as int?) ?? 0,
      duplicated: (json['duplicated'] as bool?) ?? false,
    );
  }

  factory BoardResult.denied(String reason) =>
      BoardResult(allow: false, errorMessage: reason);

  final bool allow;
  final String? tripId;
  final int? fareCents;
  final int? newBalanceCents;
  final int fraudScore;
  final bool duplicated;
  final String? errorMessage;
}

/// Configuración remota servida por `/v1/validators/config`.
class ValidatorConfig {
  const ValidatorConfig({
    required this.validatorId,
    required this.serialNumber,
    required this.defaultFareCents,
    required this.currency,
    required this.offlineMaxMinutes,
    this.lineId,
  });

  factory ValidatorConfig.fromJson(Map<String, dynamic> json) => ValidatorConfig(
        validatorId: json['validatorId'] as String,
        serialNumber: json['serialNumber'] as String,
        defaultFareCents: json['defaultFareCents'] as int,
        currency: json['currency'] as String,
        offlineMaxMinutes: json['offlineMaxMinutes'] as int,
        lineId: json['lineId'] as String?,
      );

  final String validatorId;
  final String serialNumber;
  final int defaultFareCents;
  final String currency;
  final int offlineMaxMinutes;
  final String? lineId;
}

class ValidatorRepository {
  ValidatorRepository(this._client);

  final ValidatorApiClient _client;

  Future<ValidatorConfig> getConfig() async {
    final res = await _client.dio.get<Map<String, dynamic>>('/validators/config');
    return ValidatorConfig.fromJson(res.data!);
  }

  Future<void> heartbeat({double? batteryPct}) async {
    await _client.dio.post<dynamic>(
      '/validators/heartbeat',
      data: <String, dynamic>{if (batteryPct != null) 'batteryPct': batteryPct},
    );
  }

  Future<BoardResult> board({String? uid, String? virtualToken, double? lat, double? lng}) async {
    final res = await _client.dio.post<Map<String, dynamic>>(
      '/validators/board',
      data: <String, dynamic>{
        if (uid != null) 'uid': uid,
        if (virtualToken != null) 'virtualToken': virtualToken,
        if (lat != null) 'lat': lat,
        if (lng != null) 'lng': lng,
      },
    );
    return BoardResult.fromJson(res.data!);
  }

  /// Envía un lote de viajes ejecutados offline. Devuelve `(applied, rejected, duplicated)`.
  Future<({List<String> applied, List<String> rejected, List<String> duplicated})> syncBatch(
    List<Map<String, dynamic>> trips,
  ) async {
    final res = await _client.dio.post<Map<String, dynamic>>(
      '/validators/sync/batch',
      data: <String, dynamic>{'trips': trips},
    );
    final body = res.data!;
    return (
      applied: (body['applied'] as List<dynamic>).cast<String>(),
      rejected: ((body['rejected'] as List<dynamic>)
              .cast<Map<String, dynamic>>())
          .map((m) => m['localId'] as String)
          .toList(),
      duplicated: (body['duplicated'] as List<dynamic>).cast<String>(),
    );
  }
}

final validatorRepositoryProvider = Provider<ValidatorRepository>(
  (ref) => ValidatorRepository(ref.watch(validatorApiClientProvider)),
);

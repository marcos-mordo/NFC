import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';

class LineDto {
  const LineDto({required this.id, required this.code, required this.name, this.color});

  factory LineDto.fromJson(Map<String, dynamic> json) => LineDto(
        id: json['id'] as String,
        code: json['code'] as String,
        name: json['name'] as String,
        color: json['color'] as String?,
      );

  final String id;
  final String code;
  final String name;
  final String? color;
}

class StopDto {
  const StopDto({
    required this.id,
    required this.name,
    required this.lat,
    required this.lng,
    required this.sequence,
  });

  factory StopDto.fromJson(Map<String, dynamic> json) => StopDto(
        id: json['id'] as String,
        name: json['name'] as String,
        lat: (json['lat'] as num).toDouble(),
        lng: (json['lng'] as num).toDouble(),
        sequence: json['sequence'] as int,
      );

  final String id;
  final String name;
  final double lat;
  final double lng;
  final int sequence;
}

class NetworkRepository {
  NetworkRepository(this._client);

  final ApiClient _client;

  Future<List<LineDto>> listLines() async {
    try {
      final res = await _client.dio.get<List<dynamic>>('/lines');
      return res.data!.cast<Map<String, dynamic>>().map(LineDto.fromJson).toList(growable: false);
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<List<StopDto>> stopsForLine(String lineId) async {
    try {
      final res = await _client.dio.get<Map<String, dynamic>>('/lines/$lineId');
      final routes = (res.data?['routes'] as List<dynamic>? ?? <dynamic>[])
          .cast<Map<String, dynamic>>();
      final allStops = <StopDto>[];
      for (final route in routes) {
        final stops = (route['stops'] as List<dynamic>? ?? <dynamic>[])
            .cast<Map<String, dynamic>>()
            .map(StopDto.fromJson);
        allStops.addAll(stops);
      }
      return allStops;
    } catch (e) {
      throw _client.mapError(e);
    }
  }
}

final networkRepositoryProvider = Provider<NetworkRepository>(
  (ref) => NetworkRepository(ref.watch(apiClientProvider)),
);

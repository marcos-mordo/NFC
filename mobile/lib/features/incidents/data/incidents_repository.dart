import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';

/// Repositorio de incidencias. Modelo ligero porque la app solo crea y lista
/// las suyas — los detalles complejos viven en el admin.
class IncidentsRepository {
  IncidentsRepository(this._client);

  final ApiClient _client;

  Future<Map<String, dynamic>> create({
    required String category,
    required String title,
    required String description,
    String? severity,
    String? cardId,
    String? tripId,
  }) async {
    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/incidents',
        data: <String, dynamic>{
          'category': category,
          'title': title,
          'description': description,
          if (severity != null) 'severity': severity,
          if (cardId != null) 'cardId': cardId,
          if (tripId != null) 'tripId': tripId,
        },
      );
      return res.data!;
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<List<Map<String, dynamic>>> listMine({int limit = 50}) async {
    try {
      final res = await _client.dio.get<List<dynamic>>(
        '/incidents/mine',
        queryParameters: <String, int>{'limit': limit},
      );
      return res.data!.cast<Map<String, dynamic>>();
    } catch (e) {
      throw _client.mapError(e);
    }
  }
}

final incidentsRepositoryProvider = Provider<IncidentsRepository>(
  (ref) => IncidentsRepository(ref.watch(apiClientProvider)),
);

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/models/trip.dart';

class TripsRepository {
  TripsRepository(this._client);

  final ApiClient _client;

  Future<List<Trip>> listMine({int limit = 50}) async {
    try {
      final res = await _client.dio.get<List<dynamic>>(
        '/trips/mine',
        queryParameters: <String, int>{'limit': limit},
      );
      return res.data!
          .cast<Map<String, dynamic>>()
          .map(Trip.fromJson)
          .toList(growable: false);
    } catch (e) {
      throw _client.mapError(e);
    }
  }
}

final tripsRepositoryProvider = Provider<TripsRepository>(
  (ref) => TripsRepository(ref.watch(apiClientProvider)),
);

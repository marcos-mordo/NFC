import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/models/recharge.dart';

class RechargesRepository {
  RechargesRepository(this._client);

  final ApiClient _client;

  Future<RechargeIntent> createIntent({
    required String cardId,
    required int amountCents,
    required PaymentMethod method,
    String? idempotencyKey,
  }) async {
    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/recharges',
        data: <String, dynamic>{
          'cardId': cardId,
          'amountCents': amountCents,
          'paymentMethod': method.name,
          if (idempotencyKey != null) 'idempotencyKey': idempotencyKey,
        },
      );
      return RechargeIntent.fromJson(res.data!);
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<List<RechargeHistoryItem>> listMine({int limit = 50}) async {
    try {
      final res = await _client.dio.get<List<dynamic>>(
        '/recharges/mine',
        queryParameters: <String, int>{'limit': limit},
      );
      return res.data!
          .cast<Map<String, dynamic>>()
          .map(RechargeHistoryItem.fromJson)
          .toList(growable: false);
    } catch (e) {
      throw _client.mapError(e);
    }
  }
}

final rechargesRepositoryProvider = Provider<RechargesRepository>(
  (ref) => RechargesRepository(ref.watch(apiClientProvider)),
);

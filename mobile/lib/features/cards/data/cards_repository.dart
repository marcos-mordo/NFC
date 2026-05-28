import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/models/card.dart';

/// Repositorio de tarjetas físicas + virtuales (estado del catálogo del usuario).
class CardsRepository {
  CardsRepository(this._client);

  final ApiClient _client;

  /// Devuelve todas las tarjetas asociadas al usuario actual.
  Future<List<TransportCard>> listMine() async {
    try {
      final res = await _client.dio.get<List<dynamic>>('/cards/mine');
      return res.data!
          .cast<Map<String, dynamic>>()
          .map(TransportCard.fromJson)
          .toList(growable: false);
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  /// Resuelve una tarjeta por UID hex (típicamente leído por NFC).
  Future<TransportCard> scanUid(String uid) async {
    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/cards/scan',
        data: <String, String>{'uid': uid},
      );
      return TransportCard.fromJson(res.data!);
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  /// Saldo en vivo. Se invoca al refrescar manualmente; en condiciones normales
  /// el saldo llega vía evento `balance:updated` del WebSocket.
  Future<Balance> getBalance(String cardId) async {
    try {
      final res = await _client.dio.get<Map<String, dynamic>>('/balances/cards/$cardId');
      return Balance.fromJson(res.data!);
    } catch (e) {
      throw _client.mapError(e);
    }
  }
}

final cardsRepositoryProvider = Provider<CardsRepository>(
  (ref) => CardsRepository(ref.watch(apiClientProvider)),
);

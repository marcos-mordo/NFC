import 'dart:io' show Platform;

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/models/virtual_card.dart';

/// Provisión y rotación de tokens de la tarjeta virtual.
///
///  - `provision`: idempotente por (userId, deviceFingerprint). Llamarlo en
///    el primer arranque tras login y guardar el id devuelto.
///  - `issueToken`: emite un token nuevo y revoca el anterior. Es la operación
///    que disparamos cada N segundos para rotar HCE/QR.
class VirtualCardRepository {
  VirtualCardRepository(this._client);

  final ApiClient _client;

  Future<VirtualCard> provision({required String deviceFingerprint}) async {
    final platform = Platform.isAndroid ? 'android' : 'ios';
    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/virtual-cards/provision',
        data: <String, String>{
          'platform': platform,
          'deviceFingerprint': deviceFingerprint,
        },
      );
      return VirtualCard.fromJson(res.data!);
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<VirtualCardToken> issueToken(String virtualCardId) async {
    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/virtual-cards/$virtualCardId/token',
      );
      return VirtualCardToken.fromJson(res.data!);
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<void> revoke(String virtualCardId) async {
    try {
      await _client.dio.delete<dynamic>('/virtual-cards/$virtualCardId');
    } catch (e) {
      throw _client.mapError(e);
    }
  }
}

final virtualCardRepositoryProvider = Provider<VirtualCardRepository>(
  (ref) => VirtualCardRepository(ref.watch(apiClientProvider)),
);

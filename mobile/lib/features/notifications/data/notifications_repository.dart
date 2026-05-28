import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/models/notification.dart';

class NotificationsRepository {
  NotificationsRepository(this._client);

  final ApiClient _client;

  Future<List<AppNotification>> listMine({int limit = 50}) async {
    try {
      final res = await _client.dio.get<List<dynamic>>(
        '/notifications',
        queryParameters: <String, int>{'limit': limit},
      );
      return res.data!
          .cast<Map<String, dynamic>>()
          .map(AppNotification.fromJson)
          .toList(growable: false);
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<int> unreadCount() async {
    try {
      final res = await _client.dio.get<Map<String, dynamic>>('/notifications/unread-count');
      return res.data!['count'] as int;
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<void> markRead(String id) async {
    try {
      await _client.dio.post<dynamic>('/notifications/$id/read');
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<void> markAllRead() async {
    try {
      await _client.dio.post<dynamic>('/notifications/read-all');
    } catch (e) {
      throw _client.mapError(e);
    }
  }
}

final notificationsRepositoryProvider = Provider<NotificationsRepository>(
  (ref) => NotificationsRepository(ref.watch(apiClientProvider)),
);

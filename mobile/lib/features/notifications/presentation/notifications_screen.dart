import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../core/models/notification.dart';
import '../data/notifications_repository.dart';

final notificationsProvider = FutureProvider.autoDispose<List<AppNotification>>((ref) {
  return ref.watch(notificationsRepositoryProvider).listMine(limit: 100);
});

final unreadCountProvider = FutureProvider.autoDispose<int>((ref) {
  return ref.watch(notificationsRepositoryProvider).unreadCount();
});

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final async = ref.watch(notificationsProvider);
    final dateFmt = DateFormat('dd MMM HH:mm', 'es_ES');

    return Scaffold(
      appBar: AppBar(
        title: const Text('Notificaciones'),
        actions: <Widget>[
          TextButton.icon(
            icon: const Icon(Icons.done_all, size: 18),
            label: const Text('Marcar todas'),
            onPressed: () async {
              await ref.read(notificationsRepositoryProvider).markAllRead();
              ref.invalidate(notificationsProvider);
              ref.invalidate(unreadCountProvider);
            },
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(notificationsProvider);
          ref.invalidate(unreadCountProvider);
        },
        child: async.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => Center(child: Text(e.toString())),
          data: (items) {
            if (items.isEmpty) {
              return Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: <Widget>[
                      Icon(Icons.notifications_none, size: 64, color: theme.colorScheme.outline),
                      const SizedBox(height: 16),
                      Text('Sin notificaciones', style: theme.textTheme.titleMedium),
                      const SizedBox(height: 8),
                      Text(
                        'Aquí verás avisos de recargas, viajes e incidencias.',
                        style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
                ),
              );
            }
            return ListView.separated(
              padding: const EdgeInsets.all(16),
              physics: const AlwaysScrollableScrollPhysics(),
              itemCount: items.length,
              separatorBuilder: (_, __) => const SizedBox(height: 8),
              itemBuilder: (_, i) {
                final n = items[i];
                final unread = n.readAt == null;
                return Card(
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: unread
                          ? theme.colorScheme.primaryContainer
                          : theme.colorScheme.surfaceContainerHighest,
                      child: Icon(
                        Icons.notifications_active_outlined,
                        color: unread ? theme.colorScheme.onPrimaryContainer : theme.colorScheme.onSurfaceVariant,
                      ),
                    ),
                    title: Text(
                      n.title,
                      style: TextStyle(fontWeight: unread ? FontWeight.w700 : FontWeight.w500),
                    ),
                    subtitle: Text(n.body),
                    trailing: Text(
                      dateFmt.format(n.createdAt.toLocal()),
                      style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                    ),
                    onTap: () async {
                      if (unread) {
                        await ref.read(notificationsRepositoryProvider).markRead(n.id);
                        ref.invalidate(notificationsProvider);
                        ref.invalidate(unreadCountProvider);
                      }
                    },
                  ),
                );
              },
            );
          },
        ),
      ),
    );
  }
}

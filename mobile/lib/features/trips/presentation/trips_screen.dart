import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../core/models/trip.dart';
import '../data/trips_repository.dart';

/// Provider que pagina viajes en bloques de 50. Usa [FutureProvider.family]
/// para mantener simple el caching — refresh con `ref.invalidate`.
final tripsFutureProvider = FutureProvider.autoDispose<List<Trip>>((ref) {
  return ref.watch(tripsRepositoryProvider).listMine(limit: 100);
});

class TripsScreen extends ConsumerWidget {
  const TripsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final async = ref.watch(tripsFutureProvider);
    final formatter = NumberFormat.currency(locale: 'es_ES', symbol: '€', decimalDigits: 2);
    final dateFormat = DateFormat('dd MMM · HH:mm', 'es_ES');

    return RefreshIndicator(
      onRefresh: () async => ref.invalidate(tripsFutureProvider),
      child: async.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => _TripsErrorView(message: e.toString(), onRetry: () => ref.invalidate(tripsFutureProvider)),
        data: (trips) {
          if (trips.isEmpty) return _empty(theme);
          return ListView.separated(
            padding: const EdgeInsets.all(16),
            physics: const AlwaysScrollableScrollPhysics(),
            itemCount: trips.length,
            separatorBuilder: (_, __) => const SizedBox(height: 8),
            itemBuilder: (_, i) {
              final trip = trips[i];
              return Card(
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: _colorFromHex(trip.line?.color) ??
                        theme.colorScheme.primaryContainer,
                    child: Text(
                      trip.line?.code ?? '?',
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
                    ),
                  ),
                  title: Text(trip.line?.name ?? 'Viaje'),
                  subtitle: Text(dateFormat.format(trip.boardedAt.toLocal())),
                  trailing: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: <Widget>[
                      Text(
                        formatter.format(trip.fareCents / 100),
                        style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                      ),
                      if (trip.status == TripStatus.FRAUD_FLAGGED ||
                          (trip.fraudScore ?? 0) >= 50)
                        Icon(Icons.warning_amber, color: theme.colorScheme.error, size: 16),
                    ],
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }

  Widget _empty(ThemeData theme) => Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            Icon(Icons.directions_bus_outlined, size: 64, color: theme.colorScheme.outline),
            const SizedBox(height: 16),
            Text('Aún no tienes viajes', style: theme.textTheme.titleMedium),
            const SizedBox(height: 8),
            Text(
              'Cuando uses tu tarjeta en el bus, los viajes aparecerán aquí.',
              style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      );

  Color? _colorFromHex(String? hex) {
    if (hex == null) return null;
    final clean = hex.replaceFirst('#', '');
    if (clean.length != 6) return null;
    return Color(int.parse('FF$clean', radix: 16));
  }
}

class _TripsErrorView extends StatelessWidget {
  const _TripsErrorView({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            const Icon(Icons.error_outline, size: 56, color: Colors.redAccent),
            const SizedBox(height: 16),
            Text(message, textAlign: TextAlign.center),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: onRetry,
              icon: const Icon(Icons.refresh),
              label: const Text('Reintentar'),
            ),
          ],
        ),
      ),
    );
  }
}

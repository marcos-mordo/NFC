import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/network_repository.dart';
import 'network_map_screen.dart';

final linesProvider = FutureProvider.autoDispose<List<LineDto>>((ref) {
  return ref.watch(networkRepositoryProvider).listLines();
});

/// Pantalla con dos vistas: lista expansible y mapa OSM.
class NetworkScreen extends StatelessWidget {
  const NetworkScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 2,
      child: Column(
        children: <Widget>[
          Material(
            color: Theme.of(context).colorScheme.surface,
            child: const TabBar(
              tabs: <Widget>[
                Tab(icon: Icon(Icons.list), text: 'Lista'),
                Tab(icon: Icon(Icons.map), text: 'Mapa'),
              ],
            ),
          ),
          const Expanded(
            child: TabBarView(
              children: <Widget>[
                _LinesListView(),
                NetworkMapScreen(),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _LinesListView extends ConsumerWidget {
  const _LinesListView();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final async = ref.watch(linesProvider);

    return RefreshIndicator(
      onRefresh: () async => ref.invalidate(linesProvider),
      child: async.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text(e.toString())),
        data: (lines) {
          if (lines.isEmpty) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Text(
                  'No hay líneas activas en este momento.',
                  style: theme.textTheme.bodyLarge,
                  textAlign: TextAlign.center,
                ),
              ),
            );
          }
          return ListView.separated(
            padding: const EdgeInsets.all(16),
            physics: const AlwaysScrollableScrollPhysics(),
            itemCount: lines.length,
            separatorBuilder: (_, __) => const SizedBox(height: 8),
            itemBuilder: (_, i) => _LineCard(line: lines[i]),
          );
        },
      ),
    );
  }
}

class _LineCard extends ConsumerStatefulWidget {
  const _LineCard({required this.line});

  final LineDto line;

  @override
  ConsumerState<_LineCard> createState() => _LineCardState();
}

class _LineCardState extends ConsumerState<_LineCard> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color = _colorFromHex(widget.line.color) ?? theme.colorScheme.primary;

    return Card(
      child: ExpansionTile(
        onExpansionChanged: (v) => setState(() => _expanded = v),
        leading: CircleAvatar(
          backgroundColor: color,
          child: Text(
            widget.line.code,
            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
          ),
        ),
        title: Text(widget.line.name),
        children: <Widget>[
          if (_expanded)
            FutureBuilder<List<StopDto>>(
              future: ref.read(networkRepositoryProvider).stopsForLine(widget.line.id),
              builder: (_, snap) {
                if (snap.connectionState == ConnectionState.waiting) {
                  return const Padding(
                    padding: EdgeInsets.all(16),
                    child: LinearProgressIndicator(),
                  );
                }
                if (snap.hasError) {
                  return Padding(
                    padding: const EdgeInsets.all(16),
                    child: Text(snap.error.toString()),
                  );
                }
                final stops = snap.data ?? <StopDto>[];
                return Column(
                  children: stops
                      .map((s) => ListTile(
                            dense: true,
                            leading: Icon(Icons.circle, size: 10, color: color),
                            title: Text(s.name),
                            subtitle: Text('Lat ${s.lat.toStringAsFixed(4)} · Lng ${s.lng.toStringAsFixed(4)}'),
                          ))
                      .toList(growable: false),
                );
              },
            ),
        ],
      ),
    );
  }

  Color? _colorFromHex(String? hex) {
    if (hex == null) return null;
    final clean = hex.replaceFirst('#', '');
    if (clean.length != 6) return null;
    return Color(int.parse('FF$clean', radix: 16));
  }
}

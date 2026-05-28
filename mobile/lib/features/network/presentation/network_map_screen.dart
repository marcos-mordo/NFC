import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';

import '../data/network_repository.dart';

/// Mapa con líneas de transporte usando flutter_map + OpenStreetMap tiles.
///
/// Por qué OSM y no Mapbox/Google:
///   - Cero coste por tile / no requiere API key
///   - Cumple política de open data del Ayuntamiento
///   - Aplicación: tile.openstreetmap.org está rate-limitado para uso comercial
///     (≤ 2 req/s). En producción mover a una instancia propia o a Stadia Maps
///     (también sin token, mejor SLA).
///
/// Estado actual:
///   - Marca todas las paradas como puntos.
///   - Pinta polylines por cada ruta uniendo paradas en orden de `sequence`.
///   - Botón "centrar en mi posición" con geolocator (permiso runtime).
class NetworkMapScreen extends ConsumerStatefulWidget {
  const NetworkMapScreen({super.key});

  @override
  ConsumerState<NetworkMapScreen> createState() => _NetworkMapScreenState();
}

class _NetworkMapScreenState extends ConsumerState<NetworkMapScreen> {
  // Centro inicial: Plaza de las Galeras de El Puerto de Santa María
  static const _initialCenter = LatLng(36.5993, -6.2336);
  final _mapController = MapController();

  Future<void> _centerOnMe() async {
    try {
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Permiso de ubicación necesario'),
        ));
        return;
      }
      final pos = await Geolocator.getCurrentPosition();
      _mapController.move(LatLng(pos.latitude, pos.longitude), 15);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final linesAsync = ref.watch(linesProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Mapa de líneas')),
      body: linesAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text(e.toString())),
        data: (lines) {
          // Cargar paradas para todas las líneas en paralelo
          return FutureBuilder<List<_LineWithStops>>(
            future: _loadAllWithStops(lines, ref),
            builder: (_, snap) {
              if (snap.connectionState == ConnectionState.waiting) {
                return const Center(child: CircularProgressIndicator());
              }
              if (snap.hasError) {
                return Center(child: Text(snap.error.toString()));
              }
              final all = snap.data ?? <_LineWithStops>[];
              return Stack(
                children: <Widget>[
                  FlutterMap(
                    mapController: _mapController,
                    options: const MapOptions(
                      initialCenter: _initialCenter,
                      initialZoom: 13,
                      minZoom: 10,
                      maxZoom: 19,
                    ),
                    children: <Widget>[
                      TileLayer(
                        urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                        userAgentPackageName: 'com.elpuerto.nfctransporte',
                        maxNativeZoom: 19,
                      ),
                      PolylineLayer(
                        polylines: all
                            .map((l) => Polyline(
                                  points: l.stops.map((s) => LatLng(s.lat, s.lng)).toList(),
                                  color: _colorFromHex(l.line.color) ?? theme.colorScheme.primary,
                                  strokeWidth: 4,
                                ))
                            .toList(growable: false),
                      ),
                      MarkerLayer(
                        markers: all.expand((l) => l.stops.map((s) {
                              final color = _colorFromHex(l.line.color) ?? theme.colorScheme.primary;
                              return Marker(
                                point: LatLng(s.lat, s.lng),
                                width: 28,
                                height: 28,
                                child: Tooltip(
                                  message: '${l.line.code} · ${s.name}',
                                  child: Container(
                                    decoration: BoxDecoration(
                                      color: color,
                                      shape: BoxShape.circle,
                                      border: Border.all(color: Colors.white, width: 2),
                                    ),
                                    child: Center(
                                      child: Text(
                                        l.line.code,
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 9,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              );
                            })).toList(growable: false),
                      ),
                      const RichAttributionWidget(
                        attributions: <SourceAttribution>[
                          TextSourceAttribution('© OpenStreetMap contributors'),
                        ],
                      ),
                    ],
                  ),
                  Positioned(
                    right: 16,
                    bottom: 16,
                    child: FloatingActionButton(
                      heroTag: 'centerMe',
                      onPressed: _centerOnMe,
                      child: const Icon(Icons.my_location),
                    ),
                  ),
                ],
              );
            },
          );
        },
      ),
    );
  }

  Future<List<_LineWithStops>> _loadAllWithStops(List<LineDto> lines, WidgetRef ref) async {
    final repo = ref.read(networkRepositoryProvider);
    final results = await Future.wait(lines.map((l) async {
      final stops = await repo.stopsForLine(l.id);
      stops.sort((a, b) => a.sequence.compareTo(b.sequence));
      return _LineWithStops(line: l, stops: stops);
    }));
    return results;
  }

  Color? _colorFromHex(String? hex) {
    if (hex == null) return null;
    final clean = hex.replaceFirst('#', '');
    if (clean.length != 6) return null;
    return Color(int.parse('FF$clean', radix: 16));
  }
}

class _LineWithStops {
  const _LineWithStops({required this.line, required this.stops});
  final LineDto line;
  final List<StopDto> stops;
}

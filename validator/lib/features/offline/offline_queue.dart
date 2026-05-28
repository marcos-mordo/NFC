import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

/// Una entrada de la cola offline.
class QueuedTrip {
  const QueuedTrip({
    required this.localId,
    required this.boardedAt,
    this.uid,
    this.virtualToken,
    this.lat,
    this.lng,
  });

  factory QueuedTrip.fromJson(Map<String, dynamic> json) => QueuedTrip(
        localId: json['localId'] as String,
        boardedAt: DateTime.parse(json['boardedAt'] as String),
        uid: json['uid'] as String?,
        virtualToken: json['virtualToken'] as String?,
        lat: (json['lat'] as num?)?.toDouble(),
        lng: (json['lng'] as num?)?.toDouble(),
      );

  final String localId;
  final DateTime boardedAt;
  final String? uid;
  final String? virtualToken;
  final double? lat;
  final double? lng;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'localId': localId,
        'boardedAt': boardedAt.toIso8601String(),
        if (uid != null) 'uid': uid,
        if (virtualToken != null) 'virtualToken': virtualToken,
        if (lat != null) 'lat': lat,
        if (lng != null) 'lng': lng,
      };
}

/// Cola FIFO de viajes pendientes de sync.
///
/// Persistida en `SharedPreferences` como JSON-array. Aceptable hasta unos
/// 5000 entries (lo que cabe en ~1 MB). Si la red cae más tiempo, el operador
/// puede sustituirlo por sqlite/drift sin cambiar la API pública.
///
/// **Política**: la cola se limita a [maxAgeMinutes]. Cuando un viaje supera
/// ese umbral, se descarta y se loguea — un viaje muy antiguo difícilmente
/// vale lo que cuesta reclamarlo, y evita acumular indefinidamente si el
/// validador queda meses sin red.
class OfflineQueue {
  OfflineQueue(this._prefs, {this.maxAgeMinutes = 240});

  static const _key = 'validator.queue';
  static const _uuid = Uuid();

  final SharedPreferences _prefs;
  final int maxAgeMinutes;

  Future<List<QueuedTrip>> _read() async {
    final raw = _prefs.getString(_key);
    if (raw == null || raw.isEmpty) return <QueuedTrip>[];
    try {
      final list = (jsonDecode(raw) as List<dynamic>).cast<Map<String, dynamic>>();
      return list.map(QueuedTrip.fromJson).toList(growable: false);
    } catch (_) {
      return <QueuedTrip>[];
    }
  }

  Future<void> _write(List<QueuedTrip> trips) async {
    final json = jsonEncode(trips.map((t) => t.toJson()).toList(growable: false));
    await _prefs.setString(_key, json);
  }

  /// Añade un viaje a la cola. Retorna el localId asignado.
  Future<String> enqueue({String? uid, String? virtualToken, required DateTime boardedAt, double? lat, double? lng}) async {
    final trips = (await _read()).toList(growable: true);
    final localId = _uuid.v4();
    trips.add(QueuedTrip(
      localId: localId,
      boardedAt: boardedAt,
      uid: uid,
      virtualToken: virtualToken,
      lat: lat,
      lng: lng,
    ));
    await _write(trips);
    return localId;
  }

  /// Devuelve los próximos N viajes para enviar al backend en un batch.
  /// Descarta automáticamente los más viejos que [maxAgeMinutes].
  Future<List<QueuedTrip>> nextBatch({int size = 100}) async {
    final all = await _read();
    final cutoff = DateTime.now().subtract(Duration(minutes: maxAgeMinutes));
    final kept = <QueuedTrip>[];
    final tooOld = <QueuedTrip>[];
    for (final t in all) {
      if (t.boardedAt.isBefore(cutoff)) {
        tooOld.add(t);
      } else {
        kept.add(t);
      }
    }
    if (tooOld.isNotEmpty) {
      // ignore: avoid_print
      print('OfflineQueue: descartando ${tooOld.length} viajes > $maxAgeMinutes min');
      await _write(kept);
    }
    return kept.take(size).toList(growable: false);
  }

  /// Elimina los viajes identificados por localId tras un sync exitoso.
  Future<void> removeByLocalIds(Iterable<String> localIds) async {
    final toRemove = localIds.toSet();
    if (toRemove.isEmpty) return;
    final all = await _read();
    final keep = all.where((t) => !toRemove.contains(t.localId)).toList(growable: false);
    await _write(keep);
  }

  Future<int> size() async => (await _read()).length;
}

final _prefsProvider = FutureProvider<SharedPreferences>((_) => SharedPreferences.getInstance());

final offlineQueueProvider = Provider<OfflineQueue>((ref) {
  final prefs = ref.watch(_prefsProvider).maybeWhen(data: (p) => p, orElse: () => null);
  if (prefs == null) {
    // Aún no hidratado — devolvemos una instancia "vacía" que se reemplaza
    // cuando _prefsProvider resuelva.
    throw StateError('SharedPreferences aún no listo — espera al provider');
  }
  return OfflineQueue(prefs);
});

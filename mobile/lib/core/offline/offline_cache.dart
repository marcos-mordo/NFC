import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Cache local (no cifrado) para datos no sensibles que deben sobrevivir
/// arranques en frío y conexiones inestables.
///
/// Política de qué entra aquí:
///   - **SÍ:** último saldo conocido, lista de líneas, último set de viajes,
///     identificador de la tarjeta activa. Si filtrara, es información que el
///     usuario ya ve abiertamente en pantalla.
///   - **NO:** access/refresh tokens (siempre en `flutter_secure_storage`),
///     password, DNI, datos de pago, virtual card token.
///
/// Implementación con `SharedPreferences` por simplicidad. Para datasets más
/// grandes o estructurados (cache de tiles del mapa, traces de viajes), pasaríamos
/// a `hive` o `drift`.
class OfflineCache {
  OfflineCache(this._prefs);

  static const _kBalancePrefix = 'cache.balance.';
  static const _kActiveCardId = 'cache.activeCardId';
  static const _kLastSyncAt = 'cache.lastSyncAt';

  final SharedPreferences _prefs;

  Future<void> setBalance({required String cardId, required int amountCents}) async {
    final payload = jsonEncode(<String, dynamic>{
      'amountCents': amountCents,
      'at': DateTime.now().toIso8601String(),
    });
    await _prefs.setString('$_kBalancePrefix$cardId', payload);
    await _prefs.setString(_kLastSyncAt, DateTime.now().toIso8601String());
  }

  /// Devuelve `null` si no hay cache. Si lo hay, incluye `at` para que la UI
  /// muestre cuándo fue la última sincronización.
  CachedBalance? readBalance(String cardId) {
    final raw = _prefs.getString('$_kBalancePrefix$cardId');
    if (raw == null) return null;
    try {
      final map = jsonDecode(raw) as Map<String, dynamic>;
      return CachedBalance(
        amountCents: map['amountCents'] as int,
        at: DateTime.parse(map['at'] as String),
      );
    } catch (_) {
      return null;
    }
  }

  Future<void> setActiveCardId(String? cardId) async {
    if (cardId == null) {
      await _prefs.remove(_kActiveCardId);
    } else {
      await _prefs.setString(_kActiveCardId, cardId);
    }
  }

  String? readActiveCardId() => _prefs.getString(_kActiveCardId);

  DateTime? lastSyncAt() {
    final raw = _prefs.getString(_kLastSyncAt);
    if (raw == null) return null;
    try {
      return DateTime.parse(raw);
    } catch (_) {
      return null;
    }
  }

  Future<void> clear() async {
    final keys = _prefs.getKeys().where((k) => k.startsWith('cache.')).toList();
    for (final k in keys) {
      await _prefs.remove(k);
    }
  }
}

class CachedBalance {
  const CachedBalance({required this.amountCents, required this.at});
  final int amountCents;
  final DateTime at;
}

final sharedPrefsProvider = FutureProvider<SharedPreferences>((_) => SharedPreferences.getInstance());

final offlineCacheProvider = FutureProvider<OfflineCache>((ref) async {
  final prefs = await ref.watch(sharedPrefsProvider.future);
  return OfflineCache(prefs);
});

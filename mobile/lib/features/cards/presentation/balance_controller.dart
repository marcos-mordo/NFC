import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/models/card.dart';
import '../../../core/offline/offline_cache.dart';
import '../../../core/realtime/realtime_event.dart';
import '../../../core/realtime/realtime_service.dart';
import '../data/cards_repository.dart';

/// Estado de la tarjeta + saldo principal del usuario.
///
/// Selecciona la primera tarjeta activa (o física si tiene), porque por ahora
/// la app maneja una tarjeta por usuario. En fase 3 soportaremos múltiples
/// con un selector.
sealed class BalanceUiState {
  const BalanceUiState();
}

class BalanceLoading extends BalanceUiState {
  const BalanceLoading();
}

class BalanceError extends BalanceUiState {
  const BalanceError(this.message);
  final String message;
}

class BalanceLoaded extends BalanceUiState {
  const BalanceLoaded({required this.card, required this.amountCents});
  final TransportCard card;
  final int amountCents;
}

class BalanceEmpty extends BalanceUiState {
  const BalanceEmpty();
}

/// Controller de saldo con integración Realtime.
///
/// Al cargar:
///   1. Pide `/cards/mine`, escoge la primera ACTIVE.
///   2. Si tiene balance embebido, usa ese amount; si no, llama a `/balances/cards/:id`.
///   3. Se suscribe al stream de `RealtimeService` para escuchar
///      `RealtimeEvent.balanceUpdated` y refrescar el saldo en vivo sin pull.
class BalanceController extends StateNotifier<BalanceUiState> {
  BalanceController(this._repo, this._realtime, this._cache) : super(const BalanceLoading()) {
    _sub = _realtime.events.listen(_onEvent);
    unawaited(_hydrateFromCache());
    unawaited(refresh());
    unawaited(_realtime.connect());
  }

  final CardsRepository _repo;
  final RealtimeService _realtime;
  final OfflineCache _cache;
  late final StreamSubscription<RealtimeEvent> _sub;

  /// Lee el último saldo conocido para mostrar algo inmediato al usuario,
  /// incluso antes de tocar la red. Si después `refresh()` falla por offline,
  /// el usuario sigue viendo este valor con un banner "última actualización".
  Future<void> _hydrateFromCache() async {
    final cardId = _cache.readActiveCardId();
    if (cardId == null) return;
    final cached = _cache.readBalance(cardId);
    if (cached == null) return;
    // No tenemos la Card completa en cache; pintamos uno mínimo.
    final card = TransportCard(
      id: cardId,
      type: CardType.PHYSICAL_NFC,
      status: CardStatus.ACTIVE,
    );
    _activeCard = card;
    state = BalanceLoaded(card: card, amountCents: cached.amountCents);
  }

  TransportCard? _activeCard;

  Future<void> refresh() async {
    try {
      final cards = await _repo.listMine();
      if (cards.isEmpty) {
        state = const BalanceEmpty();
        return;
      }
      final active = cards.firstWhere(
        (c) => c.status == CardStatus.ACTIVE,
        orElse: () => cards.first,
      );
      _activeCard = active;
      var amount = active.balance?.amountCents ?? 0;
      if (active.balance == null) {
        final b = await _repo.getBalance(active.id);
        amount = b.amountCents;
      }
      state = BalanceLoaded(card: active, amountCents: amount);
      // Persistir en cache para el siguiente arranque
      unawaited(_cache.setActiveCardId(active.id));
      unawaited(_cache.setBalance(cardId: active.id, amountCents: amount));
    } on ApiException catch (e) {
      // Si tenemos cache previo, mantenemos lo último mostrado en vez de
      // cambiar a estado de error (mejor UX offline).
      if (state is BalanceLoaded) return;
      state = BalanceError(e.userMessage);
    } catch (_) {
      if (state is BalanceLoaded) return;
      state = const BalanceError('No se pudo cargar el saldo');
    }
  }

  void _onEvent(RealtimeEvent event) {
    final card = _activeCard;
    if (card == null) return;
    switch (event) {
      case RealtimeBalanceUpdated(:final newBalanceCents, :final cardId):
        if (cardId == null || cardId == card.id) {
          state = BalanceLoaded(card: card, amountCents: newBalanceCents);
          unawaited(_cache.setBalance(cardId: card.id, amountCents: newBalanceCents));
        }
      case RealtimeTripBoarded(:final newBalanceCents):
        state = BalanceLoaded(card: card, amountCents: newBalanceCents);
        unawaited(_cache.setBalance(cardId: card.id, amountCents: newBalanceCents));
      case RealtimeNotificationNew():
      case RealtimeConnectionState():
        break;
    }
  }

  String? get activeCardId => _activeCard?.id;

  @override
  void dispose() {
    _sub.cancel();
    super.dispose();
  }
}

final balanceControllerProvider =
    StateNotifierProvider<BalanceController, BalanceUiState>((ref) {
  // SharedPreferences es async; usamos un cache vacío temporal mientras carga.
  // En la práctica, la primera build del HomeScreen llega después de que
  // `sharedPrefsProvider` se haya hidratado.
  final asyncCache = ref.watch(offlineCacheProvider);
  final cache = asyncCache.maybeWhen(
    data: (c) => c,
    orElse: () => null,
  );
  return BalanceController(
    ref.watch(cardsRepositoryProvider),
    ref.watch(realtimeServiceProvider),
    cache ?? _NoopOfflineCache(),
  );
});

/// Implementación neutra para el primer build, antes de que SharedPreferences
/// esté listo. Una vez `offlineCacheProvider` complete, el controller se
/// recrea con la cache real.
class _NoopOfflineCache implements OfflineCache {
  @override
  Future<void> setBalance({required String cardId, required int amountCents}) async {}
  @override
  CachedBalance? readBalance(String cardId) => null;
  @override
  Future<void> setActiveCardId(String? cardId) async {}
  @override
  String? readActiveCardId() => null;
  @override
  DateTime? lastSyncAt() => null;
  @override
  Future<void> clear() async {}
}

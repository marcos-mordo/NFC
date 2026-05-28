import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/auth/auth_state.dart';
import '../../../core/models/recharge.dart';
import '../../../core/payments/stripe_payment_service.dart';
import '../data/recharges_repository.dart';

/// Estado expuesto por el controller para que la UI reaccione.
sealed class RechargeUiState {
  const RechargeUiState();
}

class RechargeIdle extends RechargeUiState {
  const RechargeIdle();
}

class RechargeSubmitting extends RechargeUiState {
  const RechargeSubmitting();
}

class RechargeAwaitingConfirmation extends RechargeUiState {
  const RechargeAwaitingConfirmation();
}

class RechargeSucceeded extends RechargeUiState {
  const RechargeSucceeded({required this.amountCents});
  final int amountCents;
}

class RechargeCancelled extends RechargeUiState {
  const RechargeCancelled();
}

class RechargeError extends RechargeUiState {
  const RechargeError(this.message);
  final String message;
}

/// Controlador del flujo completo de recarga.
///
/// Flujo:
///   1. `submit()` → POST /v1/recharges → backend crea intent con la pasarela.
///   2. App invoca `StripePaymentService.presentPaymentSheet()`.
///   3. Stripe cobra al usuario (tarjeta, Apple Pay, Google Pay).
///   4. Stripe envía webhook al backend → backend aplica el saldo.
///   5. La app recibe `balance:updated` por WebSocket → BalanceCard anima el cambio.
///
/// El estado `Succeeded` no significa que el saldo esté ya aplicado — es el
/// momento "Stripe confirmó que el usuario pagó". La aplicación al saldo llega
/// por el canal realtime; el `BalanceController` la pinta.
class RechargeController extends StateNotifier<RechargeUiState> {
  RechargeController(this._repo, this._stripe, this._ref) : super(const RechargeIdle());

  static const _uuid = Uuid();
  final RechargesRepository _repo;
  final StripePaymentService _stripe;
  final Ref _ref;

  Future<void> submit({
    required String cardId,
    required int amountCents,
    required PaymentMethod method,
  }) async {
    if (amountCents < 100) {
      state = const RechargeError('El importe mínimo es de 1,00 €');
      return;
    }
    if (amountCents > 20_000) {
      state = const RechargeError('El importe máximo por recarga es 200,00 €');
      return;
    }

    state = const RechargeSubmitting();
    try {
      final intent = await _repo.createIntent(
        cardId: cardId,
        amountCents: amountCents,
        method: method,
        idempotencyKey: _uuid.v4(),
      );

      state = const RechargeAwaitingConfirmation();
      final auth = _ref.read(authControllerProvider);
      final email = auth is AuthAuthenticated ? auth.email : 'cliente@nfc.local';
      final result = await _stripe.presentPaymentSheet(intent: intent, customerEmail: email);

      switch (result) {
        case StripeSuccess():
          state = RechargeSucceeded(amountCents: amountCents);
        case StripeCancelled():
          state = const RechargeCancelled();
        case StripeFailure(:final message):
          state = RechargeError(message);
      }
    } on ApiException catch (e) {
      state = RechargeError(e.userMessage);
    } catch (_) {
      state = const RechargeError('No se pudo iniciar la recarga');
    }
  }

  void reset() {
    state = const RechargeIdle();
  }
}

final rechargeControllerProvider =
    StateNotifierProvider.autoDispose<RechargeController, RechargeUiState>((ref) {
  return RechargeController(
    ref.watch(rechargesRepositoryProvider),
    ref.watch(stripePaymentServiceProvider),
    ref,
  );
});

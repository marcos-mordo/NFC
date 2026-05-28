import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_stripe/flutter_stripe.dart';

import '../env.dart';
import '../../core/models/recharge.dart';

/// Resultado de presentar el PaymentSheet.
sealed class StripeResult {
  const StripeResult();
}

class StripeSuccess extends StripeResult {
  const StripeSuccess();
}

class StripeCancelled extends StripeResult {
  const StripeCancelled();
}

class StripeFailure extends StripeResult {
  const StripeFailure(this.message);
  final String message;
}

/// Servicio que envuelve flutter_stripe.
///
/// Diseño:
///  - `initialize()` se llama una sola vez al arrancar la app si hay clave.
///  - `presentPaymentSheet(intent)` muestra la UI nativa de Stripe con la
///    `clientSecret` que generó el backend. Soporta tarjeta + Apple/Google Pay
///    automáticamente si están configurados.
///  - En modo demo (sin `STRIPE_PUBLISHABLE_KEY`), devuelve `StripeSuccess`
///    inmediatamente — útil para que el flujo se cierre vía `MockPaymentAdapter`.
class StripePaymentService {
  bool _initialized = false;

  /// Inicializa el SDK. Idempotente.
  Future<void> initialize() async {
    if (_initialized) return;
    if (!AppEnv.hasStripe) return;
    Stripe.publishableKey = AppEnv.stripePublishableKey;
    Stripe.merchantIdentifier = AppEnv.applePayMerchantId;
    await Stripe.instance.applySettings();
    _initialized = true;
  }

  /// Presenta el PaymentSheet con el `clientSecret` del intent.
  Future<StripeResult> presentPaymentSheet({
    required RechargeIntent intent,
    required String customerEmail,
  }) async {
    if (!AppEnv.hasStripe) {
      // Modo demo: el MockPaymentAdapter ya marca la transacción como pendiente
      // y el webhook se dispara externamente (en dev manual o desde tests).
      return const StripeSuccess();
    }
    await initialize();

    if (intent.clientSecret == null || intent.clientSecret!.isEmpty) {
      return const StripeFailure('La pasarela no devolvió un clientSecret');
    }

    try {
      await Stripe.instance.initPaymentSheet(
        paymentSheetParameters: SetupPaymentSheetParameters(
          paymentIntentClientSecret: intent.clientSecret!,
          merchantDisplayName: 'NFC Transporte',
          style: ThemeMode.system,
          billingDetails: BillingDetails(email: customerEmail),
          applePay: const PaymentSheetApplePay(merchantCountryCode: 'ES'),
          googlePay: const PaymentSheetGooglePay(
            merchantCountryCode: 'ES',
            currencyCode: 'EUR',
            testEnv: true, // → false cuando se publique
          ),
        ),
      );
      await Stripe.instance.presentPaymentSheet();
      return const StripeSuccess();
    } on StripeException catch (e) {
      if (e.error.code == FailureCode.Canceled) {
        return const StripeCancelled();
      }
      return StripeFailure(e.error.localizedMessage ?? 'Error en el pago');
    } catch (e) {
      return StripeFailure(e.toString());
    }
  }
}

final stripePaymentServiceProvider = Provider<StripePaymentService>((_) => StripePaymentService());

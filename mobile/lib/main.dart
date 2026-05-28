import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app/app.dart';
import 'core/env.dart';
import 'core/payments/stripe_payment_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setPreferredOrientations(<DeviceOrientation>[
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);

  // Inicializar Stripe SDK si hay clave. No bloqueante si falla.
  if (AppEnv.hasStripe) {
    try {
      await StripePaymentService().initialize();
    } catch (_) {
      // Si Stripe falla al inicializar, el flujo de recarga lo detectará y
      // mostrará un error razonable al usuario. La app sigue arrancando.
    }
  }

  runApp(const ProviderScope(child: App()));
}

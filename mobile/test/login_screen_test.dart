import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:nfc_transporte/features/auth/presentation/login_screen.dart';

/// Test smoke del LoginScreen: se renderiza y muestra errores inline cuando
/// se intenta submit sin datos.
///
/// Sin mocks complejos para auth/social — usamos un `ProviderScope` raw
/// y comprobamos validación de cliente (no requiere network).
void main() {
  Widget _wrap() => const ProviderScope(
        child: MaterialApp(
          locale: Locale('es', 'ES'),
          supportedLocales: <Locale>[Locale('es', 'ES')],
          localizationsDelegates: <LocalizationsDelegate<Object?>>[
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          home: LoginScreen(),
        ),
      );

  testWidgets('renderiza título y campos', (tester) async {
    await tester.pumpWidget(_wrap());
    await tester.pumpAndSettle();
    expect(find.text('Bienvenido'), findsOneWidget);
    expect(find.byType(TextFormField), findsAtLeastNWidgets(2));
    expect(find.text('Entrar'), findsOneWidget);
  });

  testWidgets('submit sin datos muestra errores de validación', (tester) async {
    await tester.pumpWidget(_wrap());
    await tester.pumpAndSettle();

    // Pulsar "Entrar" sin rellenar nada
    await tester.tap(find.text('Entrar'));
    await tester.pumpAndSettle();

    // Debe aparecer el error de email obligatorio
    expect(find.textContaining('email'), findsWidgets);
  });
}

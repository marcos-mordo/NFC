import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Tema del validador.
///
/// Diferencias respecto a la app del usuario:
///   - **Solo dark**: las pantallas del bus son visibles bajo luz solar; alto
///     contraste blanco/negro funciona mejor que tonalidades pastel.
///   - **Tamaños grandes**: el usuario está de pie, con prisa, a 30-60 cm
///     del terminal. Texto mínimo 18sp.
///   - **Sin scroll**: pantallas auto-contenidas. El usuario no debe interactuar
///     con la UI más allá del tap NFC / QR.
abstract final class ValidatorTheme {
  static ThemeData get dark {
    final scheme = ColorScheme.fromSeed(
      seedColor: const Color(0xFF1565C0),
      brightness: Brightness.dark,
    );
    final base = GoogleFonts.interTextTheme(ThemeData.dark().textTheme);
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: scheme,
      scaffoldBackgroundColor: Colors.black,
      textTheme: base.copyWith(
        displayLarge: base.displayLarge?.copyWith(fontSize: 64, fontWeight: FontWeight.w900),
        displayMedium: base.displayMedium?.copyWith(fontSize: 48, fontWeight: FontWeight.w800),
        headlineLarge: base.headlineLarge?.copyWith(fontSize: 36, fontWeight: FontWeight.w700),
        titleLarge: base.titleLarge?.copyWith(fontSize: 24, fontWeight: FontWeight.w600),
        bodyLarge: base.bodyLarge?.copyWith(fontSize: 20),
        bodyMedium: base.bodyMedium?.copyWith(fontSize: 18),
      ),
    );
  }
}

/// Colores semánticos para feedback al pasajero.
abstract final class ValidatorColors {
  static const Color allow = Color(0xFF2E7D32);    // verde — viaje OK
  static const Color deny = Color(0xFFC62828);     // rojo — saldo / tarjeta inválida
  static const Color warning = Color(0xFFF57C00);  // ámbar — fraude/cuidado
  static const Color idle = Color(0xFF1565C0);     // azul — esperando
}

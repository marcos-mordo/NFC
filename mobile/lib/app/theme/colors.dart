import 'package:flutter/material.dart';

/// Paleta corporativa "Bahía de Cádiz".
///
/// La marca principal es azul atlántico — guiño al puerto de El Puerto de
/// Santa María. Tonos pensados para alto contraste WCAG AA en ambos modos.
abstract final class AppColors {
  // Marca
  static const Color primary = Color(0xFF1565C0);
  static const Color primaryDark = Color(0xFF42A5F5); // para dark mode
  static const Color secondary = Color(0xFF00897B);   // verde mar
  static const Color tertiary = Color(0xFFFFB300);    // ámbar sol

  // Semánticos
  static const Color success = Color(0xFF2E7D32);
  static const Color warning = Color(0xFFED6C02);
  static const Color error = Color(0xFFC62828);
  static const Color info = Color(0xFF0288D1);

  // Neutros (M3 los recalcula automáticamente desde el seed)
  static const Color textPrimary = Color(0xFF1A1A1A);
  static const Color textSecondary = Color(0xFF666666);
}

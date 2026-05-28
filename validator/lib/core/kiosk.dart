import 'package:flutter/services.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import 'env.dart';

/// Modo kiosko del validador.
///
/// Comportamiento:
///  - `WakelockPlus.enable`: la pantalla NUNCA se apaga (terminal siempre on).
///  - `SystemChrome.setEnabledSystemUIMode(immersiveSticky)`: oculta navbar
///    y status bar. El usuario no puede salir de la app con swipe rápido.
///  - Para bloqueo completo (sin botón home, sin notificaciones), Android
///    requiere configuración a nivel de dispositivo:
///       * Device Owner Mode (DPM) — empuja la política con `adb shell dpm`.
///       * O bien: app marcada en pinning (Screen Pinning) via PIN del admin.
///    Estos pasos se documentan en docs/VALIDATOR.md — la app los soporta
///    pero no los activa por sí sola.
///
/// `disableKioskMode` en --dart-define omite todo esto (útil en debug).
abstract final class KioskMode {
  static Future<void> enable() async {
    if (ValidatorEnv.disableKioskMode) return;
    await WakelockPlus.enable();
    await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    await SystemChrome.setPreferredOrientations(<DeviceOrientation>[
      DeviceOrientation.portraitUp,
    ]);
  }

  static Future<void> disable() async {
    await WakelockPlus.disable();
    await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  }
}

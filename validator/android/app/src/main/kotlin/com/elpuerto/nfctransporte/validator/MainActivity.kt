package com.elpuerto.nfctransporte.validator

import android.os.Bundle
import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity

/**
 * Activity principal del validador.
 *
 * Cosas que SOLO aplican al validador (no a la app del usuario):
 *  - `FLAG_KEEP_SCREEN_ON`: terminal siempre con pantalla encendida. WakelockPlus
 *    también lo hace desde Flutter, pero ponemos el flag nativo como defensa en
 *    profundidad por si el plugin falla.
 *  - `FLAG_DISMISS_KEYGUARD` + `FLAG_TURN_SCREEN_ON`: si se desconecta y se
 *    reconecta la alimentación del bus, el terminal vuelve solo a la pantalla
 *    de boarding sin pedir desbloqueo.
 *  - Sin `MethodChannel` HCE — el validador NO emula, lee.
 */
class MainActivity : FlutterActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.addFlags(
      WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
      WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD or
      WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
      WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
    )
  }
}

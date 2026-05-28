package com.elpuerto.nfctransporte

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.time.Instant

/**
 * Activity principal. Expone un MethodChannel `nfctransporte/hce` para que
 * Flutter inyecte el token activo al `HceCardService`.
 *
 * Métodos soportados:
 *  - `setToken({ token: String, expiresAt: String ISO8601 })`
 *  - `clearToken()`
 */
class MainActivity : FlutterActivity() {

    companion object {
        private const val HCE_CHANNEL = "nfctransporte/hce"
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, HCE_CHANNEL)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "setToken" -> {
                        val token = call.argument<String>("token")
                        val expiresAt = call.argument<String>("expiresAt")
                        if (token.isNullOrEmpty() || expiresAt.isNullOrEmpty()) {
                            result.error("INVALID_ARGS", "token/expiresAt requeridos", null)
                            return@setMethodCallHandler
                        }
                        val expiresMillis = try {
                            Instant.parse(expiresAt).toEpochMilli()
                        } catch (e: Exception) {
                            result.error("INVALID_DATE", "expiresAt no es ISO8601", null)
                            return@setMethodCallHandler
                        }
                        val prefs = applicationContext.getSharedPreferences(
                            HceCardService.PREFS, MODE_PRIVATE
                        )
                        prefs.edit()
                            .putString(HceCardService.KEY_TOKEN, token)
                            .putLong(HceCardService.KEY_EXPIRES_AT_MILLIS, expiresMillis)
                            .apply()
                        result.success(null)
                    }

                    "clearToken" -> {
                        val prefs = applicationContext.getSharedPreferences(
                            HceCardService.PREFS, MODE_PRIVATE
                        )
                        prefs.edit().clear().apply()
                        result.success(null)
                    }

                    else -> result.notImplemented()
                }
            }
    }
}

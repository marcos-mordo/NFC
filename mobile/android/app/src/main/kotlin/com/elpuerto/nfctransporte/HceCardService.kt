package com.elpuerto.nfctransporte

import android.content.SharedPreferences
import android.nfc.cardemulation.HostApduService
import android.os.Bundle
import android.util.Log

/**
 * HCE (Host Card Emulation) service que el sistema Android invoca cuando un
 * lector (validador del bus) detecta el móvil y selecciona nuestro AID.
 *
 * Protocolo simplificado (fase 2.B):
 *
 *  1. Lector → `SELECT AID F04E464345505000`
 *     - Respondemos con `9000` (OK) + el token activo (UTF-8).
 *     - Si no hay token o está expirado, respondemos `6A82` (file not found).
 *
 *  2. El backend del validador valida el token contra `POST /v1/trips/board`
 *     con `virtualToken`. Si OK, descuenta saldo.
 *
 * El token se inyecta desde Flutter vía `MethodChannel("nfctransporte/hce")`
 * (ver `MainActivity.kt`). Lo persistimos en SharedPreferences cifrado para
 * que el servicio HCE — que el sistema arranca como proceso aparte — pueda
 * leerlo aunque la app esté en background.
 *
 * Limitaciones conocidas:
 *  - Si la pantalla está bloqueada y `apduservice.xml` tiene
 *    `requireDeviceUnlock="false"`, el sistema permite emular sin desbloquear.
 *    Lo dejamos así porque transporte público se usa con pantalla cerrada.
 *    Trade-off documentado en docs/SECURITY.md.
 *  - Solo un AID activo a la vez (el del catálogo). Multi-tarjeta llegará en fase 3.
 */
class HceCardService : HostApduService() {

    companion object {
        const val PREFS = "hce_prefs"
        const val KEY_TOKEN = "token"
        const val KEY_EXPIRES_AT_MILLIS = "expiresAtMillis"
        private const val TAG = "HceCardService"

        // ISO 7816 status words
        private val SW_OK = byteArrayOf(0x90.toByte(), 0x00.toByte())
        private val SW_FILE_NOT_FOUND = byteArrayOf(0x6A.toByte(), 0x82.toByte())
        private val SW_INS_NOT_SUPPORTED = byteArrayOf(0x6D.toByte(), 0x00.toByte())

        // Comando SELECT AID estándar (CLA=00 INS=A4 P1=04 P2=00)
        private const val INS_SELECT = 0xA4.toByte()
        private const val CLA_SELECT = 0x00.toByte()
    }

    override fun processCommandApdu(commandApdu: ByteArray, extras: Bundle?): ByteArray {
        if (commandApdu.size < 4) return SW_INS_NOT_SUPPORTED

        val cla = commandApdu[0]
        val ins = commandApdu[1]

        if (cla != CLA_SELECT || ins != INS_SELECT) {
            return SW_INS_NOT_SUPPORTED
        }

        val token = readActiveToken() ?: return SW_FILE_NOT_FOUND
        return token.toByteArray(Charsets.UTF_8) + SW_OK
    }

    override fun onDeactivated(reason: Int) {
        Log.d(TAG, "HCE deactivated reason=$reason")
    }

    private fun readActiveToken(): String? {
        val prefs: SharedPreferences = applicationContext.getSharedPreferences(PREFS, MODE_PRIVATE)
        val token = prefs.getString(KEY_TOKEN, null) ?: return null
        val exp = prefs.getLong(KEY_EXPIRES_AT_MILLIS, 0L)
        if (exp == 0L || System.currentTimeMillis() > exp) {
            Log.d(TAG, "Token expirado — no respondemos AID")
            return null
        }
        return token
    }
}

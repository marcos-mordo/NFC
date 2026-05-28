# NFC Validador — Terminal del bus

App Android empotrada para terminales NFC instalados en los autobuses urbanos de El Puerto de Santa María.

> **Estado:** Fase 3 completada. Boarding online + offline 30 min + cola persistente + sync por lotes + onboarding QR/manual. Pendiente fase 3.1: configuración remota DPC, OTA firmados.

## Stack

- **Flutter 3.27** / **Dart 3.6** (mismo runtime que la app de usuario, comparte tooling)
- **Riverpod** — state machine de boarding
- **Dio** — cliente HTTP con auth `X-Validator-Token`
- **flutter_secure_storage** — token de servicio en Android Keystore
- **nfc_manager** — lectura de UIDs físicos + virtual HCE
- **mobile_scanner** — fallback QR para tarjeta virtual iOS
- **shared_preferences** — cola offline persistente (FIFO, JSON)
- **connectivity_plus** — disparador de sync al recuperar red
- **wakelock_plus** — pantalla siempre encendida (terminal fijo)

## Estructura

```
validator/
├── lib/
│   ├── main.dart                                # arranca kiosk mode
│   ├── app/
│   │   ├── app.dart                             # MaterialApp.router solo-dark
│   │   └── router.dart                          # GoRouter con session guard
│   ├── core/
│   │   ├── env.dart                             # --dart-define API_URL
│   │   ├── theme.dart                           # tamaños grandes, alto contraste
│   │   ├── kiosk.dart                           # WakeLock + immersiveSticky
│   │   ├── storage.dart                         # secure storage token+serial
│   │   ├── session.dart                         # serviceTokenProvider
│   │   ├── api_client.dart                      # Dio con X-Validator-Token
│   │   └── validator_repository.dart            # config, heartbeat, board, sync
│   └── features/
│       ├── onboarding/onboarding_screen.dart    # QR provisioning o manual
│       ├── boarding/
│       │   ├── boarding_controller.dart         # NFC loop + state machine
│       │   └── boarding_screen.dart             # Idle/Processing/Allow/Deny
│       └── offline/
│           ├── offline_queue.dart               # FIFO JSON con limite edad
│           └── sync_worker.dart                 # batches + backoff exponencial
├── android/app/src/main/
│   └── AndroidManifest.xml                      # permisos NFC + cámara + HOME
├── pubspec.yaml
└── analysis_options.yaml
```

## Quickstart

```powershell
# Configurar el terminal (una vez en taller):
cd validator
flutter pub get
flutter run --dart-define=API_URL=https://api.nfc-elpuerto.com/api/v1

# En primer arranque:
# 1. Admin va a /admin/validators en el panel web → crea validador → copia QR de provisioning.
# 2. La app del validador muestra OnboardingScreen → escanea el QR.
# 3. La app valida el token contra /v1/validators/config y entra en modo BoardingScreen.
```

## Protocolo del validador

| Endpoint | Frecuencia | Notas |
|---|---|---|
| `POST /v1/validators/heartbeat` | cada 30s | `lastSeenAt` actualizado |
| `GET /v1/validators/config` | al arrancar + cada 5 min | línea, tarifa, server time |
| `POST /v1/validators/board` | cada lectura NFC/QR online | sync — espera 1-2s para feedback |
| `POST /v1/validators/sync/batch` | al recuperar red | hasta 500 viajes por batch |

Todas las requests llevan `X-Validator-Token: <opaco>` en cabecera. El backend
valida con `sha256(token) == validators.serviceTokenHash`.

## Modo offline 30 min

Diseño:
1. Si `board` falla por red, el viaje se encola con `localId` UUID y `boardedAt` local.
2. La pantalla muestra "OK (sin red)" en ámbar — el pasajero sube al bus.
3. `SyncWorker` escucha `connectivity_plus.onConnectivityChanged`. Cuando vuelve red:
   - Lee lotes de hasta 100 viajes.
   - Envía a `POST /sync/batch`.
   - Elimina aplicados + duplicados + rechazados.
   - Si el batch falla, backoff exponencial 5s → 5min.
4. Si un viaje queda en cola > 4h, se descarta automáticamente (configurable).

Política de fraude:
- Cuando se aplica un viaje offline, el backend calcula `fraudScore += 60` si
  el `boardedAt` está desviado más de 60 min respecto al `now()` del servidor.

## Modo kiosko

La app activa `immersive sticky` + wakelock. Para bloqueo completo (sin botón
home / sin notificaciones / sin pantallas externas), Android requiere:

### Opción 1 — Screen pinning (sin Device Owner)

```bash
# En el terminal, una sola vez:
Settings → Security → Screen Pinning → ON
Settings → Security → Lock screen options → Require PIN before unpinning → ON
# Tras abrir la app, deslizar arriba + mantener → pin
```

### Opción 2 — Device Owner Mode (recomendado en producción)

```bash
# Con el terminal en fábrica:
adb shell dpm set-device-owner com.elpuerto.nfctransporte.validator/.DeviceAdminReceiver

# Tras esto, la app puede:
# - Bloquear instalación de otras apps
# - Forzarse como home/launcher (intent-filter HOME ya configurado)
# - Bloquear ajustes del dispositivo
# - Recibir updates OTA firmados por nosotros
```

## Tipos de terminal soportados

| Modelo | Notas |
|---|---|
| Tablet Android 10+ con NFC | Caso más común para piloto |
| Newland MT37/MT65 | Terminal de validación dedicado |
| Sunmi V2 Pro | Robusto, NFC + cámara, batería |
| Otros: cualquier Android 8+ con NFC reader | Verificar tasa de lectura |

## Roadmap pendiente

Ver [`docs/VALIDATOR.md`](../docs/VALIDATOR.md) y [`docs/ROADMAP.md`](../docs/ROADMAP.md).

- [ ] DeviceAdminReceiver Kotlin para Device Owner Mode
- [ ] OTA updates firmados (verify signature antes de instalar)
- [ ] Logs locales firmados (HMAC del log con clave del servidor)
- [ ] Sonidos de feedback (allow/deny — accesibilidad)
- [ ] Telemetría: tasa de lectura, % offline, batería en `/heartbeat`
- [ ] Multi-AID HCE: soportar varios operadores (interurbano + urbano)

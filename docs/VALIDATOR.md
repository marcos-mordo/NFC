# Validador del bus — Diseño técnico

## Visión

Terminal NFC físico instalado en el bus que cobra los viajes al pasar la tarjeta
o el móvil del pasajero. Tres entradas posibles:

1. **Tarjeta física NFC** — `nfc_manager` lee el UID, lo envía al backend.
2. **HCE Android del móvil** — el móvil del pasajero emula la tarjeta; el
   validador hace `SELECT AID F04E464345505000` y recibe el token cifrado.
3. **QR del móvil iOS** (o Android fallback) — cámara escanea el QR; mismo
   token cifrado, mismo endpoint `/board`.

## Auth — token de servicio

A diferencia de los usuarios (JWT con refresh), los validadores usan un token
**opaco de servicio** (32 bytes random base64url). Razones:

- **No interactivo**: el terminal no tiene un usuario que renueve sesión.
- **Larga vida**: el operador rota explícitamente desde el panel admin.
- **Simple**: cabecera HTTP `X-Validator-Token`, comparación segura por sha256.

El plaintext del token sólo se muestra UNA VEZ al admin en el panel cuando
crea/rota el validador. En la BD se guarda únicamente el hash.

**Provisioning del token al validador:**
- **QR**: el admin imprime un QR con `{"token":"...","serial":"VAL-EPS-0001"}`.
  El validador lo escanea desde su OnboardingScreen.
- **Manual**: el instalador teclea token + serial directamente.

Tras guardar, la app del validador testea `GET /v1/validators/config` para
asegurar que el token es válido antes de entrar en modo boarding.

## Modo online

Flujo de boarding online (tarjeta física, ejemplo más simple):

```
Pasajero acerca tarjeta
   ↓
nfc_manager.onDiscovered → uid hex mayúsculas
   ↓
BoardingController.processUid
   ↓
POST /v1/validators/board
   X-Validator-Token: <token>
   { "uid": "04A1B2..." }
   ↓
ValidatorsService.board
   ├─ resuelve cardId (por UID o virtualToken)
   ├─ anti-rebote 5s mismo validador
   ├─ anti-clonación 60s otro validador → fraudScore 80
   ├─ crea Trip
   └─ BalancesService.applyMovement (optimistic lock)
   ↓
Response: { allow: true, fareCents, newBalanceCents, fraudScore }
   ↓
BoardingScreen muestra "Adelante · 1,30 € · Saldo 13,70 €" 3s
```

Latencia objetivo: < 1500 ms entre tap NFC y feedback en pantalla.

## Modo offline (30 min)

Diseño del fallback cuando el bus pierde 4G/WiFi:

```
nfc_manager.onDiscovered → uid
   ↓
BoardingController.processUid
   ↓
POST /v1/validators/board → DioException (no network)
   ↓
catch: OfflineQueue.enqueue(localId UUID, uid, boardedAt: now)
   ↓
BoardingScreen muestra "OK (sin red)" en ámbar
```

Cuando vuelve la conexión:

```
Connectivity.onConnectivityChanged → online
   ↓
SyncWorker.triggerWhenOnline
   ↓
OfflineQueue.nextBatch(100)
   ↓
POST /v1/validators/sync/batch
   { trips: [{ localId, uid, boardedAt, ... }, ...] }
   ↓
ValidatorsService.applyOfflineBatch
   ├─ por cada trip: chequea idempotency (idemKey = validator-<id>-<localId>)
   ├─ resuelve cardId, aplica saldo con misma idemKey
   └─ acumula applied / duplicated / rejected
   ↓
Response: { applied: [...], duplicated: [...], rejected: [{ localId, reason }] }
   ↓
OfflineQueue.removeByLocalIds(applied + duplicated + rejected)
```

**Idempotencia**: el `localId` UUID se usa también como `idempotencyKey` en
`transactions`. Si el batch llega dos veces (timeout + retry), el backend
descarta el duplicado silenciosamente.

**Política de edad**: viajes en cola > 4h se descartan automáticamente. El
servidor podría rechazarlos por antifraude (`offline_skew_gt_60min`) y reclamarlos
no aporta valor — preferimos perder 0,X € a inflar la cola indefinidamente.

## Antifraude

Implementado en `ValidatorsService.commitTrip`:

| Señal | fraudScore |
|---|---|
| Anti-rebote (5s mismo validador) | trip ignorado |
| Misma tarjeta en otro validador < 60s | +80 |
| Trip offline con skew > 60 min vs server | +60 |

`fraudScore >= 50` se muestra en la pantalla del validador como
"Anomalía detectada" (no rechaza el viaje, deja huella en BD para revisión).

## Kiosko Android

La app activa `immersive sticky` + wakelock por código. Para impedir que el
chófer/usuario salga de la app o instale otras, se necesita configuración
a nivel de dispositivo:

### Opción A — Screen Pinning (manual, casero)

Activado en Settings → Security → Screen Pinning. Tras abrir la app, swipe-up
+ hold pinea. Requiere PIN para salir. Suficiente para pilotos.

### Opción B — Device Owner Mode (producción)

```bash
# Terminal recién flashed, sin Google account:
adb shell dpm set-device-owner com.elpuerto.nfctransporte.validator/.DeviceAdminReceiver
```

Una vez Device Owner, la app:
- Se establece como launcher por defecto (intent `HOME`).
- Bloquea instalación de otras apps.
- Bloquea acceso a settings sensibles.
- Recibe OTA updates que firmamos nosotros (fase pendiente).

### Opción C — Android Management API (fleet scale)

Para gestionar > 50 terminales, Google Android Management API permite enrolar
con QR de provisioning de Google y aplicar política remotamente.

## Despliegue de un terminal

1. **Hardware**: tablet Android 10+ con NFC + cámara (Newland MT37, Sunmi V2 Pro,
   o tablet rugerizado equivalente). Power-over-Ethernet o microUSB del bus.
2. **OS**: Android stock, sin Google account vinculada.
3. **Flash** del APK firmado (`flutter build apk --release`).
4. **Activar Device Owner** con `adb` (necesario UNA VEZ desde laptop antes de
   instalar en el bus).
5. **Onboarding**: arrancar app → admin escanea QR de provisioning → app guarda
   token → muestra pantalla idle.
6. **Montaje físico** en el bus con soporte fijo. Cableado a alimentación.
7. **Verificación**: pasar tarjeta de prueba (`04A1B2C3D4E5F6` del seed) →
   verificar en panel admin que aparece el trip.

## Métricas operativas (próxima fase)

El validador enviará telemetría adicional vía `/heartbeat`:

- Batería actual (si tiene)
- Tasa de lectura NFC OK / fallida
- Tamaño actual de la cola offline
- Última latencia de `/board`
- Versión de app

Esto alimenta dashboards Grafana operativos del Ayuntamiento.

## Seguridad adicional pendiente

- **Logs locales firmados con HMAC** del server (descubrir manipulación física
  del terminal).
- **OTA updates firmados**: el APK descargado debe verificar firma con clave
  pública embebida antes de instalarse.
- **TLS pinning** del backend (evita MITM en hotspots maliciosos del bus).
- **Sealed Storage** para el token de servicio (más allá del Keystore — tipo
  TEE / StrongBox cuando el hardware lo permita).

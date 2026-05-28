# App móvil — Diseño técnico

## Arquitectura

Patrón **feature-first** con tres capas dentro de cada feature:

```
features/<feature>/
  ├── data/                # Repositorios (HTTP), DTOs, fuentes de datos
  ├── domain/              # Entidades de dominio (si difieren del DTO; opcional)
  └── presentation/        # Screens + ViewModels (Riverpod Notifiers)
```

`core/` contiene infraestructura compartida (API client, auth, widgets base).
`app/` define el shell (theme, router, app widget).

## State management — Riverpod

- **Providers** (read-only): `apiClientProvider`, `authRepositoryProvider`, `routerProvider`.
- **StateNotifierProviders**: `authControllerProvider` (state machine de auth).
- **AsyncNotifierProviders** (fase 2.B): `balanceControllerProvider`, `virtualCardControllerProvider`.

Convención: el state queda en el `Notifier`; los `Screen` son `ConsumerStatefulWidget` solo cuando hay campos locales que no merecen subir al provider (controllers de TextField, flags de UI).

## Comunicación con el backend

| Endpoint | Pantalla |
|---|---|
| `POST /v1/auth/login`             | LoginScreen |
| `POST /v1/auth/register`          | RegisterScreen |
| `POST /v1/auth/password/forgot`   | ForgotPasswordScreen |
| `POST /v1/auth/password/reset`    | ResetPasswordScreen (deep link) |
| `POST /v1/auth/email/verify`      | VerifyEmailScreen (deep link) |
| `POST /v1/auth/refresh`           | Automático en `ApiClient` interceptor |
| `POST /v1/auth/logout`            | `AuthController.logout` |

### Manejo de errores

1. El backend devuelve `{ statusCode, message, error, ... }` en errores.
2. `ApiClient.mapError` traduce a `ApiException.userMessage` (en español).
3. Las pantallas muestran `userMessage` en un `ErrorBanner` inline. No usamos toasts (efímeros y poco accesibles).

Códigos especiales:
- **401** sin retry posible → logout limpio.
- **429** → mensaje "Demasiados intentos…".
- **409 register** → "Ya existe una cuenta con ese email" (viene literal del backend).

## Deep links

Backend envía emails con `https://app.nfc-elpuerto.local/{verify-email|reset-password}?token=...`.

- **iOS:** Universal Links via `com.apple.developer.associated-domains` en `Info.plist`. El servidor debe servir `/.well-known/apple-app-site-association` desde el dominio asociado (fase 4).
- **Android:** App Links con `autoVerify="true"` en el intent-filter. Requiere `/.well-known/assetlinks.json` en el dominio (fase 4).
- **Fallback custom scheme:** `nfctransporte://...` siempre funciona para testing sin dominio configurado.

Para probar el deep link de reset password en el emulador Android:
```bash
adb shell am start -a android.intent.action.VIEW \
  -d "nfctransporte://reset-password?token=test-token-12345678901234567890" \
  com.elpuerto.nfctransporte
```

Para iOS:
```bash
xcrun simctl openurl booted "nfctransporte://reset-password?token=test-token-12345"
```

## NFC en Android: HCE service

Declarado en `AndroidManifest.xml`. La implementación nativa (Kotlin) llega en fase 2.B:

```kotlin
// android/app/src/main/kotlin/.../HceCardService.kt
class HceCardService : HostApduService() {
  override fun processCommandApdu(apdu: ByteArray, extras: Bundle?): ByteArray {
    // SELECT AID? → devolver token activo de la tarjeta virtual
    // (token obtenido vía MethodChannel desde la app Flutter)
  }
  override fun onDeactivated(reason: Int) { /* logging */ }
}
```

El token activo se inyecta desde Flutter al servicio nativo mediante un `MethodChannel` cuando el usuario abre la pantalla "Mi tarjeta".

## NFC en iOS: solo lectura

iOS NO permite HCE para terceros. La pantalla "Mi tarjeta" mostrará un **QR dinámico** que rota cada 60s usando el endpoint `POST /v1/virtual-cards/:id/token`. El validador del bus escanea el QR.

Para *leer* tarjetas físicas (UID), iOS sí lo permite:

```dart
final session = await NfcManager.instance.startSession(
  pollingOptions: { NfcPollingOption.iso14443 },
);
final tag = await session.tag;
final uid = tag.data['mifare']?['identifier'] ?? tag.data['iso7816']?['identifier'];
// → POST /v1/cards/scan { uid }
```

## Localización (i18n)

- Locale por defecto: `es-ES`.
- `en-US` disponible como fallback (incompleto en fase 1).
- En fase 2.B se generarán catalogues `.arb` con `flutter gen-l10n`.

## Performance — checklist

- `IndexedStack` en bottom navigation para preservar state entre tabs sin recargar.
- Imágenes a través de `Image.network` con cache (CachedNetworkImage si crece la lista de mapas).
- `ListView.builder` para histories (no `ListView(children: [...])`).
- Evitar rebuild masivos: separar widgets en `const` cuando sea posible.
- Lints `prefer_const_constructors` activos en `analysis_options.yaml`.

## Testing — plan fase 2.B

| Tipo | Herramienta | Cobertura objetivo |
|---|---|---|
| Unit | `flutter_test` | Validators, ApiClient.mapError, AuthController state machine |
| Widget | `flutter_test` + `mockito` | Cada Screen del auth flow con repos mockeados |
| Integration | `integration_test` + backend en docker | login → home → logout |
| Golden | `flutter_test --update-goldens` | Pantallas principales en light/dark |

## Realtime — Socket.IO

`RealtimeService` (`lib/core/realtime/realtime_service.dart`) mantiene una conexión persistente al namespace `/ws` del backend.

**Lifecycle:**
1. Al entrar en `HomeScreen`, el `_realtimeBootstrapProvider` invoca `connect()`.
2. La librería `socket_io_client` reconecta automáticamente con backoff exponencial 2s → 30s.
3. Al logout, `disconnect()` cierra socket + revoca handlers.
4. Stream broadcast multiplexado: cualquier widget puede `ref.listen<AsyncValue<RealtimeEvent>>` sin colisionar.

**Eventos manejados:**
- `balance:updated` → `BalanceController` actualiza saldo, `BalanceCardWidget` anima el cambio con TweenAnimationBuilder.
- `trip:boarded` → SnackBar inmediato confirmando el cobro al subir al bus.
- `notification:new` → SnackBar + invalidación del `notificationsProvider`.
- `connect/disconnect` → `RealtimeConnectionState` para mostrar un indicador "offline" (UI futura).

## VirtualCard — rotación y bridge HCE

**Flujo en Android:**
1. `VirtualCardController.start()` provisiona la tarjeta virtual (idempotente).
2. Llama a `issueToken()` y persiste en `SharedPreferences` cifrado via MethodChannel.
3. `HceCardService` lee el token al recibir APDU `SELECT AID` del validador.
4. Cada `(ttl - 5)s` el controller emite token nuevo y actualiza HCE.
5. Si la pantalla está bloqueada, HCE sigue funcionando porque `requireDeviceUnlock=false` en `apduservice.xml`.

**Flujo en iOS:**
- No hay HCE. Solo se muestra el QR. El validador lee con cámara.
- El AID en `Info.plist` (`F04E464345505000`) habilita LECTURA de tarjetas externas (uso opcional).

**Anti-trampa:**
- Cada token cifrado con AES-GCM + AAD `virtual-card-v1` en el backend.
- TTL corto (default 300s, configurable).
- Rotación incremental — token viejo queda inválido en cuanto se emite uno nuevo.
- Hash del token activo persistido en BD: si llega otro hash, se rechaza.

## Recarga — flujo end-to-end

```
[App] RechargeSheet (presets €)
   ↓ tap "Recargar"
[RechargeController.create]
   ↓ POST /v1/recharges  { cardId, amountCents, method, idempotencyKey }
[Backend RechargesService]
   ↓ crea Transaction PENDING
   ↓ PaymentGatewayPort.createIntent  (Stripe o Mock)
   ↓ devuelve { externalId, clientSecret }
[App] state = RechargePending
   ↓ (fase 2.C: Stripe.presentPaymentSheet)
   ↓ usuario confirma pago
[Stripe/Mock] envía webhook a /v1/payments/webhook
[Backend] aplica saldo atómico + notify + emite WS
[App] balance:updated → BalanceCard anima al nuevo importe
```

En desarrollo con `MockPaymentAdapter`, el webhook se puede simular manualmente con `curl` para cerrar el ciclo sin SDK real.

## Build de producción

```bash
# Android (AAB para Play Store)
flutter build appbundle --release \
  --dart-define=API_URL=https://api.nfc-elpuerto.com/api/v1 \
  --dart-define=WS_URL=https://api.nfc-elpuerto.com \
  --dart-define=FLAVOR=prod

# iOS (archive desde Xcode tras flutter build ios --release)
flutter build ios --release \
  --dart-define=API_URL=https://api.nfc-elpuerto.com/api/v1 \
  --dart-define=WS_URL=https://api.nfc-elpuerto.com \
  --dart-define=FLAVOR=prod
```

Firma:
- Android: keystore en `android/key.properties` (ignorado por git). Subir a Play Console.
- iOS: Provisioning profile + cert de distribución en Apple Developer. Archive y subir vía Xcode/Transporter.

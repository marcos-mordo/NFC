# NFC Transporte — App móvil (Flutter)

App oficial para Android e iOS de la plataforma NFC de transporte urbano de El Puerto de Santa María.

> **Estado:** Fase 2.A completada — design system + auth flow contra el backend real. Fase 2.B (tarjeta virtual, recarga, mapa) en desarrollo.

## Stack

- **Flutter 3.27** / **Dart 3.6**
- **Riverpod 2.6** — state management con providers tipados
- **GoRouter 14** — navegación declarativa con auth guard
- **Dio** — HTTP con interceptores (auth + refresh single-flight + unwrap envelope)
- **flutter_secure_storage** — Keychain iOS / EncryptedSharedPreferences Android
- **freezed + json_serializable** — DTOs inmutables
- **google_fonts** (Inter), **flutter_localizations** (es/en)
- **nfc_manager, qr_flutter, mobile_scanner** — fase 2.B
- **socket_io_client** — realtime para `balance:updated` (fase 2.B)

## Estructura

```
mobile/
├── lib/
│   ├── main.dart                          # entry point + ProviderScope
│   ├── app/
│   │   ├── app.dart                       # MaterialApp.router root
│   │   ├── router.dart                    # GoRouter con auth guard
│   │   └── theme/
│   │       ├── app_theme.dart             # Material 3 + Inter
│   │       └── colors.dart                # paleta Bahía
│   ├── core/
│   │   ├── env.dart                       # --dart-define vars
│   │   ├── validators.dart                # email, password, phone, confirm
│   │   ├── api/
│   │   │   ├── api_client.dart            # Dio + interceptores
│   │   │   └── api_exception.dart         # mensajes user-friendly
│   │   ├── auth/
│   │   │   ├── auth_storage.dart          # secure storage
│   │   │   ├── auth_state.dart            # sealed class freezed
│   │   │   └── auth_controller.dart       # restore/login/logout
│   │   └── widgets/
│   │       ├── primary_button.dart
│   │       ├── app_text_field.dart
│   │       ├── error_banner.dart
│   │       └── auth_scaffold.dart
│   └── features/
│       ├── auth/
│       │   ├── data/auth_repository.dart  # endpoints contra /v1/auth
│       │   └── presentation/
│       │       ├── splash_screen.dart
│       │       ├── login_screen.dart
│       │       ├── register_screen.dart
│       │       ├── forgot_password_screen.dart
│       │       ├── reset_password_screen.dart    # deep link
│       │       └── verify_email_screen.dart      # deep link
│       └── home/home_screen.dart          # placeholder con bottom nav 4 destinos
├── android/app/src/main/
│   ├── AndroidManifest.xml                # permisos NFC + HCE + cámara + deep links
│   └── res/xml/apduservice.xml            # AID de la tarjeta virtual HCE
├── ios/Runner/Info.plist                  # NFC + Cámara + URL schemes + AIDs
├── pubspec.yaml
└── analysis_options.yaml                  # lints estrictos
```

## Inicio rápido

```powershell
# Una vez:
flutter pub get
dart run build_runner build --delete-conflicting-outputs   # genera *.g.dart y *.freezed.dart

# Levantar el backend en otra terminal (desde la raíz del repo):
pnpm docker:up
pnpm backend:dev

# Ejecutar la app:
# Para emulador Android (10.0.2.2 = host desde el emulador):
flutter run --dart-define=API_URL=http://10.0.2.2:3000/api/v1 \
            --dart-define=WS_URL=http://10.0.2.2:3000

# Para iPhone simulator:
flutter run --dart-define=API_URL=http://localhost:3000/api/v1 \
            --dart-define=WS_URL=http://localhost:3000

# Para dispositivo físico — sustituye por tu IP de LAN:
flutter run --dart-define=API_URL=http://192.168.1.10:3000/api/v1
```

## Credenciales de prueba

(definidas en `backend/prisma/seed.ts`)

- Usuario: `usuario@test.local` / `Usuario1234!`

## Decisiones técnicas relevantes

### Refresh token single-flight

Si llegan 5 peticiones simultáneas y todas devuelven 401, **solo se ejecuta UN refresh**. Las demás esperan al mismo `Completer<String?>` y se reanudan con el access token nuevo. Ver `api_client.dart:_refreshSingleFlight`.

### Auth guard declarativo

`GoRouter.redirect` lee el `AuthState` en cada navegación. Cuando el estado cambia (login, logout) el router se invalida automáticamente vía `_AuthListenable`. Las redirecciones quedan en un solo lugar — no hay que repetir checks en cada pantalla.

### Deep links de email

El backend envía URLs como `https://app.nfc-elpuerto.local/verify-email?token=...`. En iOS configuramos Universal Links + scheme `nfctransporte://`. En Android usamos `autoVerify="true"` para que el sistema abra la app directamente.

### Tokens NUNCA en `SharedPreferences`

Tokens persistidos solo en `flutter_secure_storage`:
- Android: AES-256-GCM con llave en Android Keystore (TEE/StrongBox si está disponible)
- iOS: Keychain con `kSecAttrAccessibleAfterFirstUnlock`

### iOS sin HCE

Por limitación de Apple, iOS no expone HCE a apps de terceros. En iPhone usamos **QR dinámico cifrado** (token AES-GCM con TTL corto, rotación 60s). Android sí usa HCE estándar con AID `F04E464345505000`. Ver `docs/NFC.md`.

## Fase 2.B — siguiente

- [ ] Servicio HCE Kotlin (`HceCardService.kt`) — emula APDU al validador
- [ ] `VirtualCardScreen` con QR dinámico rotativo en iOS / animación HCE en Android
- [ ] `BalanceCard` widget con saldo en vivo (WebSocket)
- [ ] Flujo de recarga con Stripe SDK + Apple Pay + Google Pay
- [ ] `MapScreen` con líneas y paradas (maplibre_gl + GeoJSON de `/v1/lines`)
- [ ] `TripsHistoryScreen` con paginación infinita
- [ ] `IncidentsScreen` para reportar problemas
- [ ] Notificaciones push (FCM Android + APNs iOS) + cliente Socket.IO

## Troubleshooting

Ver [`docs/MOBILE.md`](../docs/MOBILE.md) y [`docs/TROUBLESHOOTING.md`](../docs/TROUBLESHOOTING.md).

# Release del móvil — instrucciones de publicación

> **Esto NO se hace hasta tener:** convenio firmado con el Ayuntamiento, decisión sobre pasarela de pago real, Apple Developer Program ($99/año), Google Play Console ($25 una vez), y dominio + certificados configurados.

## 1. Pre-flight checklist

- [ ] Backend desplegado en producción (HTTPS válido, no `localhost`).
- [ ] `API_URL`, `WS_URL`, `STRIPE_PUBLISHABLE_KEY`, `APPLE_PAY_MERCHANT_ID`, `GOOGLE_SERVER_CLIENT_ID` resueltos.
- [ ] DPIA RGPD archivada y firmada.
- [ ] Pasarela de pagos en modo producción (no test mode).
- [ ] Webhook Stripe configurado contra el dominio público + secret rotado.
- [ ] `auditoría externa OWASP ASVS L2` superada.
- [ ] Tests CI verdes en `main`.

## 2. Versionado

`pubspec.yaml` → `version: X.Y.Z+N` donde:
- `X.Y.Z` = versión semver visible al usuario.
- `N` = build number (entero monotónico). Android usa esto como `versionCode`; iOS como `CFBundleVersion`.

**Regla:** subir `N` en cada upload a stores. Si una build se rechaza, ya no se puede reutilizar `N`.

## 3. Android — Google Play

### Generar keystore (UNA SOLA VEZ)

```bash
keytool -genkey -v \
        -keystore upload-keystore.jks \
        -keyalg RSA -keysize 2048 -validity 10000 \
        -alias upload
```

**Guardar el keystore en sitio seguro + backup en KMS/Vault.** Si se pierde, no se puede actualizar la app — habrá que crear una app nueva en Play Console.

### Configurar firma

1. Copiar `mobile/android/key.properties.example` → `mobile/android/key.properties`.
2. Rellenar credenciales reales.
3. Confirmar que `key.properties` está en `.gitignore` (ya lo está).

### `mobile/android/app/build.gradle.kts` debe incluir:

```kotlin
import java.util.Properties
import java.io.FileInputStream

val keystoreProperties = Properties()
val keystorePropertiesFile = rootProject.file("key.properties")
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(FileInputStream(keystorePropertiesFile))
}

android {
    signingConfigs {
        create("release") {
            keyAlias = keystoreProperties["keyAlias"] as String
            keyPassword = keystoreProperties["keyPassword"] as String
            storeFile = file(keystoreProperties["storeFile"] as String)
            storePassword = keystoreProperties["storePassword"] as String
        }
    }
    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("release")
            isMinifyEnabled = true
            isShrinkResources = true
        }
    }
}
```

### Build AAB para Play Store

```powershell
cd mobile
flutter build appbundle --release `
  --dart-define=API_URL=https://api.nfc-elpuerto.com/api/v1 `
  --dart-define=WS_URL=https://api.nfc-elpuerto.com `
  --dart-define=STRIPE_PUBLISHABLE_KEY=pk_live_xxx `
  --dart-define=APPLE_PAY_MERCHANT_ID=merchant.com.elpuerto.nfctransporte `
  --dart-define=GOOGLE_SERVER_CLIENT_ID=xxxxxxxxxx.apps.googleusercontent.com `
  --dart-define=FLAVOR=prod

# Output: build/app/outputs/bundle/release/app-release.aab
```

### Subir a Play Console

1. Abrir [Play Console](https://play.google.com/console).
2. Crear app (primera vez): rellenar ficha, screenshots, política privacidad.
3. Release management → Production → Crear release → subir AAB.
4. Revisar → Continuar al rollout (puede tardar 1-3 días en revisión Google).

### Permisos sensibles (a justificar en Play Console)

- `NFC` y `NFC_HCE` → justificación: tarjeta de transporte virtual.
- `CAMERA` → justificación: escaneo de QR del validador.
- `POST_NOTIFICATIONS` → justificación: confirmaciones de recarga y viaje.

## 4. iOS — App Store

### Pre-requisitos

- Apple Developer Program activo ($99/año).
- Bundle Identifier registrado: `com.elpuerto.nfctransporte`.
- App ID con capabilities:
  - **NFC Tag Reading** (lectura UID)
  - **Sign in with Apple**
  - **Apple Pay** (Merchant ID `merchant.com.elpuerto.nfctransporte`)
  - **Push Notifications** (cuando se añada FCM/APNs en fase 2.C+)
  - **Associated Domains** (`applinks:app.nfc-elpuerto.com`)
- Provisioning Profile de distribución generado.
- App generada en App Store Connect con metadatos completos.

### Build IPA

```bash
cd mobile
flutter build ios --release \
  --dart-define=API_URL=https://api.nfc-elpuerto.com/api/v1 \
  --dart-define=WS_URL=https://api.nfc-elpuerto.com \
  --dart-define=STRIPE_PUBLISHABLE_KEY=pk_live_xxx \
  --dart-define=APPLE_PAY_MERCHANT_ID=merchant.com.elpuerto.nfctransporte \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=xxx.apps.googleusercontent.com \
  --dart-define=FLAVOR=prod
```

Después:

```bash
cd ios
open Runner.xcworkspace
# En Xcode: Product → Archive → Distribute App → App Store Connect
```

### Universal Links — `apple-app-site-association`

El backend debe servir en `https://app.nfc-elpuerto.com/.well-known/apple-app-site-association`:

```json
{
  "applinks": {
    "apps": [],
    "details": [
      {
        "appID": "TEAMID.com.elpuerto.nfctransporte",
        "paths": ["/verify-email*", "/reset-password*"]
      }
    ]
  }
}
```

Servirlo con `Content-Type: application/json`, sin `.json` en la URL, accesible sin auth.

### Android — `assetlinks.json`

Equivalente en `https://app.nfc-elpuerto.com/.well-known/assetlinks.json`:

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.elpuerto.nfctransporte",
    "sha256_cert_fingerprints": ["<HUELLA SHA256 DEL KEYSTORE>"]
  }
}]
```

Obtener el fingerprint con: `keytool -list -v -keystore upload-keystore.jks`.

## 5. Variables sensibles en CI

GitHub Actions Secrets necesarios:
- `ANDROID_KEYSTORE_BASE64` — el `upload-keystore.jks` codificado en base64.
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
- `STRIPE_PUBLISHABLE_KEY`
- `APPLE_PAY_MERCHANT_ID`
- `GOOGLE_SERVER_CLIENT_ID`
- iOS: certificate + provisioning profile en base64 + passwords (configuración avanzada — fase 4).

## 6. Política de versiones / rollout

- **Soft launch:** publicar en Play Internal Testing + TestFlight con un grupo de 20-50 conductores de pruebas + soporte municipal durante 2 semanas.
- **Beta abierta:** ampliar a 500 usuarios. Monitorizar:
  - Crash rate en Sentry < 0.5%
  - Conversion del registro (% que verifica email) > 70%
  - Tasa de éxito de validación NFC > 95%
- **Producción:** rollout escalonado 10% → 25% → 50% → 100% durante 1 semana.
- **Rollback:** preparar nueva build con `version: X.Y.Z+N+1` lista. Play Console permite halts inmediatos.

## 7. Post-release

- Monitorizar Sentry / Crashlytics primeras 48h cada hora.
- Backend: alertas Grafana por anomalías (recargas fallidas, latencia trips/board).
- Customer support: equipo dedicado con acceso al admin para resolver incidencias en < 24h.
- KPIs semanales: usuarios activos, viajes, recaudación, % tarjeta virtual vs física.

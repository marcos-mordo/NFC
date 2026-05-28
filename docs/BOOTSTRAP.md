# Bootstrap — de cero a "arrancando"

Esta guía es para el dev que se sienta delante del repo por primera vez y
quiere ver el sistema funcionando en su máquina en **menos de 30 minutos**.

## 0. Pre-requisitos

| Software | Versión mínima | Cómo verificar |
|---|---|---|
| Node.js | 22.x | `node -v` |
| pnpm | 9.15+ | `pnpm -v` (instalar con `corepack enable && corepack prepare pnpm@9.15.0 --activate`) |
| Docker + Compose | reciente | `docker compose version` |
| Flutter | 3.27+ | `flutter --version` |
| Dart | 3.6+ (viene con Flutter) | `dart --version` |
| AWS CLI | 2.x (sólo para despliegue) | `aws --version` |
| Terraform | 1.9+ (sólo para infra) | `terraform -v` |

## 1. Backend + admin (5 min)

```powershell
# Una sola vez en la raíz del repo
pnpm install

# Backend env
cp backend/.env.example backend/.env
# Generar AES key:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
# Pegar resultado en VIRTUAL_CARD_ENCRYPTION_KEY del .env

# Admin env
cp admin/.env.example admin/.env

# Levantar infra (Postgres + Redis + pgAdmin)
pnpm docker:up

# Aplicar migraciones (las SQL están commiteadas en backend/prisma/migrations/)
pnpm db:migrate

# Sembrar datos de prueba
pnpm db:seed

# Arrancar backend (terminal 1)
pnpm backend:dev          # → http://localhost:3000/api/v1, http://localhost:3000/docs

# Arrancar admin (terminal 2)
pnpm admin:dev            # → http://localhost:5173
```

Login admin: `admin@elpuerto.local` / `Admin1234!`
Login usuario seed: `usuario@test.local` / `Usuario1234!`

## 2. App móvil Flutter (10 min)

```powershell
cd mobile
flutter pub get
dart run build_runner build --delete-conflicting-outputs

# Emulador Android (10.0.2.2 = host del emulador)
flutter run --dart-define=API_URL=http://10.0.2.2:3000/api/v1 \
            --dart-define=WS_URL=http://10.0.2.2:3000

# iPhone Simulator
flutter run --dart-define=API_URL=http://localhost:3000/api/v1 \
            --dart-define=WS_URL=http://localhost:3000

# Dispositivo físico — usa tu IP de LAN:
flutter run --dart-define=API_URL=http://192.168.1.X:3000/api/v1 \
            --dart-define=WS_URL=http://192.168.1.X:3000
```

Si Flutter se queja de archivos nativos que faltan, ejecuta:
```powershell
flutter create . --org com.elpuerto.nfctransporte --platforms=android,ios
```
(eso solo añade lo que falta; no toca lo que ya está)

## 3. App validador (5 min)

```powershell
cd validator
flutter pub get
flutter run --dart-define=API_URL=http://10.0.2.2:3000/api/v1 \
            --dart-define=DISABLE_KIOSK=true   # NECESARIO en dev — sin esto la pantalla queda fija
```

Para "configurar" el validador en dev:

1. Crea uno desde el admin: `POST /admin/validators` → te devuelve `serviceToken` UNA VEZ.
2. En la pantalla onboarding del validador, introduce manualmente:
   - **Serial**: lo que pusiste al crear (ej. `VAL-EPS-0001`)
   - **Token**: el que devolvió la API

## 4. Tests (3 min)

```powershell
# Backend unitarios + e2e
cd backend
pnpm test           # unit
pnpm test:e2e       # e2e (requiere Postgres+Redis levantados)

# Mobile widget tests
cd mobile
flutter test

# k6 smoke (backend ya corriendo)
docker run --rm -i -e BASE_URL=http://host.docker.internal:3000 \
  grafana/k6 run - < infra/k6/smoke.js
```

## 5. Husky hooks (1 min)

Al hacer `pnpm install`, husky se instala automáticamente. Verifica:

```powershell
ls .husky/   # debería listar pre-commit + commit-msg + _/
```

Si no aparece, fuerza:
```powershell
pnpm prepare
```

A partir de ahí, cualquier commit pasa por:
- `lint-staged` → prettier de los archivos staged
- `commitlint` → valida formato Conventional Commits

## 6. Variables que faltan para que funcione todo "de verdad"

Las siguientes son OPCIONALES — el sistema arranca sin ellas, pero esas
funcionalidades quedan en modo mock/desactivado.

| Variable | Sin ella, ¿qué pasa? | Cómo obtenerla |
|---|---|---|
| `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` | Recargas van a `MockPaymentAdapter` | Stripe Dashboard → API keys |
| `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` | Login Google deshabilitado | Google Cloud Console |
| `APPLE_CLIENT_ID` + `APPLE_PRIVATE_KEY_PATH` | Login Apple deshabilitado | Apple Developer Program |
| `SMTP_HOST` etc. | Emails se imprimen en logs (no se envían) | Proveedor SMTP real (SES, Mailgun, etc.) |
| `SENTRY_DSN` | Sin tracking de errores | Sentry → New project → Node.js |
| `STRIPE_PUBLISHABLE_KEY` (en `--dart-define` de Flutter) | Recargas móviles en modo demo | Stripe Dashboard |
| `GOOGLE_SERVER_CLIENT_ID` (Flutter) | Botón Google Sign-In oculto | Google Cloud Console |
| `CERT_PINS` (Flutter prod) | Sin cert pinning | `openssl s_client … | openssl dgst -sha256 -binary | base64` contra tu cert |

## 7. Despliegue AWS (30-60 min, opcional)

Si tienes una AWS account vacía y quieres ver el stack productivo:

```bash
cd infra/terraform/envs/staging

# Bootstrap state (UNA VEZ):
aws s3api create-bucket --bucket nfc-tf-state --region eu-west-1 \
  --create-bucket-configuration LocationConstraint=eu-west-1
aws dynamodb create-table --table-name nfc-tf-locks --region eu-west-1 \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST

# Init + plan + apply
terraform init \
  -backend-config="bucket=nfc-tf-state" \
  -backend-config="key=staging/terraform.tfstate" \
  -backend-config="region=eu-west-1" \
  -backend-config="dynamodb_table=nfc-tf-locks"

terraform plan \
  -var "container_image=PLACEHOLDER:latest" \
  -var "route53_zone_id=Z123ABC" \
  -var "acm_backend_certificate_arn=arn:aws:acm:eu-west-1:..." \
  -out=plan.tfplan

terraform apply plan.tfplan
```

Coste aproximado del staging mientras esté arriba: **~140 €/mes**. `terraform destroy` lo apaga todo.

## 8. Si algo falla

Ver [`docs/TROUBLESHOOTING.md`](TROUBLESHOOTING.md). Los errores más comunes y sus soluciones están documentados.

Si tras seguir esta guía algo aún no arranca, abrir issue con etiqueta `bootstrap` incluyendo:
- Versión del SO
- Output de `node -v && pnpm -v && flutter --version`
- Error completo
- Archivo `.env` (SIN los valores secretos — solo nombres de variables)

# Roadmap

## Fase 1 — Backend + BD + Admin + Docker ✅ COMPLETADA

- [x] Estructura monorepo (pnpm workspaces)
- [x] Esquema Prisma completo (16 modelos, 11 enums)
- [x] Bootstrap NestJS (config zod, helmet, CORS, Swagger, pino, throttler, validation pipe)
- [x] Infra Docker (Postgres 16, Redis 7, pgAdmin, Dockerfile multi-stage)
- [x] Crypto service (AES-256-GCM, sha256, hmac)
- [x] Health endpoints (live + ready)
- [x] Puertos (PaymentGateway, NfcOperator, PushNotifier)
- [x] Seed inicial (admin, usuario, tarjeta, planes, línea L1)
- [x] **Módulo Auth completo** — Local + JWT access/refresh con rotación y detección de reuso + Google + Apple + RBAC (Roles + Permissions) + lockout brute-force
- [x] **Módulos dominio** — users, cards, virtual-cards (HCE+QR), balances (optimistic lock), recharges, payments (webhook), trips (antifraude), network, audit
- [x] **Adapters concretos** — StripeAdapter, MockPaymentAdapter, MockNfcOperatorAdapter, MockPushAdapter
- [x] **Admin React** — Vite + TanStack Router/Query + shadcn/ui + dark mode + login + dashboard + users + cards + recargas manuales
- [x] **CI GitHub Actions** — lint + tests con Postgres/Redis + build admin + docker build
- [x] **Docs** — ARCHITECTURE, API, SECURITY, NFC, PAYMENTS, DEPLOY, DEVELOPMENT, CONSTRAINTS, TROUBLESHOOTING, ROADMAP

## Fase 1.1 — Hardening ✅ COMPLETADA

- [x] Tests e2e críticos (auth flow + recarga end-to-end + virtual cards + verificación)
- [x] Tests unitarios BalancesService (idempotencia + optimistic lock)
- [x] Stats reales para el dashboard (overview + hourly + top-lines)
- [x] Reembolsos: `POST /v1/admin/transactions/:id/refund` (con pasarela + ajuste saldo)
- [x] Export CSV streaming: usuarios, tarjetas, transacciones, recargas
- [x] 2FA TOTP real con `otplib` (setup/enable/disable + QR data URL)
- [x] Verificación de email con token de un solo uso
- [x] Recuperación de contraseña sin email enumeration
- [x] Email port + ConsoleEmailAdapter + SmtpEmailAdapter + templates HTML
- [x] Incidents module completo (reporte usuario + resolución admin)
- [x] Notifications module (in-app + push + realtime)
- [x] WebSocket Gateway autenticado por JWT con salas user:/card:
- [x] Admin actualizado: dashboard con KPIs reales, página incidents, página exports

## Fase 2.A — Mobile design system + Auth ✅ COMPLETADA

- [x] Setup Flutter 3.27 + Riverpod + GoRouter + Dio + secure storage
- [x] UI design system Material 3 con paleta corporativa Bahía + dark mode + Inter
- [x] Router declarativo con auth guard reactivo
- [x] ApiClient con interceptores: Bearer + refresh single-flight + unwrap envelope + ApiException mapping
- [x] AuthController con restore desde Keychain/Keystore + decode JWT
- [x] AuthRepository contra endpoints reales del backend
- [x] Pantallas auth: Splash, Login, Register, ForgotPassword, ResetPassword (deep link), VerifyEmail (deep link)
- [x] Widgets compartidos: PrimaryButton, AppTextField, ErrorBanner, AuthScaffold
- [x] Validators reutilizables alineados con el backend
- [x] HomeScreen placeholder con bottom nav 4 destinos + perfil con logout
- [x] AndroidManifest con NFC + HCE service + cámara + deep links + AID propietario
- [x] iOS Info.plist con NFC reader + URL schemes + Universal Links + AIDs ISO7816
- [x] docs/MOBILE.md con arquitectura, deep links, NFC, testing, build

## Fase 2.B — Tarjeta virtual + Recarga + Realtime ✅ COMPLETADA

- [x] HceCardService Kotlin nativo emulando APDU SELECT con AID propietario
- [x] MainActivity con MethodChannel `nfctransporte/hce` para inyectar/limpiar token
- [x] VirtualCardController con auto-rotación 5s antes de expirar
- [x] VirtualCardScreen con QR dinámico animado + countdown bar + estados loading/error
- [x] Lectura NFC físico (UID) → POST /v1/cards/scan con normalización hex mayúsculas
- [x] BalanceCard widget con animación TweenAnimationBuilder + gradiente corporativo
- [x] RealtimeService Socket.IO con auth JWT + reconnect exponencial + broadcast stream
- [x] BalanceController escuchando `balance:updated` y `trip:boarded` en vivo
- [x] RechargeSheet con presets 5/10/20/50€ + selector Apple Pay / Google Pay / Tarjeta
- [x] RechargeController con creación de intent contra `/recharges`
- [x] TripsScreen con histórico real, color de línea, indicador de fraude
- [x] NetworkScreen con líneas expansibles + paradas (preparado para mapa)
- [x] NotificationsScreen con mark-as-read + mark-all + unread badge en vivo
- [x] IncidentReportScreen con 8 categorías cerradas y validación
- [x] HomeScreen reescrito con 4 tabs reales + acciones rápidas + SnackBars realtime

## Fase 2.C — Polish y producción móvil ✅ COMPLETADA

- [x] Integración real `flutter_stripe` con PaymentSheet (con fallback demo)
- [x] BonusesScreen con compra (descuenta saldo) + módulo backend BonusesModule
- [x] MapScreen con `flutter_map` + OpenStreetMap tiles (sin token) + polylines + paradas
- [x] Modo offline (cache saldo + ConnectivityWatcher + banner offline)
- [x] Google Sign-In nativo (`google_sign_in`) + Apple Sign-In nativo (`sign_in_with_apple`)
- [x] Endpoint backend `/auth/oauth/exchange` para id_token móvil
- [x] Tests unitarios (validators + realtime_event)
- [x] Widget test smoke del LoginScreen
- [x] CI Flutter en GitHub Actions (analyze + format + test + APK debug)
- [x] Build firmado — plantillas + docs MOBILE_RELEASE.md
- [x] Semantics + tap targets ≥48dp (theme M3 ya cumple)

## Fase 2.D — Pendiente fino (cuando haya credenciales reales)

- [ ] FCM Android + APNs iOS para push (cuando haya FirebaseAdapter en backend)
- [ ] Integration tests con backend en Docker
- [ ] Golden tests de pantallas principales
- [ ] Verificación JWKS de id_token Google/Apple en backend (firma real)
- [ ] Backup codes 2FA + cifrado en reposo del totpSecret

## Fase 3 — Validador del bus (terminal NFC físico) ✅ COMPLETADA

- [x] Backend: schema Validator ampliado con serviceTokenHash/lineId/lastSyncedAt
- [x] Backend: ValidatorAuthGuard con X-Validator-Token (sha256 + comparación segura)
- [x] Backend: ValidatorsService con board online + applyOfflineBatch idempotente + register/rotate/decommission
- [x] Backend: 7 endpoints — config, heartbeat, board, sync/batch + 3 admin
- [x] Backend: antifraude (anti-rebote 5s + anti-clonación 60s + skew offline)
- [x] Backend: ValidatorsModule registrado en AppModule
- [x] Validator app: proyecto Flutter independiente con pubspec propio
- [x] Validator app: tema solo-dark con tamaños grandes para terminal
- [x] Validator app: kiosko (WakeLock + immersiveSticky + portrait fijo)
- [x] Validator app: OnboardingScreen con QR provisioning + manual
- [x] Validator app: BoardingScreen con 4 estados (idle/processing/allow/deny) + scanner QR
- [x] Validator app: BoardingController con loop NFC continuo + state machine + reset 3s
- [x] Validator app: cola offline persistente (SharedPreferences JSON FIFO, edad max 4h)
- [x] Validator app: SyncWorker con backoff exponencial + connectivity listener
- [x] Validator app: AndroidManifest con NFC required + HOME intent + boot completed
- [x] Docs: validator/README.md + docs/VALIDATOR.md con protocolo, kiosko, despliegue

## Fase 3.1 — Hardening del validador (pendiente)

- [ ] DeviceAdminReceiver Kotlin para Device Owner Mode automático
- [ ] OTA updates firmados con clave pública embebida
- [ ] Logs locales con HMAC del servidor
- [ ] TLS pinning del backend
- [ ] Telemetría enriquecida en /heartbeat (batería, tasa lectura, queue size)
- [ ] Sonidos accesibilidad (allow/deny)

## Fase 4 — Producción AWS + Observabilidad ✅ COMPLETADA (IaC)

- [x] Backend hardening: Sentry SDK + SentryGlobalFilter + OpenTelemetry auto-instrumentations + graceful shutdown
- [x] Sanitización de cabeceras sensibles en eventos Sentry (Authorization, Cookie, X-Validator-Token)
- [x] Helmet con CSP estricto + HSTS preload + `trust proxy 1` en producción
- [x] IaC Terraform: módulos network (VPC 3-tier con NAT) + database (RDS Multi-AZ encriptado + parameter group) + cache (Redis cluster TLS) + secrets (KMS dedicada + rotación) + backend (ECS Fargate + ALB + autoscaling CPU + circuit breaker + ECS Exec) + admin_cdn (S3 + CloudFront + OAC + ACM us-east-1 + Route53)
- [x] Composición envs/staging (single-AZ, db.t4g.small) + envs/prod (Multi-AZ, db.t4g.medium, 3 tasks)
- [x] CI/CD deploy-backend.yml: OIDC AWS, build ECR, register task def, migration one-shot bloqueante, rolling update, smoke test
- [x] CI/CD deploy-admin.yml: build con env-specific VITE_API_URL, S3 sync con cache headers correctos (assets immutable, html no-cache), CloudFront invalidation
- [x] k6: smoke (post-deploy) + boarding-load (1000 TPS objetivo) + mixed-load (distribución real 70/10/10/5/5)
- [x] docs/OPERATIONS.md runbook completo (deploy, rollback, incidents, on-call SLA, DR)
- [x] docs/RGPD_DPIA.md plantilla DPIA lista para DPO del Ayuntamiento
- [x] docs/OWASP_ASVS_L2.md autoauditoría 88% cobertura (85/96 controles, 11 pendientes documentados)
- [x] docs/OBSERVABILITY.md con queries CloudWatch + 3 dashboards a crear

## Fase 4.1 — Hardening técnico ✅ COMPLETADA

- [x] Endpoint export RGPD (ZIP CSV con todos los datos del usuario + MANIFEST)
- [x] HIBP password breach check al register + reset (k-anonymity, sin enviar password)
- [x] Backup codes 2FA (10 unidades XXXX-XXXX, sha256 en BD, regenerables)
- [x] Cifrado at-rest del `totpSecret` (AES-256-GCM con AAD `totp-secret-v1`)
- [x] Notificación de logins sospechosos por IP nueva (/24 IPv4 o /48 IPv6) + email
- [x] Cert pinning móvil con `crypto` + Dio `validateCertificate` + lista rotable
- [x] Dependabot multi-ecosystem semanal (npm + pub + actions + docker + terraform)
- [x] Doc: SECURITY.md + OWASP_ASVS_L2.md actualizados — **cobertura 95%** (91/96)

## Fase 4.2 — Cierre real (requiere actores externos)

- [ ] Auditoría externa OWASP ASVS L2 (presencial)
- [ ] Acuerdo concesionario → `ConcesionarioPaymentAdapter`
- [ ] Acuerdo operador NFC → claves DESFire → `DesfireOperatorAdapter`
- [ ] Pilotos con flota real (1 línea, 2 buses)
- [ ] Despliegue progresivo (canary 10% → 50% → 100%)
- [ ] Worker de anonimización RGPD post-retención 4 años
- [ ] KMS / Vault dedicado para `VIRTUAL_CARD_ENCRYPTION_KEY`

## Fase Acción — Comercial ejecutable ✅ COMPLETADA

- [x] `docs/GANTT.md` — cronograma visual 9 meses con hitos de cobro
- [x] `docs/EMAILS_PRIMER_CONTACTO.md` — plantillas para 3 ayuntamientos (concejal + carta certificada + LinkedIn TIC + 2 seguimientos) con tácticas de respuesta
- [x] Guía paso a paso de prueba local — niveles 1-4 (admin → móvil → validador → end-to-end)

## Fase 100% — Arrancabilidad real + features ✅ COMPLETADA

- [x] `prisma/migrations/20260101000000_init/migration.sql` — schema completo SQL ejecutable sin `prisma migrate dev`
- [x] `prisma/migrations/20260201000000_transfer_flag/` — flag `isTransfer` en trips
- [x] `prisma/migrations/20260301000000_service_alerts/` — tabla service_alerts
- [x] Mobile: settings.gradle.kts + build.gradle.kts (app + root) + gradle.properties + styles.xml light/night + launch_background + proguard-rules
- [x] Mobile iOS: AppDelegate.swift + Runner.entitlements + Podfile
- [x] Validator: MainActivity.kt + settings.gradle.kts + build.gradle.kts + gradle.properties + styles.xml + strings.xml
- [x] Bug fix Stripe API version inválida → SDK pinneado
- [x] Bug fix MockPaymentAdapter sin firma → opcional `MOCK_WEBHOOK_SECRET` HMAC
- [x] Bug fix UsersExportService sin OAuth identities → añadido
- [x] Feature: `FreeTransferService` + `Trip.isTransfer` (transbordo gratuito 60min entre líneas distintas)
- [x] Feature: `ServiceAlert` modelo + CRUD admin + endpoint público `/service-alerts/active`
- [x] Admin: `UserDetailPage` con tarjetas, viajes, transacciones, acciones
- [x] Admin: `AuditLogPage` con filtros action/resource
- [x] Admin: `ServiceAlertsPage` con CRUD de avisos
- [x] Admin: navegación clickable usuarios + 3 entradas nuevas en sidebar
- [x] Backend: endpoints `/admin/users/:id/{cards,trips,transactions}` + `/admin/audit`
- [x] Worker BullMQ real `EmailWorker` con cola `emails` (concurrencia 10, backoff exponencial, retries 5)
- [x] `EmailEnqueuer` fachada — Verification y LoginSecurity ahora encolan async
- [x] Husky pre-commit (lint-staged) + commit-msg (commitlint conventional)
- [x] PR template + bug/feature issue templates + CODEOWNERS
- [x] `docs/BOOTSTRAP.md` — guía 30 minutos de cero a corriendo

## Fase 5 — Paquete comercial ✅ COMPLETADA

- [x] `docs/PROPUESTA_AYUNTAMIENTO.md` — documento ejecutivo para alcalde/concejales con ROI 3 años
- [x] `docs/PRESUPUESTO.md` — desglose económico por fases (piloto 23.5k€, extensión 94k€, anual 51k€)
- [x] `docs/CRONOGRAMA.md` — plan semana a semana con hitos y riesgos
- [x] `docs/PILOTO_PLAN.md` — especificación firmable del piloto 3 meses + KPIs + criterios de éxito + escenarios de salida
- [x] `docs/PLIEGO_CUMPLIMIENTO.md` — checklist contra LCSP/RGPD/ENS/Accesibilidad/Admin electrónica con 77 puntos trazados
- [x] `docs/COMPARATIVA.md` — vs Indra/GMV/Tussam con tabla honesta y posicionamiento explícito
- [x] `docs/FAQ_AYUNTAMIENTO.md` — 28 preguntas técnicas anticipadas para reunión con Concejalía + IT + Movilidad

## Fase 5 — Extensiones futuras

- Apple Wallet / Google Wallet passes (PKPass / Google Pay Passes API)
- Tarjeta familiar / multipasajero
- Bono escolar con verificación de centro
- Bono social con cruce contra padrón / servicios sociales del Ayuntamiento
- Subvenciones del Consorcio de Transportes de la Bahía de Cádiz
- Integración con otras flotas (interurbano)
- Open Data: GTFS-RT en tiempo real
- IA antifraude (detección de patrones anómalos)
- Predicción de demanda por línea/hora para optimización de flota

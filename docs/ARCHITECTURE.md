# Arquitectura — NFC Transporte El Puerto

## Principios

1. **Clean Architecture** — dominio independiente de frameworks y proveedores externos.
2. **Puertos y adaptadores** (hexagonal) — toda integración externa entra por un `Port` (interface en `src/shared/ports/`) con implementaciones intercambiables (`Adapter`) vía DI de Nest. Esto es clave para la fase de adjudicación: el día que haya convenio con el concesionario, sustituimos `StripeAdapter` por `ConcesionarioAdapter` sin tocar el dominio.
3. **Feature-first** — cada capacidad de negocio vive en su carpeta `src/modules/<feature>/` con `controller`, `service`, `repository`, `dto`, `entities`, `guards`, `tests`.
4. **Single source of truth de saldo** — el saldo siempre vive en la tabla `balances` del backend. El chip NFC físico aporta el UID; el saldo en el chip (cuando se pueda escribir) es **cache** del backend, no fuente de verdad.
5. **Validación en el borde** — DTOs con `class-validator` en cada controlador; el dominio asume datos válidos.

## Capas

```
modules/<feature>/
  ├── <feature>.controller.ts       ← HTTP (DTOs in/out, Swagger, guards)
  ├── <feature>.service.ts          ← Casos de uso (orquesta repos + ports)
  ├── <feature>.repository.ts       ← Acceso a Prisma (única capa que lo toca)
  ├── dto/                          ← Entrada/salida tipadas
  ├── entities/                     ← Modelos de dominio (si difieren del Prisma)
  ├── guards/                       ← Authz específico del feature
  └── <feature>.module.ts
```

## Módulos previstos

| Módulo        | Responsabilidad |
|---------------|-----------------|
| `auth`        | Login local + OAuth (Google/Apple), JWT access + refresh rotación |
| `users`       | Perfil, RGPD (export/borrado), preferencias |
| `admin`       | Gestión de administradores (RBAC) |
| `cards`       | Tarjetas físicas: alta, asignación, bloqueo, UID |
| `virtual-cards` | Tokenización HCE (Android) + QR cifrado (iOS), rotación |
| `balances`    | Saldo + transferencias con optimistic locking |
| `recharges`   | Recarga vía pasarela + manual por admin |
| `payments`    | Webhooks Stripe/concesionario, capturas, reembolsos |
| `trips`       | Boarding/alighting, cálculo tarifa, antifraude |
| `bonuses`     | FarePlans + BonusPurchases (consumo automático en trips) |
| `fleet`       | Vehículos y validadores |
| `network`     | Líneas, rutas, paradas |
| `incidents`   | Soporte y reportes |
| `audit`       | Append-only log de acciones sensibles |
| `notifications` | Push (FCM/APNs) + websocket en vivo |
| `health`      | Liveness/readiness |

## Puertos abiertos (adapters)

| Port               | Adapter actual | Adapter futuro |
|--------------------|----------------|----------------|
| `PaymentGatewayPort` | `StripeAdapter` (fase comercial), `MockAdapter` (dev) | `ConcesionarioAdapter` (con convenio) |
| `NfcOperatorPort`    | `MockNfcOperatorAdapter` (UID + saldo backend) | `DesfireOperatorAdapter` (con claves operador) |
| `PushNotifierPort`   | `MockPushAdapter` (logs) | `FirebaseAdapter` (FCM+APNs) |

## Flujos críticos

### Recarga

```
[App] POST /recharges (amount, paymentMethod)
   ↓
[RechargesService]
   ├─ crea Transaction(PENDING, idempotencyKey)
   ├─ PaymentGatewayPort.createIntent()
   └─ devuelve clientSecret al cliente
       ↓
[App] confirma pago (Stripe SDK / Apple Pay / Google Pay)
       ↓
[Webhook POST /payments/webhook]
   ↓
[PaymentsService.handleWebhook]
   ├─ verifica firma (PaymentGatewayPort.parseWebhook)
   ├─ encuentra Transaction por externalRef
   ├─ atomicamente: UPDATE balances + UPDATE transactions + INSERT recharge_history
   ├─ websocket.emit('balance:updated', userId)
   └─ PushNotifier.send(...)
```

### Validación de viaje (NFC en validador del bus)

```
[Validador] POST /trips/board { cardUid | virtualToken, validatorId }
   ↓
[TripsService.board]
   ├─ resuelve cardId por UID o desencripta virtualToken
   ├─ verifica Card.status == ACTIVE && !blocked
   ├─ calcula tarifa (bono activo? viaje normal?)
   ├─ atómico:
   │    INSERT Trip(IN_PROGRESS)
   │    UPDATE Balance (saldo -= fare) con optimistic lock
   │    INSERT Transaction(TRIP_FARE)
   ├─ devuelve { allow: true, newBalance } al validador
   └─ (opcional) emite token nuevo para HCE rotación
```

### Modo offline temporal del validador

El validador puede aceptar viajes con saldo desconocido durante hasta N minutos sin red. Persiste localmente y sincroniza al recuperar conectividad. El backend recibe lotes con timestamps; antifraude marca `fraudScore` si hay solapamientos imposibles (misma tarjeta en dos validadores a la vez).

## Seguridad

Ver [`SECURITY.md`](SECURITY.md). Resumen:

- argon2id para passwords (admin y usuario)
- JWT access (15 min) + refresh rotativo con detección de reuso
- AES-256-GCM para tokens HCE/QR (clave en variable de entorno → KMS en producción)
- Helmet, CORS estricto, rate limiting global (throttler) + por endpoint sensible
- Auditoría obligatoria en acciones de admin (decorator `@Audit`)
- Soft-delete + cumplimiento RGPD (anonimización tras N días)

## Despliegue

Ver [`DEPLOY.md`](DEPLOY.md). Resumen:

- Local: `docker compose up -d` levanta Postgres + Redis + pgAdmin; `pnpm backend:dev` arranca el API con hot-reload.
- Staging/prod: imágenes Docker → ECS/EKS en AWS; secrets en AWS Secrets Manager; RDS PostgreSQL + ElastiCache Redis; ALB con TLS terminado.

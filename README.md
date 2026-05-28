# NFC Transporte — El Puerto de Santa María

Plataforma oficial de transporte urbano con tarjeta virtual NFC + tarjeta física, app móvil multiplataforma, panel administrativo y backend escalable.

> **Estado:** En desarrollo activo. Fase 1 — Backend + BD + Admin + Docker.

## Arquitectura general

```
┌────────────────────┐      ┌──────────────────┐      ┌──────────────────┐
│  App Móvil Flutter │      │   Admin Web      │      │  Validadores     │
│  (Android + iOS)   │      │  (React + Vite)  │      │  NFC / QR físicos│
└─────────┬──────────┘      └────────┬─────────┘      └────────┬─────────┘
          │                          │                         │
          │              HTTPS / WSS │ (JWT + RBAC)            │
          └──────────────────────────┼─────────────────────────┘
                                     ▼
                       ┌─────────────────────────┐
                       │   API NestJS (modular)  │
                       │   REST + WebSockets     │
                       │   Swagger + Rate limit  │
                       └────┬───────────┬────────┘
                            │           │
                ┌───────────▼──┐   ┌────▼─────────┐
                │  PostgreSQL  │   │    Redis     │
                │   (Prisma)   │   │ cache+queues │
                └──────────────┘   └──────────────┘
                            │
                ┌───────────▼─────────────┐
                │  Adapters externos      │
                │  - PaymentGateway       │
                │    (Stripe / concesi.)  │
                │  - NfcOperator          │
                │    (mock / MIFARE)      │
                │  - PushNotifier         │
                └─────────────────────────┘
```

Documentación detallada: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

## Estructura del monorepo

```
nfc-transporte/
├── backend/          # API NestJS + Prisma
├── admin/            # Dashboard React + Vite
├── mobile/           # App Flutter (fase 2)
├── infra/
│   ├── docker/       # docker-compose + Dockerfiles
│   └── k8s/          # manifests Kubernetes (futuro)
├── docs/             # Arquitectura, API, despliegue, seguridad
└── packages/         # Librerías compartidas (futuro)
```

## Requisitos

- **Node.js** ≥ 22 (LTS) — usa `nvm use` con el `.nvmrc` del repo
- **pnpm** ≥ 9
- **Docker** + Docker Compose
- **Flutter** ≥ 3.27 (solo fase 2)

## Inicio rápido

```bash
# 1. Instalar dependencias
pnpm install

# 2. Levantar infraestructura (Postgres, Redis, pgAdmin)
pnpm docker:up

# 3. Copiar variables de entorno
cp backend/.env.example backend/.env
cp admin/.env.example admin/.env

# 4. Aplicar migraciones y datos de prueba
pnpm db:migrate
pnpm db:seed

# 5. Levantar backend (modo dev con hot-reload)
pnpm backend:dev

# 6. En otra terminal, levantar el admin
pnpm admin:dev
```

Servicios disponibles:

| Servicio       | URL                          | Notas                      |
| -------------- | ---------------------------- | -------------------------- |
| API backend    | http://localhost:3000        |                            |
| Swagger UI     | http://localhost:3000/docs   |                            |
| Admin web      | http://localhost:5173        |                            |
| PostgreSQL     | localhost:5432               | user/pass en `.env`        |
| Redis          | localhost:6379               |                            |
| pgAdmin        | http://localhost:5050        | admin@local / admin        |

**Credenciales de seed:**

- Admin: `admin@elpuerto.local` / `Admin1234!`
- Usuario: `usuario@test.local` / `Usuario1234!`

## Documentación

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Arquitectura, Clean Architecture, puertos/adaptadores
- [`docs/API.md`](docs/API.md) — Visión general API (detalle vivo en Swagger)
- [`docs/SECURITY.md`](docs/SECURITY.md) — Modelo de amenazas, cifrado, RGPD
- [`docs/NFC.md`](docs/NFC.md) — Flujo NFC HCE Android, fallback QR iOS, lectura física
- [`docs/PAYMENTS.md`](docs/PAYMENTS.md) — Stripe + Apple Pay + Google Pay + integración concesionario
- [`docs/DEPLOY.md`](docs/DEPLOY.md) — Despliegue AWS / Kubernetes
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — Fases y backlog

## Restricciones técnicas conocidas

Ver [`docs/CONSTRAINTS.md`](docs/CONSTRAINTS.md). Resumen:

- **iOS** no permite HCE NFC a terceros — la tarjeta virtual en iPhone usa QR dinámico cifrado o Apple Wallet pass.
- **Lectura/escritura de tarjetas físicas reales** (MIFARE DESFire / Calypso) requiere convenio con el operador del transporte. La app lee el UID y opera el saldo en backend centralizado.
- **Pasarela de pago oficial** suele ser la del concesionario. Stripe está como adapter para fase comercial inicial; el adapter del concesionario se inyecta cuando haya convenio.

## Licencia

UNLICENSED — código privado en desarrollo. Propiedad pendiente de adjudicación contractual.

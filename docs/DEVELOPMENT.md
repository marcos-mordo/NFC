# Guía de desarrollo

## Convenciones de código

### Backend (NestJS)

- **TypeScript strict.** Nada de `any` salvo casos justificados con `// eslint-disable-next-line`.
- **Una capa = una responsabilidad:** Controller (HTTP) → Service (caso de uso) → Repository (Prisma). Nunca tocar Prisma desde Controller.
- **DTOs siempre con `class-validator` y `@ApiProperty`.** Esto valida + documenta en Swagger automáticamente.
- **Integraciones externas siempre detrás de un Port.** Si añades una pasarela/servicio nuevo (push provider, gateway, SMS), crea `src/shared/ports/<algo>.port.ts` con interface + token, e implementa Adapter en `src/adapters/<categoria>/`.
- **Errores:** lanza excepciones HTTP de NestJS (`BadRequestException`, etc.). `GlobalExceptionFilter` se encarga del resto. Para errores Prisma, ya están mapeados (P2002, P2025…).
- **Logs:** usa `Logger` de Nest o inyecta el de pino. No `console.log`.
- **Auditoría:** decora con `@Audit({ action, resource })` cualquier endpoint sensible.

### Admin React

- Páginas en `src/pages/`, componentes shadcn en `src/components/ui/`, layout en `src/components/layout/`.
- Llamadas API solo a través de `lib/api.ts` (incluye refresh automático y unwrap).
- Estado global mínimo → Zustand. Estado de servidor → TanStack Query.
- Forms → react-hook-form + zod.

## Añadir un módulo de dominio nuevo

Plantilla rápida:

```
src/modules/<feature>/
  ├── dto/
  │   ├── create-<feature>.dto.ts
  │   └── update-<feature>.dto.ts
  ├── <feature>.repository.ts        # solo aquí toca Prisma
  ├── <feature>.service.ts            # casos de uso
  ├── <feature>.controller.ts         # HTTP + DTOs + Swagger
  ├── <feature>.module.ts
  └── <feature>.service.spec.ts       # tests unitarios
```

Registra el módulo en `app.module.ts` en el grupo "dominio".

## Migraciones Prisma

```bash
# Crear migración a partir de cambios en schema.prisma:
cd backend
pnpm prisma:migrate:dev --name describe_the_change

# Aplicar en producción (sin generar):
pnpm prisma:migrate

# Reset total de la BD (sólo dev):
pnpm prisma:reset
```

**Nunca editar manualmente migraciones aplicadas.** Si necesitas corregir, crea una migración nueva que arregle.

## Seeds

`backend/prisma/seed.ts` es idempotente (usa upserts). Puede ejecutarse múltiples veces sin duplicar datos.

Para añadir datos:
1. Idempotencia primero. Usar `upsert` con `where: { uniqueField }`.
2. Logs claros con `console.log('✅ ...')`.
3. Si la nueva semilla es opcional, agrupa en función separada.

## Tests

- Unit: `*.spec.ts` junto al archivo testado. `pnpm test` corre todos.
- E2E (futuro): `test/e2e/*.e2e-spec.ts` con `pnpm test:e2e`. Levanta Postgres+Redis efímeros.
- Cobertura mínima objetivo: 70% módulos críticos (auth, balances, recharges, trips).

## Estilo de commits

Convencional:
```
feat(auth): add Google OAuth strategy
fix(balances): correct optimistic lock conflict message
refactor(cards): extract uid normalization
docs(deploy): add AWS Secrets Manager section
chore(deps): bump prisma to 6.2.1
```

## Pull Requests

- Una sola feature por PR.
- Incluir tests si tocas dominio.
- Actualizar docs relacionadas (`ARCHITECTURE.md`, `API.md`, etc.) si cambia comportamiento público.
- CI debe pasar verde (lint + tests + build admin).

## Estructura del repo (referencia rápida)

```
nfc-transporte/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.ts
│   │   └── migrations/         # generadas por prisma
│   ├── src/
│   │   ├── config/             # env validation + AppConfig
│   │   ├── shared/             # infra global
│   │   │   ├── prisma/
│   │   │   ├── redis/
│   │   │   ├── crypto/
│   │   │   ├── logger/
│   │   │   ├── filters/
│   │   │   ├── interceptors/
│   │   │   └── ports/          # interfaces de adapters
│   │   ├── adapters/           # implementaciones intercambiables
│   │   │   ├── payment/
│   │   │   ├── nfc/
│   │   │   └── push/
│   │   ├── modules/            # dominio
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── cards/
│   │   │   ├── virtual-cards/
│   │   │   ├── balances/
│   │   │   ├── recharges/
│   │   │   ├── payments/
│   │   │   ├── trips/
│   │   │   ├── network/
│   │   │   ├── audit/
│   │   │   └── health/
│   │   ├── app.module.ts
│   │   └── main.ts
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
├── admin/
│   ├── src/
│   │   ├── components/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── stores/
│   │   ├── styles/
│   │   └── main.tsx
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
├── infra/
│   └── docker/
│       ├── docker-compose.yml
│       └── postgres-init/
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── CONSTRAINTS.md
│   ├── DEPLOY.md
│   ├── DEVELOPMENT.md
│   ├── NFC.md
│   ├── PAYMENTS.md
│   ├── ROADMAP.md
│   └── SECURITY.md
├── .github/workflows/ci.yml
├── .gitignore
├── package.json                # raíz workspaces
├── pnpm-workspace.yaml
└── README.md
```

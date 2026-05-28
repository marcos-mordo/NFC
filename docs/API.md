# API — Visión general

> **Fuente viva:** Swagger UI en `http://localhost:3000/docs` cuando el backend está corriendo. Este documento resume las decisiones de diseño; el detalle de cada endpoint vive en Swagger.

## Convenciones

- Base path: `/api/v1`
- Auth: `Authorization: Bearer <accessToken>` salvo endpoints `@Public`.
- Versionado: en la URI (`/v1/...`). Breaking changes suben versión.
- Idiomas de mensajes: español por defecto. El frontend puede pasar `Accept-Language` (futuro).
- Idempotency: los endpoints de pago aceptan `idempotencyKey` en el body o header `Idempotency-Key`.

## Envoltura de respuesta

Todas las respuestas exitosas vienen envueltas:

```json
{
  "success": true,
  "data": { ... },
  "meta": { ... },         // opcional (paginación)
  "timestamp": "2026-05-24T18:25:43.511Z"
}
```

Errores:

```json
{
  "statusCode": 409,
  "message": "Ya existe una cuenta con ese email",
  "error": "ConflictException",
  "path": "/api/v1/auth/register",
  "timestamp": "2026-05-24T18:25:43.511Z",
  "requestId": "9f3b2c..."
}
```

## Paginación

Endpoints de listado admin aceptan:

| Param      | Default | Max   |
|------------|---------|-------|
| `page`     | 1       | —     |
| `pageSize` | 20      | 100   |
| `q`        | —       | —     |

Respuesta:
```json
{
  "items": [...],
  "total": 1234,
  "page": 1,
  "pageSize": 20
}
```

## Endpoints principales (resumen)

### Auth — usuarios finales (`/v1/auth`)
| Método | Path                | Descripción |
|--------|---------------------|-------------|
| POST   | /register           | Crear cuenta (email + password) |
| POST   | /login              | Login local |
| POST   | /refresh            | Rotar tokens |
| POST   | /logout             | Revocar refresh actual |
| POST   | /logout-all         | Revocar todas las sesiones |
| GET    | /me                 | Actor autenticado |
| GET    | /google             | Iniciar OAuth Google |
| GET    | /google/callback    | Callback Google |
| GET    | /apple              | Iniciar Sign in with Apple |
| POST   | /apple/callback     | Callback Apple |

### Auth admin (`/v1/admin/auth`)
| POST | /login | Login admin (+ TOTP) |

### Users
| GET    | /v1/users/me                 | Mi perfil |
| PATCH  | /v1/users/me                 | Actualizar perfil |
| POST   | /v1/users/me/change-password | Cambiar contraseña (revoca sesiones) |
| DELETE | /v1/users/me                 | Borrado RGPD (soft) |
| GET    | /v1/admin/users              | [Admin] Listar |
| GET    | /v1/admin/users/:id          | [Admin] Detalle |
| POST   | /v1/admin/users/:id/suspend  | [Admin] Suspender |
| POST   | /v1/admin/users/:id/unsuspend| [Admin] Reactivar |

### Cards
| GET  | /v1/cards/mine               | Mis tarjetas |
| POST | /v1/cards/scan               | Identificar por UID |
| GET  | /v1/cards/:id                | Detalle (ownership o admin) |
| POST | /v1/admin/cards              | [Admin] Alta |
| GET  | /v1/admin/cards              | [Admin] Listar |
| POST | /v1/admin/cards/:id/block    | [Admin] Bloquear |
| POST | /v1/admin/cards/:id/unblock  | [Admin] Desbloquear |

### Virtual cards (`/v1/virtual-cards`)
| POST | /provision      | Crear tarjeta virtual para device |
| POST | /:id/token      | Emitir token (rotación) |
| DELETE | /:id          | Revocar |

### Balances
| GET | /v1/balances/cards/:cardId | Saldo + version |

### Recharges
| POST | /v1/recharges           | Iniciar recarga (devuelve clientSecret) |
| GET  | /v1/recharges/mine      | Mis recargas |
| POST | /v1/admin/recharges/manual | [Admin] Manual |

### Payments
| POST | /v1/payments/webhook | Webhook firma HMAC (sin auth JWT) |

### Trips
| POST | /v1/trips/board | Boarding (validador NFC/virtual) |
| GET  | /v1/trips/mine  | Mis viajes |

### Network (público)
| GET | /v1/lines           | Líneas activas |
| GET | /v1/lines/:id       | Línea + rutas + paradas |
| GET | /v1/stops           | Todas las paradas |

### Health
| GET | /v1/health        | Liveness |
| GET | /v1/health/ready  | Readiness (Postgres + Redis) |

## Códigos de error frecuentes

| Status | Cuándo |
|--------|--------|
| 400 | DTO inválido, idempotencyKey ya usada de forma inconsistente, saldo insuficiente |
| 401 | Token ausente/expirado/inválido, credenciales incorrectas, cuenta bloqueada |
| 403 | Sin rol o permiso requerido |
| 404 | Recurso inexistente |
| 409 | Email duplicado, conflict optimistic locking (reintenta) |
| 422 | Validación de negocio fallida |
| 429 | Rate limit |
| 500 | Error inesperado (siempre registrado en logs con requestId) |

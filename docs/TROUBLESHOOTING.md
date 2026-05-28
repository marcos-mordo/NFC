# Troubleshooting

## Backend no arranca

### "Configuración inválida: VIRTUAL_CARD_ENCRYPTION_KEY debe ser 32 bytes en base64"

Generar la clave correcta:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
Pegarla en `backend/.env`. Tiene que medir 44 caracteres (32 bytes en base64).

### "JWT_ACCESS_SECRET debe tener al menos 32 caracteres"

Usa cualquier string aleatoria de 32+ chars. Para producción, generar:
```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### "Can't reach database server at localhost:5432"

Postgres no está corriendo. Verificar:
```powershell
docker ps  # debería listar nfc-postgres healthy
pnpm docker:up
```

### Error Prisma: "type Citext does not exist"

Falta la extensión `citext` en Postgres. El `docker-compose.yml` ya la instala en `postgres-init/`. Si lanzas Postgres en otro entorno:
```sql
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pg_trgm;
```

### Webhook Stripe: "Firma de webhook inválida"

- Verifica que `STRIPE_WEBHOOK_SECRET` en `.env` coincide con el del dashboard de Stripe.
- Si usas `stripe listen --forward-to localhost:3000/api/v1/payments/webhook`, el secret te lo da el CLI.
- El bodyParser debe haber capturado `req.rawBody` — eso ya está configurado en `main.ts`.

## Admin no levanta o no conecta

### "Failed to fetch" en login

- ¿Está el backend corriendo? Curl: `curl http://localhost:3000/api/v1/health`
- ¿CORS? Confirma que `CORS_ORIGINS` en backend incluye `http://localhost:5173`.

### Sesión perdida tras refrescar

El token está en `localStorage`. Si lo borraste manualmente o cambiaste de navegador, debes volver a hacer login.

## Base de datos

### "Conflicto de saldo (versión desactualizada)"

Es comportamiento esperado del optimistic locking. Significa que otra operación tocó el `Balance` entre tu lectura y tu escritura. El cliente debe reintentar (el `Idempotency-Key` garantiza que no se aplica dos veces el mismo movimiento).

### Resetear datos de desarrollo

```bash
cd backend
pnpm prisma:reset   # destructivo: borra y vuelve a migrar + seed
```

## Docker

### "port is already allocated" (5432 / 6379)

Tienes otro Postgres/Redis local. O bien lo paras (`brew services stop postgresql`), o cambia los puertos en `infra/docker/docker-compose.yml`.

### pgAdmin pide registro

Usa `admin@local` / `admin`. Para conectar al Postgres del compose: host `postgres` (nombre del servicio), puerto `5432`, user/db `nfc`.

## Tarjetas NFC

### "UID NFC inválido o no reconocido"

El `MockNfcOperatorAdapter` exige UID hex entre 8 y 40 caracteres. Si la app está mandando con separadores (`04:A1:B2:...`), normaliza antes de enviar.

### "Validación de virtualToken pendiente — implementar VirtualCardsService"

Estaba en estado preliminar. Ya está implementado completo en `VirtualCardsService.resolveToken`. Si ves este error, asegúrate de tener el módulo `VirtualCardsModule` registrado en `app.module.ts` y de pasar el `virtualToken` (no el `uid`) en `/trips/board`.

## Logs

### Buscar todos los eventos de un request

Cada request tiene un `x-request-id` en la respuesta y en cada log. Buscar:
```bash
docker logs nfc-backend 2>&1 | grep "requestId\":\"<uuid>"
```

### Buscar logs de un usuario

```sql
SELECT * FROM audit_logs WHERE actor_id = '<uuid>' ORDER BY created_at DESC LIMIT 100;
```

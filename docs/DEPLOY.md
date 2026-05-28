# Despliegue

## Local (desarrollo)

```powershell
# Una vez:
pnpm install
cp backend/.env.example backend/.env
cp admin/.env.example admin/.env
# Generar la clave AES:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
# Pegar resultado en VIRTUAL_CARD_ENCRYPTION_KEY del .env

# Levantar infra
pnpm docker:up

# Aplicar esquema + datos de prueba
pnpm db:migrate
pnpm db:seed

# Levantar dos terminales:
pnpm backend:dev
pnpm admin:dev
```

Servicios:
- API: http://localhost:3000/api/v1
- Swagger: http://localhost:3000/docs
- Admin: http://localhost:5173
- pgAdmin: http://localhost:5050 (admin@local / admin)

Credenciales seed:
- Admin: `admin@elpuerto.local` / `Admin1234!`
- Usuario: `usuario@test.local` / `Usuario1234!`

## Staging / Pre-producción

### Arquitectura objetivo en AWS

```
                       ┌─────────────────────────┐
       Internet ───────│  CloudFront + WAF       │
                       └──────────┬──────────────┘
                                  │
                       ┌──────────▼──────────────┐
                       │       ALB (TLS)         │
                       │  /api/* → backend       │
                       │  /admin/* → S3 + CF     │
                       └─────┬───────────────────┘
                             │
                ┌────────────▼────────────┐
                │   ECS Fargate (backend) │
                │   2+ tareas, autoscale  │
                └─────┬─────────────┬─────┘
                      │             │
              ┌───────▼────┐  ┌─────▼─────┐
              │ RDS Postgres │  │ ElastiCache│
              │ Multi-AZ     │  │ Redis      │
              └──────────────┘  └────────────┘

Secrets:    AWS Secrets Manager
Logs:       CloudWatch + (futuro) Grafana Cloud
Métricas:   CloudWatch + Sentry para errores
```

### Pasos resumidos

1. **Imagen Docker:**
   ```bash
   docker build -t nfc-backend:v1 ./backend
   docker tag nfc-backend:v1 <aws-account>.dkr.ecr.eu-west-1.amazonaws.com/nfc-backend:v1
   aws ecr get-login-password | docker login --username AWS --password-stdin <ecr-url>
   docker push <ecr-url>/nfc-backend:v1
   ```

2. **RDS Postgres 16:**
   - Multi-AZ recomendado para producción
   - Backups automáticos 7 días
   - Habilitar extensiones: `uuid-ossp`, `citext`, `pg_trgm` (`CREATE EXTENSION` tras provisión)

3. **ElastiCache Redis 7:**
   - Cluster mode disabled (suficiente para fase 1)
   - Habilitar TLS en producción

4. **Secrets Manager:**
   - `nfc/backend/env` con: `DATABASE_URL`, `REDIS_HOST/PASSWORD`, `JWT_*`, `STRIPE_*`, `VIRTUAL_CARD_ENCRYPTION_KEY`
   - ECS task definition los inyecta como env vars

5. **ECS Fargate:**
   - Task definition con healthCheck a `/api/v1/health/ready`
   - Service con autoscaling por CPU (target 50%)
   - ALB target group, listener TLS con cert de ACM

6. **Admin estático:**
   - `pnpm admin:build` genera `dist/`
   - Sync a S3 bucket privado tras CloudFront con OAC
   - Variable `VITE_API_URL=https://api.tudominio.com/api/v1`

7. **Migraciones:**
   - Job ECS de un solo run que ejecuta `prisma migrate deploy` antes del despliegue
   - O hook en el container con `entrypoint.sh` que migra antes de arrancar

8. **Observabilidad:**
   - Logs estructurados pino → CloudWatch → opcional Datadog/Grafana
   - Errores 5xx → Sentry (añadir `@sentry/nestjs` en fase 1.1)
   - Trazas APM con OpenTelemetry (fase 4)

## Producción

Mismo stack que staging + endurecimiento:

- **WAF:** reglas OWASP Top 10 + rate limiting por IP
- **Tarjetas físicas:** integrar `DesfireOperatorAdapter` con claves en KMS
- **Pasarela:** sustituir `StripeAdapter` por `ConcesionarioAdapter` cuando convenio
- **Pen test** independiente OWASP ASVS L2 antes de exposición pública
- **Backups verificados** y plan de recuperación documentado (RTO/RPO acordados con el Ayuntamiento)
- **GDPR DPIA** completa archivada
- **Acuerdos SLA** con proveedores cloud y registro en AEPD

## Kubernetes (alternativa a Fargate, fase 4)

Manifests previstos en `infra/k8s/`:

- `backend-deployment.yaml` (HPA por CPU/RPS)
- `backend-service.yaml`
- `ingress.yaml` (nginx-ingress + cert-manager)
- `secret-external.yaml` (externalsecrets-operator → AWS SM)
- `migration-job.yaml` (init container)
- `redis.yaml` y `postgres-cluster.yaml` (en prod preferimos RDS + ElastiCache; K8s solo para staging)

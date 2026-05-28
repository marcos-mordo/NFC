# Operations — Runbook

Manual operativo para el equipo de guardia (on-call). Léelo entero al menos una vez.

## Stack en producción

- **Compute**: AWS ECS Fargate, 3 tasks 0.5vCPU/1GB, autoscaling 3→10 por CPU.
- **DB**: RDS Postgres 16 Multi-AZ, `db.t4g.medium`, backups 7d.
- **Cache**: ElastiCache Redis 7, `cache.t4g.small`, transit + at-rest encryption.
- **Network**: VPC privada, NAT Gateway, ALB público en eu-west-1.
- **CDN**: CloudFront + S3 para admin estático, ACM en us-east-1.
- **DNS**: Route53 con `api.nfc-elpuerto.com`, `admin.nfc-elpuerto.com`, `app.nfc-elpuerto.com`.
- **Secrets**: AWS Secrets Manager `nfc/prod/backend/env` + KMS dedicada.
- **Logs**: CloudWatch `/ecs/nfc-prod` (retención 30d) + Sentry para errores.
- **APM**: OpenTelemetry → tu collector (Grafana Cloud / Honeycomb / self-hosted).

## Deploy

### Backend

Trigger automático al push a `main` con cambios en `backend/**`. Manual:
```bash
gh workflow run deploy-backend.yml -f environment=prod
```

Lo que hace el workflow:
1. Build imagen Docker + push a ECR (`nfc-backend:<sha8>`).
2. Registra nueva task definition con la imagen.
3. Lanza un ECS task one-shot con `pnpm prisma migrate deploy` (BLOQUEANTE — si falla, no avanza).
4. `aws ecs update-service --force-new-deployment` → rolling deploy.
5. `aws ecs wait services-stable` → espera healthy.
6. `curl /health/ready` smoke test.

Si falla en cualquier paso → deployment circuit breaker en ECS hace **rollback automático** a la task definition anterior.

### Admin

Mismo trigger desde push a `main` con cambios en `admin/**`. Manual:
```bash
gh workflow run deploy-admin.yml -f environment=prod
```

1. `pnpm build` con `VITE_API_URL` apuntando a prod.
2. `aws s3 sync` con cache headers correctos (`assets/*` immutable, `index.html` no-cache).
3. CloudFront invalidation `/*` (1-2 min hasta propagar).

### Rollback manual

Backend:
```bash
# Listar revisiones recientes
aws ecs list-task-definitions --family-prefix nfc-prod-backend --sort DESC

# Volver a la N-1
aws ecs update-service \
  --cluster nfc-prod-cluster \
  --service nfc-prod-backend-svc \
  --task-definition nfc-prod-backend:<REVISION>
```

Admin: redeploy desde el commit anterior (`git revert` + push).

## Monitoring y alertas

### Dashboards

- **CloudWatch Container Insights** (built-in con ECS): CPU/mem por tarea, network IO.
- **CloudWatch Logs Insights** queries útiles documentadas en [`docs/OBSERVABILITY.md`](OBSERVABILITY.md).
- **Sentry** Issues panel → errores no controlados, p95 transactions.
- **Grafana** (cuando esté): trazas OTel, paneles de negocio (viajes/min, recaudación/h).

### Alertas mínimas (en CloudWatch + Sentry)

| Alerta | Umbral | Severidad |
|---|---|---|
| ECS service tasks unhealthy | < desired_count durante 3 min | P1 |
| ALB 5xx > 1% | sobre ventana de 5 min | P1 |
| RDS CPU > 80% | sostenido 10 min | P2 |
| RDS storage > 80% | | P2 |
| Redis CPU > 70% | | P2 |
| Sentry new issue with > 100 events | última hora | P2 |
| Latencia p95 `/validators/board` > 1.5s | 5 min | P1 (operativo crítico) |

## Incidentes — runbook básico

### Síntoma: usuarios reportan que no pueden pagar / la app no carga saldo

1. ¿Health check OK? `curl https://api.nfc-elpuerto.com/api/v1/health/ready`
2. ¿ECS tasks running? `aws ecs describe-services --cluster nfc-prod-cluster --services nfc-prod-backend-svc`
3. ¿Sentry último issue? Si hay spike, identificar stack trace.
4. ¿RDS conexiones saturadas? CloudWatch metric `DatabaseConnections` vs `max_connections`.
5. ¿Redis OK? `redis-cli -h <endpoint> --tls -a <auth> ping`

### Síntoma: validador no procesa boarding

1. ¿Validador online? `aws ecs execute-command` o ir al admin → Validadores → `lastSeenAt`.
2. ¿Tasa de errores `/validators/board`? CloudWatch Logs Insights:
   ```
   fields @timestamp, statusCode, message
   | filter @logStream like /backend/
   | filter url like "validators/board"
   | filter statusCode != 200
   | stats count() by statusCode
   ```
3. ¿Cola offline llena en el terminal? El conductor puede ver el contador en pantalla — si > 500 entries, sustituir terminal y forzar reset.

### Síntoma: Stripe webhook no llega → recargas en estado PROCESSING para siempre

1. Stripe Dashboard → Developers → Webhooks → ver intentos fallidos.
2. ¿Secret rotado? Verificar `STRIPE_WEBHOOK_SECRET` en Secrets Manager coincide con Stripe Dashboard.
3. Resend manual del webhook desde Stripe Dashboard si fue un fallo transitorio.

### Síntoma: pico de carga repentino → degradación

1. Confirmar que el autoscaling está scaling out: `aws application-autoscaling describe-scaling-activities`.
2. Si llega a `max_capacity` (10 tasks) y sigue saturado, escalar manualmente:
   ```bash
   aws ecs update-service --cluster nfc-prod-cluster \
     --service nfc-prod-backend-svc --desired-count 15
   ```
3. Investigar causa real (ataque, bug, evento). El autoscaling vuelve al `desired_count` cuando baja la presión.

## Mantenimiento programado

### RDS minor version upgrade

Configurado con `auto_minor_version_upgrade = true` por defecto en RDS. Ventana
domingo 04:30-05:30 UTC (= 06:30 hora peninsular, mínimo tráfico).

### Rotación de secrets

```bash
# Manual:
aws secretsmanager rotate-secret --secret-id nfc/prod/backend/env

# El siguiente deploy de ECS recogerá los nuevos valores.
# Para forzar de inmediato:
aws ecs update-service --cluster nfc-prod-cluster \
  --service nfc-prod-backend-svc --force-new-deployment
```

### Backups RDS

Automáticos diarios, 7 días retenidos. Snapshots manuales antes de cambios grandes:
```bash
aws rds create-db-snapshot \
  --db-snapshot-identifier nfc-prod-pre-major-release-$(date +%Y%m%d) \
  --db-instance-identifier nfc-prod-db
```

## On-call rotation

- Guardia primaria: equipo dev backend (24/7 cuando hay piloto activo).
- Guardia secundaria: equipo operativo del Ayuntamiento (horario laboral).
- Tiempo de respuesta SLA:
  - P1 (sistema caído / pagos rotos): 15 min
  - P2 (degradación, errores parciales): 1 hora
  - P3 (bug menor, sin impacto): siguiente día laboral

## Ejecución de comandos en producción (ECS Exec)

`enable_execute_command` está activo. Para entrar a un task corriendo:
```bash
TASK_ID=$(aws ecs list-tasks --cluster nfc-prod-cluster --service-name nfc-prod-backend-svc \
          --query 'taskArns[0]' --output text)

aws ecs execute-command --cluster nfc-prod-cluster \
  --task "$TASK_ID" --container backend --interactive --command "/bin/sh"
```

⚠ Audit log queda en CloudTrail. Documentar el motivo en JIRA antes.

## DR — Disaster Recovery

- **RPO** (Recovery Point Objective): 24h (backup diario RDS).
- **RTO** (Recovery Time Objective): 4h.
- En caso de pérdida total de la región: redeploy con Terraform en `eu-west-2` (cambiar región en env) + restaurar snapshot RDS más reciente desde S3 export.
- Documentar drill anual del proceso completo.

# Infraestructura AWS — Terraform

IaC para desplegar la plataforma NFC Transporte en AWS.

## Stack desplegado

```
                 Route53 (api.nfc-elpuerto.com)
                          │
                  ACM cert eu-west-1
                          │
                  ┌───────▼───────┐
                  │      ALB      │  HTTPS 443
                  │  (público)    │
                  └───┬───────┬───┘
                      │       │ /ws (sticky sessions)
                  /api/v1/*   │
                      ▼       ▼
              ┌─────────────────────┐
              │  ECS Fargate        │  2+ tasks, autoscaling
              │  Service "backend"  │
              │  Container 512MB·256│  health: /api/v1/health/ready
              └────┬──────────┬─────┘
                   │          │
       ┌───────────▼──┐  ┌────▼─────────┐
       │ RDS Postgres │  │  ElastiCache  │
       │ 16 Multi-AZ  │  │  Redis 7      │
       │ db.t4g.small │  │ cache.t4g.micro│
       └──────────────┘  └───────────────┘

       Secrets Manager: nfc/prod/backend/env
       CloudWatch Logs: /ecs/nfc-backend
       VPC: 10.0.0.0/16, 2 AZs, públicas+privadas+aisladas
```

Y para el admin:

```
   Route53 (admin.nfc-elpuerto.com)
            │
   ACM cert us-east-1 (CloudFront requiere global)
            │
   ┌────────▼────────┐
   │   CloudFront    │ + OAC
   └────────┬────────┘
            │
   ┌────────▼────────┐
   │  S3 (privado)   │  admin SPA build
   └─────────────────┘
```

## Estructura

```
infra/terraform/
├── README.md                        ← este archivo
├── modules/
│   ├── network/                     ← VPC + subnets + IGW + NAT
│   ├── database/                    ← RDS Postgres Multi-AZ
│   ├── cache/                       ← ElastiCache Redis
│   ├── backend/                     ← ECS Fargate + ALB + SG + IAM + logs
│   ├── secrets/                     ← Secrets Manager + KMS
│   └── admin_cdn/                   ← S3 + CloudFront + OAC + ACM us-east-1
└── envs/
    ├── staging/                     ← composición staging
    └── prod/                        ← composición producción
```

## Cómo aplicar

### Pre-requisitos

- AWS account con role admin para Terraform (`AdministratorAccess` durante el bootstrap; reducir a least-privilege después).
- Dominio en Route53 (`nfc-elpuerto.com`) con NS configurados.
- S3 bucket + DynamoDB lock table para state remoto (crear UNA VEZ a mano o con un Terraform de bootstrap separado).

### Aplicar staging

```bash
cd infra/terraform/envs/staging
terraform init \
  -backend-config="bucket=nfc-tf-state" \
  -backend-config="key=staging/terraform.tfstate" \
  -backend-config="region=eu-west-1" \
  -backend-config="dynamodb_table=nfc-tf-locks"

terraform plan -out=tfplan
terraform apply tfplan
```

### Outputs útiles

Tras `apply`, Terraform expone:
- `backend_url` → DNS público del ALB
- `admin_url` → CloudFront domain
- `db_endpoint` → host RDS (privado, no accesible desde Internet)
- `secrets_arn` → ARN del Secrets Manager para inyectar al task

## Coste estimado (staging, eu-west-1)

| Recurso | Tipo | Mes |
|---|---|---|
| RDS Postgres | db.t4g.small Single-AZ | ~30 € |
| ElastiCache Redis | cache.t4g.micro | ~12 € |
| ECS Fargate | 2 tasks × 0.5vCPU/1GB · 24/7 | ~30 € |
| ALB | 1 unidad | ~22 € |
| NAT Gateway | 1 (compartido AZ) | ~33 € |
| CloudFront | low traffic | ~5 € |
| Data transfer | ~10 GB | ~5 € |
| **Total** | | **~140 €/mes** |

Producción (Multi-AZ + 3 tasks + RDS db.t4g.medium): ~280 €/mes.

## Política de tagging

Todos los recursos llevan:
- `Project = nfc-transporte`
- `Environment = staging|prod`
- `ManagedBy = terraform`
- `Owner = ayuntamiento-elpuerto`

Definidos en `default_tags` del provider AWS.

## Rotación de secretos

`backend/env` se rota con:
```bash
aws secretsmanager rotate-secret --secret-id nfc/prod/backend/env
```

El task definition usa `valueFrom` apuntando al secret; al rotar, el siguiente
deploy recoge los nuevos valores. Sin downtime gracias al rolling deploy de ECS.

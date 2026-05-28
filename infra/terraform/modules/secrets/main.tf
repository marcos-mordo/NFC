# =====================================================================
#  Módulo: secrets — Secrets Manager con todo el env del backend
# =====================================================================

variable "name" { type = string }
variable "db_url" {
  type      = string
  sensitive = true
}
variable "redis_url" {
  type      = string
  sensitive = true
}
variable "extra" {
  type      = map(string)
  default   = {}
  sensitive = true
}

# ---- KMS Key dedicada (sin compartir con otras apps) ----
resource "aws_kms_key" "secrets" {
  description             = "${var.name} secrets encryption"
  deletion_window_in_days = 30
  enable_key_rotation     = true
}

resource "aws_kms_alias" "secrets" {
  name          = "alias/${var.name}-secrets"
  target_key_id = aws_kms_key.secrets.key_id
}

# ---- Secrets ----
resource "random_password" "jwt_access" {
  length  = 64
  special = false
}
resource "random_password" "jwt_refresh" {
  length  = 64
  special = false
}
resource "random_password" "virtual_card_key" {
  length      = 32
  special     = false
  numeric     = true
  upper       = true
  lower       = true
}

locals {
  payload = merge(
    {
      DATABASE_URL                = var.db_url
      REDIS_URL                   = var.redis_url
      JWT_ACCESS_SECRET           = random_password.jwt_access.result
      JWT_REFRESH_SECRET          = random_password.jwt_refresh.result
      # 32 bytes base64 — generamos hex y lo passamos base64-friendly
      VIRTUAL_CARD_ENCRYPTION_KEY = base64encode(random_password.virtual_card_key.result)
    },
    var.extra,
  )
}

resource "aws_secretsmanager_secret" "backend" {
  name        = "${var.name}/backend/env"
  description = "Variables de entorno del backend NFC Transporte"
  kms_key_id  = aws_kms_key.secrets.id

  recovery_window_in_days = 30
}

resource "aws_secretsmanager_secret_version" "backend" {
  secret_id     = aws_secretsmanager_secret.backend.id
  secret_string = jsonencode(local.payload)
}

# ---- Outputs ----
output "backend_secret_arn" { value = aws_secretsmanager_secret.backend.arn }
output "kms_key_arn" { value = aws_kms_key.secrets.arn }

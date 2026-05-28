# =====================================================================
#  Módulo: cache (ElastiCache Redis 7)
# =====================================================================

variable "name" { type = string }
variable "vpc_id" { type = string }
variable "subnet_ids" { type = list(string) }
variable "allowed_security_group_ids" { type = list(string) }
variable "node_type" {
  type    = string
  default = "cache.t4g.micro"
}

# ---- Security Group ----
resource "aws_security_group" "cache" {
  name        = "${var.name}-cache-sg"
  description = "Acceso a Redis desde ECS"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = var.allowed_security_group_ids
    description     = "Redis desde ECS tasks"
  }

  tags = { Name = "${var.name}-cache-sg" }
}

# ---- Subnet Group ----
resource "aws_elasticache_subnet_group" "this" {
  name       = "${var.name}-cache-sng"
  subnet_ids = var.subnet_ids
}

# ---- AUTH token (Secrets Manager-friendly password) ----
resource "random_password" "redis_auth" {
  length  = 64
  special = false # AUTH token solo acepta alfanumérico
}

# ---- Replication group (single-node por coste; multi-node en prod si crece) ----
resource "aws_elasticache_replication_group" "this" {
  replication_group_id       = "${var.name}-redis"
  description                = "NFC Transporte Redis cache+queue"
  engine                     = "redis"
  engine_version             = "7.1"
  node_type                  = var.node_type
  port                       = 6379
  subnet_group_name          = aws_elasticache_subnet_group.this.name
  security_group_ids         = [aws_security_group.cache.id]
  num_cache_clusters         = 1
  automatic_failover_enabled = false
  multi_az_enabled           = false
  transit_encryption_enabled = true
  at_rest_encryption_enabled = true
  auth_token                 = random_password.redis_auth.result
  snapshot_retention_limit   = 3
  snapshot_window            = "03:00-04:00"
  maintenance_window         = "sun:04:30-sun:05:30"
  apply_immediately          = false

  tags = { Name = "${var.name}-redis" }
}

# ---- Outputs ----
output "redis_endpoint" { value = aws_elasticache_replication_group.this.primary_endpoint_address }
output "redis_port" { value = 6379 }
output "redis_auth_token" {
  value     = random_password.redis_auth.result
  sensitive = true
}
output "redis_security_group_id" { value = aws_security_group.cache.id }

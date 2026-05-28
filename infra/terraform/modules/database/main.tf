# =====================================================================
#  Módulo: database (RDS Postgres 16)
# =====================================================================

variable "name" { type = string }
variable "vpc_id" { type = string }
variable "subnet_ids" { type = list(string) }
variable "allowed_security_group_ids" { type = list(string) }
variable "instance_class" {
  type    = string
  default = "db.t4g.small"
}
variable "allocated_storage" {
  type    = number
  default = 20
}
variable "multi_az" {
  type    = bool
  default = false
}
variable "db_name" {
  type    = string
  default = "nfc_transporte"
}
variable "username" {
  type    = string
  default = "nfc"
}

# ---- Password generada y guardada en Secrets Manager ----
resource "random_password" "db" {
  length           = 32
  special          = true
  override_special = "!#$%&*+-="
}

# ---- Security Group ----
resource "aws_security_group" "db" {
  name        = "${var.name}-db-sg"
  description = "Acceso a Postgres desde ECS"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = var.allowed_security_group_ids
    description     = "Postgres desde ECS tasks"
  }

  # Sin egress — RDS no necesita salir
  tags = { Name = "${var.name}-db-sg" }
}

# ---- Subnet Group (aisladas) ----
resource "aws_db_subnet_group" "this" {
  name       = "${var.name}-db-sng"
  subnet_ids = var.subnet_ids
  tags       = { Name = "${var.name}-db-sng" }
}

# ---- Parameter group: pg_trgm, citext requeridos por Prisma ----
resource "aws_db_parameter_group" "this" {
  name   = "${var.name}-pg16"
  family = "postgres16"

  parameter {
    name  = "shared_preload_libraries"
    value = "pg_stat_statements"
    apply_method = "pending-reboot"
  }
  parameter {
    name  = "log_min_duration_statement"
    value = "1000" # log queries > 1s
  }
}

# ---- Instance ----
resource "aws_db_instance" "this" {
  identifier              = "${var.name}-db"
  engine                  = "postgres"
  engine_version          = "16.4"
  instance_class          = var.instance_class
  allocated_storage       = var.allocated_storage
  max_allocated_storage   = var.allocated_storage * 5
  storage_type            = "gp3"
  storage_encrypted       = true
  db_name                 = var.db_name
  username                = var.username
  password                = random_password.db.result
  multi_az                = var.multi_az
  publicly_accessible     = false
  db_subnet_group_name    = aws_db_subnet_group.this.name
  vpc_security_group_ids  = [aws_security_group.db.id]
  parameter_group_name    = aws_db_parameter_group.this.name
  backup_retention_period = 7
  backup_window           = "03:00-04:00"
  maintenance_window      = "sun:04:30-sun:05:30"
  skip_final_snapshot     = false
  final_snapshot_identifier = "${var.name}-db-final-${formatdate("YYYYMMDDhhmm", timestamp())}"
  deletion_protection     = true

  enabled_cloudwatch_logs_exports = ["postgresql"]
  performance_insights_enabled    = true

  tags = { Name = "${var.name}-db" }
}

# ---- Outputs ----
output "db_endpoint" { value = aws_db_instance.this.endpoint }
output "db_address" { value = aws_db_instance.this.address }
output "db_port" { value = aws_db_instance.this.port }
output "db_name" { value = aws_db_instance.this.db_name }
output "db_username" { value = aws_db_instance.this.username }
output "db_password" {
  value     = random_password.db.result
  sensitive = true
}
output "db_security_group_id" { value = aws_security_group.db.id }

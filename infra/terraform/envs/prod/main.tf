# =====================================================================
#  Entorno: prod — composición de módulos
#
#  Diferencias con staging:
#   - RDS Multi-AZ + instance class más grande
#   - 3 tasks ECS por defecto (autoscaling hasta 10)
#   - Sin Swagger
#   - Subdominios productivos: api.*, admin.*
# =====================================================================

terraform {
  required_version = ">= 1.9.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.56"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
  backend "s3" {
    # bucket = "nfc-tf-state"
    # key    = "prod/terraform.tfstate"
    # region = "eu-west-1"
    # dynamodb_table = "nfc-tf-locks"
  }
}

provider "aws" {
  region = "eu-west-1"

  default_tags {
    tags = {
      Project     = "nfc-transporte"
      Environment = "prod"
      ManagedBy   = "terraform"
      Owner       = "ayuntamiento-elpuerto"
    }
  }
}

provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
  default_tags {
    tags = {
      Project     = "nfc-transporte"
      Environment = "prod"
      ManagedBy   = "terraform"
    }
  }
}

variable "container_image" { type = string }
variable "route53_zone_id" { type = string }
variable "acm_backend_certificate_arn" { type = string }

module "network" {
  source = "../../modules/network"
  name   = "nfc-prod"
  cidr   = "10.30.0.0/16"
  azs    = ["eu-west-1a", "eu-west-1b", "eu-west-1c"]
}

module "backend" {
  source              = "../../modules/backend"
  name                = "nfc-prod"
  vpc_id              = module.network.vpc_id
  public_subnet_ids   = module.network.public_subnet_ids
  private_subnet_ids  = module.network.private_subnet_ids
  container_image     = var.container_image
  desired_count       = 3
  cpu                 = 512
  memory              = 1024
  backend_secret_arn  = module.secrets.backend_secret_arn
  kms_key_arn         = module.secrets.kms_key_arn
  acm_certificate_arn = var.acm_backend_certificate_arn

  extra_env = {
    CORS_ORIGINS    = "https://admin.nfc-elpuerto.com,https://app.nfc-elpuerto.com"
    APP_PUBLIC_URL  = "https://app.nfc-elpuerto.com"
    SWAGGER_ENABLED = "false"
    SENTRY_TRACES_SAMPLE_RATE   = "0.05"
    SENTRY_PROFILES_SAMPLE_RATE = "0.05"
  }
}

module "database" {
  source                     = "../../modules/database"
  name                       = "nfc-prod"
  vpc_id                     = module.network.vpc_id
  subnet_ids                 = module.network.isolated_subnet_ids
  allowed_security_group_ids = [module.backend.ecs_security_group_id]
  instance_class             = "db.t4g.medium"
  allocated_storage          = 50
  multi_az                   = true
}

module "cache" {
  source                     = "../../modules/cache"
  name                       = "nfc-prod"
  vpc_id                     = module.network.vpc_id
  subnet_ids                 = module.network.isolated_subnet_ids
  allowed_security_group_ids = [module.backend.ecs_security_group_id]
  node_type                  = "cache.t4g.small"
}

module "secrets" {
  source = "../../modules/secrets"
  name   = "nfc/prod"
  db_url = "postgresql://${module.database.db_username}:${module.database.db_password}@${module.database.db_endpoint}/${module.database.db_name}?schema=public&sslmode=require"
  redis_url = "rediss://default:${module.cache.redis_auth_token}@${module.cache.redis_endpoint}:6379"
  extra = {
    SENTRY_DSN = ""
  }
}

module "admin_cdn" {
  source = "../../modules/admin_cdn"
  providers = {
    aws.us_east_1 = aws.us_east_1
  }
  name             = "nfc-prod"
  domain_name      = "admin.nfc-elpuerto.com"
  route53_zone_id  = var.route53_zone_id
}

resource "aws_route53_record" "api" {
  zone_id = var.route53_zone_id
  name    = "api.nfc-elpuerto.com"
  type    = "A"
  alias {
    name                   = module.backend.alb_dns_name
    zone_id                = module.backend.alb_zone_id
    evaluate_target_health = true
  }
}

output "backend_url" { value = "https://api.nfc-elpuerto.com" }
output "admin_url" { value = "https://admin.nfc-elpuerto.com" }
output "admin_bucket" { value = module.admin_cdn.bucket_name }
output "admin_distribution_id" { value = module.admin_cdn.distribution_id }
output "ecs_cluster" { value = module.backend.ecs_cluster_name }
output "ecs_service" { value = module.backend.ecs_service_name }
output "secrets_arn" { value = module.secrets.backend_secret_arn }

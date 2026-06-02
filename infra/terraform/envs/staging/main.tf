# =====================================================================
#  Entorno: staging — composición de módulos
# =====================================================================

terraform {
  required_version = ">= 1.9.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.47"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
  backend "s3" {
    # Override desde CLI -backend-config
    # bucket = "nfc-tf-state"
    # key    = "staging/terraform.tfstate"
    # region = "eu-west-1"
    # dynamodb_table = "nfc-tf-locks"
  }
}

provider "aws" {
  region = "eu-west-1"

  default_tags {
    tags = {
      Project     = "nfc-transporte"
      Environment = "staging"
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
      Environment = "staging"
      ManagedBy   = "terraform"
    }
  }
}

variable "container_image" {
  description = "Imagen ECR del backend (ej account.dkr.ecr.eu-west-1.amazonaws.com/nfc-backend:abc123)"
  type        = string
}

variable "route53_zone_id" {
  description = "Hosted Zone Id de nfc-elpuerto.com"
  type        = string
}

variable "acm_backend_certificate_arn" {
  description = "Cert para api-staging.nfc-elpuerto.com en eu-west-1"
  type        = string
}

# ---- Red ----
module "network" {
  source = "../../modules/network"
  name   = "nfc-staging"
  cidr   = "10.20.0.0/16"
  azs    = ["eu-west-1a", "eu-west-1b"]
}

# ---- Backend ECS + ALB primero (necesitamos su SG para abrir RDS/Redis) ----
module "backend" {
  source              = "../../modules/backend"
  name                = "nfc-staging"
  vpc_id              = module.network.vpc_id
  public_subnet_ids   = module.network.public_subnet_ids
  private_subnet_ids  = module.network.private_subnet_ids
  container_image     = var.container_image
  desired_count       = 2
  cpu                 = 256
  memory              = 512
  backend_secret_arn  = module.secrets.backend_secret_arn
  kms_key_arn         = module.secrets.kms_key_arn
  acm_certificate_arn = var.acm_backend_certificate_arn

  extra_env = {
    CORS_ORIGINS    = "https://admin-staging.nfc-elpuerto.com,https://app-staging.nfc-elpuerto.com"
    APP_PUBLIC_URL  = "https://app-staging.nfc-elpuerto.com"
    SWAGGER_ENABLED = "true"
  }
}

# ---- RDS Postgres ----
module "database" {
  source                     = "../../modules/database"
  name                       = "nfc-staging"
  vpc_id                     = module.network.vpc_id
  subnet_ids                 = module.network.isolated_subnet_ids
  allowed_security_group_ids = [module.backend.ecs_security_group_id]
  instance_class             = "db.t4g.small"
  multi_az                   = false
}

# ---- ElastiCache Redis ----
module "cache" {
  source                     = "../../modules/cache"
  name                       = "nfc-staging"
  vpc_id                     = module.network.vpc_id
  subnet_ids                 = module.network.isolated_subnet_ids
  allowed_security_group_ids = [module.backend.ecs_security_group_id]
  node_type                  = "cache.t4g.micro"
}

# ---- Secrets ----
module "secrets" {
  source = "../../modules/secrets"
  name   = "nfc/staging"

  db_url    = "postgresql://${module.database.db_username}:${module.database.db_password}@${module.database.db_endpoint}/${module.database.db_name}?schema=public&sslmode=require"
  redis_url = "rediss://default:${module.cache.redis_auth_token}@${module.cache.redis_endpoint}:6379"

  # Las claves OAuth/Stripe se inyectan a mano vía aws cli después del bootstrap.
  extra = {
    SENTRY_DSN = "" # rellena tras crear proyecto Sentry
  }
}

# ---- CloudFront + S3 admin ----
module "admin_cdn" {
  source = "../../modules/admin_cdn"
  providers = {
    aws.us_east_1 = aws.us_east_1
  }
  name             = "nfc-staging"
  domain_name      = "admin-staging.nfc-elpuerto.com"
  route53_zone_id  = var.route53_zone_id
}

# ---- Route53: api-staging → ALB ----
resource "aws_route53_record" "api" {
  zone_id = var.route53_zone_id
  name    = "api-staging.nfc-elpuerto.com"
  type    = "A"
  alias {
    name                   = module.backend.alb_dns_name
    zone_id                = module.backend.alb_zone_id
    evaluate_target_health = true
  }
}

# ---- Outputs ----
output "backend_url" { value = "https://api-staging.nfc-elpuerto.com" }
output "admin_url" { value = "https://${module.admin_cdn.domain}" }
output "admin_bucket" { value = module.admin_cdn.bucket_name }
output "admin_distribution_id" { value = module.admin_cdn.distribution_id }
output "ecs_cluster" { value = module.backend.ecs_cluster_name }
output "ecs_service" { value = module.backend.ecs_service_name }
output "task_definition_family" { value = module.backend.task_definition_family }
output "secrets_arn" { value = module.secrets.backend_secret_arn }
output "log_group" { value = module.backend.log_group_name }

# =====================================================================
#  Módulo: network
#  VPC con subnets pública (ALB), privada (ECS, NAT egress), aislada
#  (RDS, ElastiCache — sin acceso a Internet ni siquiera saliente).
# =====================================================================

variable "name" { type = string }
variable "cidr" {
  type    = string
  default = "10.0.0.0/16"
}
variable "azs" {
  type    = list(string)
  default = ["eu-west-1a", "eu-west-1b"]
}

# ---- VPC ----
resource "aws_vpc" "this" {
  cidr_block           = var.cidr
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = { Name = "${var.name}-vpc" }
}

# ---- Internet Gateway ----
resource "aws_internet_gateway" "this" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${var.name}-igw" }
}

# ---- Subnets públicas (ALB, NAT) ----
resource "aws_subnet" "public" {
  for_each                = { for i, az in var.azs : i => az }
  vpc_id                  = aws_vpc.this.id
  cidr_block              = cidrsubnet(var.cidr, 8, each.key)
  availability_zone       = each.value
  map_public_ip_on_launch = true

  tags = {
    Name = "${var.name}-public-${each.value}"
    Tier = "public"
  }
}

# ---- Subnets privadas (ECS, egress NAT) ----
resource "aws_subnet" "private" {
  for_each          = { for i, az in var.azs : i => az }
  vpc_id            = aws_vpc.this.id
  cidr_block        = cidrsubnet(var.cidr, 8, each.key + 10)
  availability_zone = each.value

  tags = {
    Name = "${var.name}-private-${each.value}"
    Tier = "private"
  }
}

# ---- Subnets aisladas (DB, cache — sin Internet) ----
resource "aws_subnet" "isolated" {
  for_each          = { for i, az in var.azs : i => az }
  vpc_id            = aws_vpc.this.id
  cidr_block        = cidrsubnet(var.cidr, 8, each.key + 20)
  availability_zone = each.value

  tags = {
    Name = "${var.name}-isolated-${each.value}"
    Tier = "isolated"
  }
}

# ---- NAT Gateway (uno, compartido entre AZs por coste) ----
resource "aws_eip" "nat" {
  domain = "vpc"
  tags   = { Name = "${var.name}-nat-eip" }
}

resource "aws_nat_gateway" "this" {
  allocation_id = aws_eip.nat.id
  subnet_id     = values(aws_subnet.public)[0].id
  tags          = { Name = "${var.name}-nat" }
  depends_on    = [aws_internet_gateway.this]
}

# ---- Route tables ----
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.this.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.this.id
  }
  tags = { Name = "${var.name}-public-rt" }
}

resource "aws_route_table" "private" {
  vpc_id = aws_vpc.this.id
  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.this.id
  }
  tags = { Name = "${var.name}-private-rt" }
}

resource "aws_route_table" "isolated" {
  vpc_id = aws_vpc.this.id
  # Sin rutas a Internet — aislada de propósito
  tags = { Name = "${var.name}-isolated-rt" }
}

resource "aws_route_table_association" "public" {
  for_each       = aws_subnet.public
  subnet_id      = each.value.id
  route_table_id = aws_route_table.public.id
}

resource "aws_route_table_association" "private" {
  for_each       = aws_subnet.private
  subnet_id      = each.value.id
  route_table_id = aws_route_table.private.id
}

resource "aws_route_table_association" "isolated" {
  for_each       = aws_subnet.isolated
  subnet_id      = each.value.id
  route_table_id = aws_route_table.isolated.id
}

# ---- Outputs ----
output "vpc_id" { value = aws_vpc.this.id }
output "public_subnet_ids" { value = [for s in aws_subnet.public : s.id] }
output "private_subnet_ids" { value = [for s in aws_subnet.private : s.id] }
output "isolated_subnet_ids" { value = [for s in aws_subnet.isolated : s.id] }
output "vpc_cidr" { value = var.cidr }

-- Extensiones requeridas por el esquema Prisma
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;  -- búsqueda parcial en nombres, descripciones

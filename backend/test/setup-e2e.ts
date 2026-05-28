/**
 * Setup global para tests e2e.
 *
 * - Carga variables de entorno desde `.env.test` si existe.
 * - Pone defaults seguros (todos pueden ejecutarse en CI sin .env).
 * - Aumenta el límite de listeners porque varios módulos los registran.
 */
import { randomBytes } from 'crypto';

process.env.NODE_ENV = process.env.NODE_ENV ?? 'test';
process.env.PORT = process.env.PORT ?? '0'; // puerto aleatorio en supertest
process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://nfc:nfc@localhost:5432/nfc_transporte_test?schema=public';
process.env.REDIS_HOST = process.env.REDIS_HOST ?? 'localhost';
process.env.JWT_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET ?? randomBytes(32).toString('hex');
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET ?? randomBytes(32).toString('hex');
process.env.VIRTUAL_CARD_ENCRYPTION_KEY =
  process.env.VIRTUAL_CARD_ENCRYPTION_KEY ?? randomBytes(32).toString('base64');
process.env.LOG_LEVEL = process.env.LOG_LEVEL ?? 'warn';
process.env.SWAGGER_ENABLED = 'false';

process.setMaxListeners(20);

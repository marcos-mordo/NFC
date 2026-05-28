import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { json } from 'express';
import { AppModule } from '@/app.module';
import { PrismaService } from '@/shared/prisma/prisma.service';

/**
 * Crea una instancia de la app para tests e2e con la misma configuración
 * que producción (validation pipe, raw body, etc.). Devuelve también una
 * referencia al PrismaService para limpieza de datos entre tests.
 */
export async function createTestApp(): Promise<{ app: INestApplication; prisma: PrismaService }> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ rawBody: true });

  app.use(
    json({
      verify: (req: { rawBody?: Buffer }, _res, buf) => {
        req.rawBody = Buffer.from(buf);
      },
    }),
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: 1 /* URI */, defaultVersion: '1' });

  await app.init();
  const prisma = app.get(PrismaService);
  return { app, prisma };
}

/** Limpia tablas afectadas por tests. NO toca tablas seed-only (permissions, fare_plans, lines/routes/stops). */
export async function cleanTestData(prisma: PrismaService): Promise<void> {
  // Orden por FKs (hijas primero)
  await prisma.auditLog.deleteMany();
  await prisma.rechargeHistory.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.trip.deleteMany();
  await prisma.bonusPurchase.deleteMany();
  await prisma.balance.deleteMany();
  await prisma.virtualCard.deleteMany();
  await prisma.card.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.oAuthIdentity.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.incident.deleteMany();
  await prisma.user.deleteMany();
}

import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { CryptoService } from '@/shared/crypto/crypto.service';
import { cleanTestData, createTestApp } from './helpers/test-app';

/**
 * Verificación de email y password reset.
 *
 * Como no podemos leer emails reales, instrumentamos los tokens directamente
 * desde BD (sabemos cómo se construyen — sha256 del plaintext). El flujo
 * que un usuario real ejecuta vía email es 1:1 con lo que probamos aquí.
 */
describe('Verification flow (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let crypto: CryptoService;

  beforeAll(async () => {
    const built = await createTestApp();
    app = built.app;
    prisma = built.prisma;
    crypto = app.get(CryptoService);
  });

  afterAll(async () => {
    await cleanTestData(prisma);
    await app.close();
  });

  beforeEach(async () => {
    await cleanTestData(prisma);
  });

  it('register crea un token de verificación de email', async () => {
    const res = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email: 'verify@test.local',
      password: 'P@ssw0rd-e2e',
      firstName: 'V',
      lastName: 'T',
      acceptTerms: true,
      acceptPrivacy: true,
    });
    expect(res.status).toBe(201);

    // Pequeña espera para el fire-and-forget del envío
    await new Promise((r) => setTimeout(r, 100));

    const user = await prisma.user.findUnique({ where: { email: 'verify@test.local' } });
    const tokens = await prisma.verificationToken.findMany({
      where: { userId: user!.id, purpose: 'EMAIL_VERIFICATION' },
    });
    expect(tokens.length).toBeGreaterThanOrEqual(1);
    expect(tokens[0].consumedAt).toBeNull();
    expect(user!.emailVerifiedAt).toBeNull();
  });

  it('confirm-email activa al usuario y consume el token (one-time)', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email: 'verify2@test.local',
      password: 'P@ssw0rd-e2e',
      firstName: 'V',
      lastName: 'T',
      acceptTerms: true,
      acceptPrivacy: true,
    });
    await new Promise((r) => setTimeout(r, 100));

    // En vez de leer el email, generamos un token nuevo conocido
    const user = await prisma.user.findUnique({ where: { email: 'verify2@test.local' } });
    const plain = 'test-token-verify-12345678901234567890';
    await prisma.verificationToken.create({
      data: {
        userId: user!.id,
        purpose: 'EMAIL_VERIFICATION',
        tokenHash: crypto.sha256(plain),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    const ok = await request(app.getHttpServer())
      .post('/api/v1/auth/email/verify')
      .send({ token: plain });
    expect(ok.status).toBe(200);

    const after = await prisma.user.findUnique({ where: { email: 'verify2@test.local' } });
    expect(after!.emailVerifiedAt).not.toBeNull();
    expect(after!.status).toBe('ACTIVE');

    // Token ya consumido — segundo intento falla
    const second = await request(app.getHttpServer())
      .post('/api/v1/auth/email/verify')
      .send({ token: plain });
    expect(second.status).toBe(401);
  });

  it('password/forgot devuelve 204 aunque el email no exista (no enumeration)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'no-existe@test.local' });
    expect(res.status).toBe(204);
  });

  it('password/reset con token válido cambia password y revoca sesiones', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email: 'reset@test.local',
      password: 'OldP@ssw0rd-1',
      firstName: 'R',
      lastName: 'T',
      acceptTerms: true,
      acceptPrivacy: true,
    });

    // Login para tener una sesión activa que luego debe revocarse
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'reset@test.local', password: 'OldP@ssw0rd-1' });
    const refreshToken = login.body.data.refreshToken;

    const user = await prisma.user.findUnique({ where: { email: 'reset@test.local' } });
    const plain = 'reset-token-known-1234567890123456';
    await prisma.verificationToken.create({
      data: {
        userId: user!.id,
        purpose: 'PASSWORD_RESET',
        tokenHash: crypto.sha256(plain),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    const reset = await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({ token: plain, newPassword: 'NewP@ssw0rd-2' });
    expect(reset.status).toBe(204);

    // Refresh token previo está revocado
    const refresh = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });
    expect(refresh.status).toBe(401);

    // El nuevo password funciona
    const reLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'reset@test.local', password: 'NewP@ssw0rd-2' });
    expect(reLogin.status).toBe(200);
  });
});

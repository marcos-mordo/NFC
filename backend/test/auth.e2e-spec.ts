import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { cleanTestData, createTestApp } from './helpers/test-app';

describe('Auth flow (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const built = await createTestApp();
    app = built.app;
    prisma = built.prisma;
  });

  afterAll(async () => {
    await cleanTestData(prisma);
    await app.close();
  });

  beforeEach(async () => {
    await cleanTestData(prisma);
  });

  const user = {
    email: 'e2e-auth@test.local',
    password: 'P@ssw0rd-e2e',
    firstName: 'E2E',
    lastName: 'Tester',
    acceptTerms: true,
    acceptPrivacy: true,
  };

  it('register → login → me → refresh → logout', async () => {
    // Register
    const reg = await request(app.getHttpServer()).post('/api/v1/auth/register').send(user);
    expect(reg.status).toBe(201);
    expect(reg.body.data.email).toBe(user.email);

    // Login
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: user.password });
    expect(login.status).toBe(200);
    const { accessToken, refreshToken } = login.body.data;
    expect(accessToken).toBeDefined();
    expect(refreshToken).toBeDefined();

    // /me con access token
    const me = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(user.email);
    expect(me.body.data.kind).toBe('user');

    // Refresh — debe devolver tokens nuevos y revocar el anterior
    const refresh = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });
    expect(refresh.status).toBe(200);
    expect(refresh.body.data.accessToken).not.toBe(accessToken);
    expect(refresh.body.data.refreshToken).not.toBe(refreshToken);

    // Reuso del refresh viejo debe fallar Y revocar la cadena entera
    const reuse = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });
    expect(reuse.status).toBe(401);

    // El nuevo refresh debería haberse revocado también (detección de reuso)
    const reuseNew = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refresh.body.data.refreshToken });
    expect(reuseNew.status).toBe(401);
  });

  it('login con password incorrecto devuelve 401 sin distinguir email inexistente', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/register').send(user);

    const wrongEmail = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'no-existe@test.local', password: 'x' });
    expect(wrongEmail.status).toBe(401);

    const wrongPassword = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: 'wrong' });
    expect(wrongPassword.status).toBe(401);

    // Mensaje genérico (no expone si el email existe)
    expect(wrongEmail.body.message).toBe(wrongPassword.body.message);
  });

  it('rate limit bloquea tras N intentos seguidos', async () => {
    const responses: number[] = [];
    for (let i = 0; i < 15; i++) {
      const r = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'rl@test.local', password: 'x' });
      responses.push(r.status);
    }
    expect(responses.some((s) => s === 429)).toBe(true);
  });

  it('register rechaza si no se aceptan los términos', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ ...user, acceptTerms: false });
    expect(res.status).toBe(400);
  });

  it('register rechaza email duplicado con 409', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/register').send(user);
    const dup = await request(app.getHttpServer()).post('/api/v1/auth/register').send(user);
    expect(dup.status).toBe(409);
  });
});

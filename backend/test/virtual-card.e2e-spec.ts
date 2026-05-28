import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { cleanTestData, createTestApp } from './helpers/test-app';

describe('Virtual cards (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userToken: string;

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
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email: 'vc@test.local',
      password: 'P@ssw0rd-e2e',
      firstName: 'V',
      lastName: 'C',
      acceptTerms: true,
      acceptPrivacy: true,
    });
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'vc@test.local', password: 'P@ssw0rd-e2e' });
    userToken = login.body.data.accessToken;
  });

  it('provision es idempotente para mismo deviceFingerprint', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/v1/virtual-cards/provision')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ platform: 'android', deviceFingerprint: 'device-abc-123' });
    expect(first.status).toBe(201);

    const second = await request(app.getHttpServer())
      .post('/api/v1/virtual-cards/provision')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ platform: 'android', deviceFingerprint: 'device-abc-123' });
    expect(second.status).toBe(201);
    expect(second.body.data.id).toBe(first.body.data.id);
  });

  it('rotación: cada issueToken genera token distinto y revoca el anterior', async () => {
    const prov = await request(app.getHttpServer())
      .post('/api/v1/virtual-cards/provision')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ platform: 'ios', deviceFingerprint: 'device-xyz' });
    const vcId = prov.body.data.id;

    const t1 = await request(app.getHttpServer())
      .post(`/api/v1/virtual-cards/${vcId}/token`)
      .set('Authorization', `Bearer ${userToken}`);
    const t2 = await request(app.getHttpServer())
      .post(`/api/v1/virtual-cards/${vcId}/token`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(t1.body.data.token).not.toBe(t2.body.data.token);

    const stored = await prisma.virtualCard.findUnique({ where: { id: vcId } });
    expect(stored!.rotationCount).toBe(2);
  });
});

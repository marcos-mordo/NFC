import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { cleanTestData, createTestApp } from './helpers/test-app';

/**
 * Verifica el flujo completo de recarga con el MockPaymentAdapter.
 * El webhook del mock acepta JSON crudo con la forma `{ externalId, status, amountCents }`.
 */
describe('Recharge flow (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userToken: string;
  let cardId: string;

  beforeAll(async () => {
    delete process.env.STRIPE_SECRET_KEY; // fuerza MockPaymentAdapter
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
      email: 'recharge@test.local',
      password: 'P@ssw0rd-e2e',
      firstName: 'R',
      lastName: 'C',
      acceptTerms: true,
      acceptPrivacy: true,
    });
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'recharge@test.local', password: 'P@ssw0rd-e2e' });
    userToken = login.body.data.accessToken;

    const user = await prisma.user.findUnique({ where: { email: 'recharge@test.local' } });
    const card = await prisma.card.create({
      data: {
        userId: user!.id,
        type: 'PHYSICAL_NFC',
        status: 'ACTIVE',
        uid: '04AABB11CC22DD',
        activatedAt: new Date(),
      },
    });
    await prisma.balance.create({ data: { cardId: card.id, amountCents: 0 } });
    cardId = card.id;
  });

  it('crea intent, simula webhook succeeded y aplica saldo correctamente', async () => {
    const create = await request(app.getHttpServer())
      .post('/api/v1/recharges')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ cardId, amountCents: 500, paymentMethod: 'CARD_STRIPE' });
    expect(create.status).toBe(201);
    const externalId = create.body.data.externalId;
    expect(externalId).toMatch(/^mock_/);

    // Webhook simulado (mock adapter no requiere firma)
    const webhook = await request(app.getHttpServer())
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .send({ externalId, status: 'succeeded', amountCents: 500 });
    expect(webhook.status).toBe(200);

    const balance = await prisma.balance.findUnique({ where: { cardId } });
    expect(balance!.amountCents).toBe(500);

    const tx = await prisma.transaction.findFirst({ where: { externalRef: externalId } });
    expect(tx!.status).toBe('COMPLETED');
    expect(tx!.balanceAfterCents).toBe(500);
  });

  it('webhook idempotente: dos llamadas no duplican el saldo', async () => {
    const create = await request(app.getHttpServer())
      .post('/api/v1/recharges')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ cardId, amountCents: 1000, paymentMethod: 'CARD_STRIPE' });
    const externalId = create.body.data.externalId;

    for (let i = 0; i < 3; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/payments/webhook')
        .send({ externalId, status: 'succeeded', amountCents: 1000 });
    }

    const balance = await prisma.balance.findUnique({ where: { cardId } });
    expect(balance!.amountCents).toBe(1000);

    const histories = await prisma.rechargeHistory.findMany({ where: { cardId } });
    expect(histories.length).toBe(1);
  });

  it('webhook con amount distinto al esperado marca FAILED y no toca saldo', async () => {
    const create = await request(app.getHttpServer())
      .post('/api/v1/recharges')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ cardId, amountCents: 1500, paymentMethod: 'CARD_STRIPE' });
    const externalId = create.body.data.externalId;

    await request(app.getHttpServer())
      .post('/api/v1/payments/webhook')
      .send({ externalId, status: 'succeeded', amountCents: 999 }); // amount manipulado

    const balance = await prisma.balance.findUnique({ where: { cardId } });
    expect(balance!.amountCents).toBe(0);

    const tx = await prisma.transaction.findFirst({ where: { externalRef: externalId } });
    expect(tx!.status).toBe('FAILED');
    expect(tx!.failureReason).toBe('amount_mismatch');
  });

  it('no permite recargar tarjeta ajena', async () => {
    // Crear otro usuario y obtener su tarjeta
    await prisma.user.create({
      data: { email: 'other@test.local', firstName: 'O', lastName: 'O', status: 'ACTIVE' },
    });
    const other = await prisma.user.findUnique({ where: { email: 'other@test.local' } });
    const otherCard = await prisma.card.create({
      data: { userId: other!.id, type: 'PHYSICAL_NFC', status: 'ACTIVE', uid: 'FFEEDDCCBBAA99' },
    });
    await prisma.balance.create({ data: { cardId: otherCard.id, amountCents: 0 } });

    const res = await request(app.getHttpServer())
      .post('/api/v1/recharges')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ cardId: otherCard.id, amountCents: 500, paymentMethod: 'CARD_STRIPE' });
    expect(res.status).toBe(403);
  });
});

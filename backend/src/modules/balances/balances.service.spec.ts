import { Test } from '@nestjs/testing';
import { ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { BalancesService } from './balances.service';

/**
 * Tests unitarios de la lógica crítica de saldo: idempotencia + optimistic lock.
 *
 * Mockeamos PrismaService porque la lógica que queremos validar es de control
 * de flujo, no de SQL. La integración real con Postgres ya está cubierta por
 * los e2e (recharge.e2e-spec.ts).
 */
describe('BalancesService', () => {
  let service: BalancesService;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(async () => {
    const mockPrisma = {
      transaction: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      balance: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      runInTransaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(mockPrisma)),
    } as unknown as jest.Mocked<PrismaService>;

    const mod = await Test.createTestingModule({
      providers: [BalancesService, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();

    service = mod.get(BalancesService);
    prisma = mockPrisma;
  });

  it('idempotencia: si la transacción ya existe por idempotencyKey, no aplica de nuevo', async () => {
    const existing = { id: 'tx-old', status: 'COMPLETED' };
    (prisma.transaction.findUnique as jest.Mock).mockResolvedValue(existing);

    const result = await service.applyMovement({
      cardId: 'card-1',
      type: 'RECHARGE',
      amountCents: 500,
      idempotencyKey: 'idem-1',
    });

    expect(result.alreadyApplied).toBe(true);
    expect(result.transaction).toBe(existing);
    expect(prisma.balance.updateMany).not.toHaveBeenCalled();
  });

  it('rechaza importes <= 0', async () => {
    await expect(
      service.applyMovement({ cardId: 'c', type: 'RECHARGE', amountCents: 0 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('aplica débito y respeta optimistic lock (count=1)', async () => {
    (prisma.transaction.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.balance.findUnique as jest.Mock).mockResolvedValue({
      id: 'b1',
      cardId: 'card-1',
      amountCents: 1000,
      version: 5,
    });
    (prisma.balance.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
    (prisma.transaction.create as jest.Mock).mockResolvedValue({ id: 'tx-new' });

    const result = await service.applyMovement({
      cardId: 'card-1',
      type: 'TRIP_FARE',
      amountCents: 130,
    });

    expect(result.newBalanceCents).toBe(870);
    expect(prisma.balance.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { cardId: 'card-1', version: 5 },
        data: expect.objectContaining({ amountCents: 870, version: 6 }),
      }),
    );
  });

  it('lanza ConflictException si el optimistic lock falla (count=0)', async () => {
    (prisma.transaction.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.balance.findUnique as jest.Mock).mockResolvedValue({
      cardId: 'card-1',
      amountCents: 1000,
      version: 5,
    });
    (prisma.balance.updateMany as jest.Mock).mockResolvedValue({ count: 0 });

    await expect(
      service.applyMovement({ cardId: 'card-1', type: 'TRIP_FARE', amountCents: 100 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rechaza débito si el saldo no cubre', async () => {
    (prisma.transaction.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.balance.findUnique as jest.Mock).mockResolvedValue({
      cardId: 'card-1',
      amountCents: 50,
      version: 1,
    });

    await expect(
      service.applyMovement({ cardId: 'card-1', type: 'TRIP_FARE', amountCents: 130 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('crédito (RECHARGE) suma al saldo', async () => {
    (prisma.transaction.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.balance.findUnique as jest.Mock).mockResolvedValue({
      cardId: 'card-1',
      amountCents: 200,
      version: 1,
    });
    (prisma.balance.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
    (prisma.transaction.create as jest.Mock).mockResolvedValue({ id: 'tx' });

    const r = await service.applyMovement({
      cardId: 'card-1',
      type: 'RECHARGE',
      amountCents: 1000,
    });
    expect(r.newBalanceCents).toBe(1200);
  });
});

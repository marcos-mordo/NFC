import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';

@Injectable()
export class CardsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string) {
    return this.prisma.card.findUnique({
      where: { id },
      include: { balance: true, user: { select: { id: true, email: true, firstName: true, lastName: true } } },
    });
  }

  findByUid(uid: string) {
    return this.prisma.card.findUnique({
      where: { uid: uid.toUpperCase() },
      include: { balance: true },
    });
  }

  listByUserId(userId: string) {
    return this.prisma.card.findMany({
      where: { userId },
      include: { balance: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Crea tarjeta + balance en una transacción atómica. */
  async create(input: Prisma.CardCreateInput) {
    return this.prisma.runInTransaction(async (tx) => {
      const card = await tx.card.create({ data: input });
      await tx.balance.create({ data: { cardId: card.id, amountCents: 0 } });
      return card;
    });
  }

  update(id: string, data: Prisma.CardUpdateInput) {
    return this.prisma.card.update({ where: { id }, data });
  }

  async paginate(opts: { page: number; pageSize: number; q?: string; status?: string; type?: string }) {
    const where: Prisma.CardWhereInput = {
      ...(opts.status ? { status: opts.status as Prisma.EnumCardStatusFilter } : {}),
      ...(opts.type ? { type: opts.type as Prisma.EnumCardTypeFilter } : {}),
      ...(opts.q
        ? {
            OR: [
              { uid: { contains: opts.q.toUpperCase() } },
              { serialNumber: { contains: opts.q, mode: 'insensitive' } },
              { alias: { contains: opts.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.card.findMany({
        where,
        include: { balance: true, user: { select: { id: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (opts.page - 1) * opts.pageSize,
        take: opts.pageSize,
      }),
      this.prisma.card.count({ where }),
    ]);
    return { items, total, page: opts.page, pageSize: opts.pageSize };
  }
}

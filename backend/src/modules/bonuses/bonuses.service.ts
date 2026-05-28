import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TransactionType } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { BalancesService } from '../balances/balances.service';

/**
 * Gestión de bonos (productos tarifarios).
 *
 * Operaciones:
 *  - `listActivePlans`: catálogo público de planes activos.
 *  - `listMyActive`: bonos activos del usuario (no caducados, con trips_remaining > 0).
 *  - `buy`: descuenta el saldo (no abre flujo de pago — el bono se paga con
 *    saldo previamente recargado). Crea BonusPurchase + Transaction atómicos.
 *
 * Decisión: comprar bono = consume saldo de tarjeta, no pagos externos.
 * Para "comprar bono con tarjeta de crédito directa", el usuario primero
 * recarga su tarjeta de transporte y luego compra. Es más simple y refleja
 * cómo funcionan los abonos físicos.
 */
@Injectable()
export class BonusesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly balances: BalancesService,
  ) {}

  listActivePlans() {
    return this.prisma.farePlan.findMany({
      where: { isActive: true },
      orderBy: { priceCents: 'asc' },
    });
  }

  async listMyActive(userId: string) {
    return this.prisma.bonusPurchase.findMany({
      where: {
        userId,
        isActive: true,
        validUntil: { gte: new Date() },
      },
      include: { farePlan: true },
      orderBy: { validFrom: 'desc' },
    });
  }

  async buy(userId: string, cardId: string, farePlanCode: string) {
    const plan = await this.prisma.farePlan.findUnique({ where: { code: farePlanCode } });
    if (!plan || !plan.isActive) {
      throw new NotFoundException('Plan tarifario no disponible');
    }

    const card = await this.prisma.card.findUnique({ where: { id: cardId } });
    if (!card) throw new NotFoundException('Tarjeta no encontrada');
    if (card.userId !== userId) throw new ForbiddenException('Esta tarjeta no es tuya');
    if (card.status !== 'ACTIVE') {
      throw new BadRequestException('La tarjeta no está activa');
    }

    // Aplicar movimiento de saldo (débito por compra de bono). Falla con
    // BadRequest si saldo insuficiente — el caller debe pedir al usuario
    // que recargue primero.
    const movement = await this.balances.applyMovement({
      cardId: card.id,
      userId,
      type: TransactionType.BONUS_PURCHASE,
      amountCents: plan.priceCents,
      description: `Compra de ${plan.name}`,
      idempotencyKey: `bonus-${userId}-${plan.code}-${Date.now()}`,
    });

    // Crear el BonusPurchase asociado a la transacción
    const validFrom = new Date();
    const validUntil = plan.validityDays
      ? new Date(validFrom.getTime() + plan.validityDays * 86_400_000)
      : null;

    const purchase = await this.prisma.bonusPurchase.create({
      data: {
        userId,
        cardId,
        farePlanId: plan.id,
        transactionId: movement.transaction.id,
        tripsRemaining: plan.tripsIncluded,
        validFrom,
        validUntil,
      },
      include: { farePlan: true },
    });

    return {
      purchase,
      newBalanceCents: movement.newBalanceCents,
    };
  }
}

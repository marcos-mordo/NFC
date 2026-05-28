import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PaymentMethod, TransactionStatus, TransactionType } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { PAYMENT_GATEWAY, PaymentGatewayPort } from '@/shared/ports/payment-gateway.port';
import { CardsService } from '../cards/cards.service';
import { BalancesService } from '../balances/balances.service';
import { NotificationsService } from '../notifications/notifications.service';
import type { CreateRechargeDto } from './dto/create-recharge.dto';
import type { ManualRechargeDto } from './dto/manual-recharge.dto';

/**
 * Recargas — flujo en dos fases:
 *   1. `create`: crea Transaction PENDING + intent en pasarela + devuelve clientSecret.
 *   2. Webhook (en PaymentsModule) → marca COMPLETED + aplica saldo + crea recharge_history.
 *
 * Recarga manual del admin:
 *   - Aplica saldo inmediatamente (no hay pasarela).
 *   - Crea `recharge_history` con `manualByAdminId`.
 */
@Injectable()
export class RechargesService {
  private readonly logger = new Logger(RechargesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cards: CardsService,
    private readonly balances: BalancesService,
    private readonly notifications: NotificationsService,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGatewayPort,
  ) {}

  async createForUser(userId: string, dto: CreateRechargeDto) {
    await this.cards.assertOwnership(dto.cardId, userId);

    const idempotencyKey = dto.idempotencyKey ?? randomUUID();

    // Crear transacción PENDING primero — si la pasarela falla, queda registro
    const transaction = await this.prisma.transaction.create({
      data: {
        userId,
        cardId: dto.cardId,
        type: TransactionType.RECHARGE,
        status: TransactionStatus.PENDING,
        amountCents: dto.amountCents,
        paymentMethod: dto.paymentMethod,
        idempotencyKey,
        description: `Recarga de ${(dto.amountCents / 100).toFixed(2)} €`,
      },
    });

    try {
      const intent = await this.gateway.createIntent({
        amountCents: dto.amountCents,
        currency: 'EUR',
        description: `Recarga tarjeta ${dto.cardId}`,
        userId,
        idempotencyKey,
        metadata: { transactionId: transaction.id, cardId: dto.cardId },
      });

      // Vincular externalRef devuelto por la pasarela
      const updated = await this.prisma.transaction.update({
        where: { id: transaction.id },
        data: { externalRef: intent.externalId, status: TransactionStatus.PROCESSING },
      });

      return {
        transactionId: updated.id,
        externalId: intent.externalId,
        clientSecret: intent.clientSecret,
        amountCents: dto.amountCents,
        currency: 'EUR',
        gateway: this.gateway.name,
      };
    } catch (err) {
      await this.prisma.transaction.update({
        where: { id: transaction.id },
        data: { status: TransactionStatus.FAILED, failureReason: (err as Error).message },
      });
      this.logger.error('Fallo creando intent de pago', err);
      throw new BadRequestException('No se pudo iniciar el pago — reintenta más tarde');
    }
  }

  /**
   * Confirmación recibida desde el webhook: aplica el saldo y registra la
   * historia. Idempotente — si la transacción ya está COMPLETED, no hace nada.
   */
  async confirmFromWebhook(externalId: string, expectedAmountCents?: number) {
    const tx = await this.prisma.transaction.findFirst({
      where: { externalRef: externalId, type: TransactionType.RECHARGE },
    });
    if (!tx) {
      this.logger.warn(`Webhook ignorado — transacción no encontrada para externalId=${externalId}`);
      return;
    }
    if (tx.status === TransactionStatus.COMPLETED) {
      return; // idempotente
    }
    if (expectedAmountCents !== undefined && expectedAmountCents !== tx.amountCents) {
      this.logger.error(
        `Importe del webhook (${expectedAmountCents}) no coincide con tx (${tx.amountCents}) — marcando FAILED`,
      );
      await this.prisma.transaction.update({
        where: { id: tx.id },
        data: { status: TransactionStatus.FAILED, failureReason: 'amount_mismatch' },
      });
      return;
    }

    const result = await this.balances.applyMovement({
      cardId: tx.cardId!,
      userId: tx.userId ?? undefined,
      type: TransactionType.RECHARGE,
      amountCents: tx.amountCents,
      paymentMethod: tx.paymentMethod ?? undefined,
      externalRef: tx.externalRef ?? undefined,
      // Reutilizamos la transacción ya creada: marcamos COMPLETED en vez de crear otra
      idempotencyKey: `${tx.idempotencyKey}-applied`,
      description: tx.description ?? undefined,
    });

    await this.prisma.transaction.update({
      where: { id: tx.id },
      data: {
        status: TransactionStatus.COMPLETED,
        balanceBeforeCents: result.newBalanceCents! - tx.amountCents,
        balanceAfterCents: result.newBalanceCents,
        processedAt: new Date(),
      },
    });

    await this.prisma.rechargeHistory.create({
      data: {
        userId: tx.userId,
        cardId: tx.cardId!,
        transactionId: tx.id,
        amountCents: tx.amountCents,
        paymentMethod: tx.paymentMethod ?? PaymentMethod.CARD_STRIPE,
        source: 'mobile_app',
      },
    });

    this.logger.log(`Recarga aplicada tx=${tx.id} card=${tx.cardId} amount=${tx.amountCents}`);

    // Notificar al usuario por todos los canales (best effort)
    if (tx.userId) {
      const amountEuros = (tx.amountCents / 100).toFixed(2);
      const balanceEuros = ((result.newBalanceCents ?? 0) / 100).toFixed(2);
      this.notifications
        .notify({
          userId: tx.userId,
          title: 'Recarga confirmada',
          body: `Se han añadido ${amountEuros} € a tu tarjeta. Saldo: ${balanceEuros} €.`,
          data: { transactionId: tx.id, cardId: tx.cardId ?? '', amountCents: tx.amountCents } as never,
          realtimeEvent: 'balance:updated',
        })
        .catch((err) => this.logger.warn('Notificación de recarga falló', err));
    }
  }

  async manualByAdmin(adminId: string, dto: ManualRechargeDto) {
    const card = await this.cards.getById(dto.cardId);
    const idempotencyKey = `manual-${randomUUID()}`;

    const movement = await this.balances.applyMovement({
      cardId: card.id,
      userId: card.userId ?? undefined,
      type: TransactionType.ADJUSTMENT_CREDIT,
      amountCents: dto.amountCents,
      paymentMethod: PaymentMethod.CASH_OPERATOR,
      idempotencyKey,
      description: dto.notes ?? 'Recarga manual por administrador',
      metadata: { adminId },
    });

    await this.prisma.rechargeHistory.create({
      data: {
        userId: card.userId,
        cardId: card.id,
        transactionId: movement.transaction.id,
        amountCents: dto.amountCents,
        paymentMethod: PaymentMethod.CASH_OPERATOR,
        source: 'admin_manual',
        manualByAdminId: adminId,
        notes: dto.notes,
      },
    });

    return { transactionId: movement.transaction.id, newBalanceCents: movement.newBalanceCents };
  }

  listMine(userId: string, limit = 50) {
    return this.prisma.rechargeHistory.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { card: { select: { id: true, alias: true, uid: true, type: true } } },
    });
  }
}

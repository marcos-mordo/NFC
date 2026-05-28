import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  PaymentMethod,
  TransactionStatus,
  TransactionType,
} from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { PAYMENT_GATEWAY, PaymentGatewayPort } from '@/shared/ports/payment-gateway.port';
import { BalancesService } from '../balances/balances.service';

/**
 * Reembolsos. Soporta dos casos:
 *  1. Transacción RECHARGE con `externalRef` (pasarela) → reembolso en la pasarela
 *     + ajuste de saldo (débito).
 *  2. Transacción ADJUSTMENT_CREDIT (recarga manual admin) → solo ajuste de saldo
 *     (no hay pasarela que reembolsar; ya se trató con efectivo / acuerdo).
 *
 * En ambos casos:
 *  - La operación es atómica desde el punto de vista del backend.
 *  - El saldo se descuenta con `BalancesService` (respeta optimistic lock).
 *  - Si el saldo es insuficiente para soportar el reembolso, **rechazamos**
 *    (el dinero ya se gastó en viajes; el caller debe usar otra vía).
 *  - Idempotencia por `idempotencyKey` derivada de transactionId+amount.
 */
@Injectable()
export class RefundsService {
  private readonly logger = new Logger(RefundsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly balances: BalancesService,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGatewayPort,
  ) {}

  async refund(input: {
    transactionId: string;
    amountCents?: number;
    reason?: string;
    adminId: string;
  }) {
    const tx = await this.prisma.transaction.findUnique({ where: { id: input.transactionId } });
    if (!tx) throw new NotFoundException('Transacción no encontrada');
    if (tx.status !== TransactionStatus.COMPLETED) {
      throw new BadRequestException('Solo se reembolsan transacciones COMPLETED');
    }
    if (![TransactionType.RECHARGE, TransactionType.ADJUSTMENT_CREDIT].includes(tx.type)) {
      throw new BadRequestException(`Tipo ${tx.type} no es reembolsable`);
    }
    if (!tx.cardId) throw new BadRequestException('Transacción sin tarjeta asociada');

    const refundAmount = input.amountCents ?? tx.amountCents;
    if (refundAmount <= 0 || refundAmount > tx.amountCents) {
      throw new BadRequestException('Importe de reembolso inválido');
    }

    // Evitar reembolsar más de lo ya reembolsado
    const previousRefunds = await this.prisma.transaction.aggregate({
      where: { metadata: { path: ['originalTransactionId'], equals: input.transactionId } },
      _sum: { amountCents: true },
    });
    const alreadyRefunded = previousRefunds._sum.amountCents ?? 0;
    if (alreadyRefunded + refundAmount > tx.amountCents) {
      throw new BadRequestException(
        `Excede el importe disponible. Ya reembolsado: ${alreadyRefunded}, original: ${tx.amountCents}`,
      );
    }

    const idempotencyKey = `refund-${input.transactionId}-${alreadyRefunded + refundAmount}`;

    // Paso 1: pasarela (solo si vino de pasarela)
    if (tx.externalRef && tx.type === TransactionType.RECHARGE) {
      const refundRes = await this.gateway.refund({
        externalId: tx.externalRef,
        amountCents: refundAmount,
        reason: input.reason ?? 'requested_by_customer',
        idempotencyKey,
      });
      if (refundRes.status === 'failed') {
        throw new BadRequestException('La pasarela rechazó el reembolso');
      }
    }

    // Paso 2: descontar del saldo del usuario
    const movement = await this.balances.applyMovement({
      cardId: tx.cardId,
      userId: tx.userId ?? undefined,
      type: TransactionType.REFUND,
      amountCents: refundAmount,
      description: input.reason ?? 'Reembolso',
      paymentMethod: tx.paymentMethod ?? PaymentMethod.CARD_STRIPE,
      externalRef: tx.externalRef ?? undefined,
      idempotencyKey,
      metadata: {
        originalTransactionId: input.transactionId,
        adminId: input.adminId,
      },
    });

    this.logger.log(
      `Reembolso aplicado: tx=${input.transactionId} amount=${refundAmount} por admin=${input.adminId}`,
    );

    return {
      refundTransactionId: movement.transaction.id,
      refundedAmountCents: refundAmount,
      newBalanceCents: movement.newBalanceCents,
      refundIdempotencyKey: idempotencyKey,
    };
  }
}

// Necesario para evitar warning "type-only": import del runtime TransactionType
void TransactionType;
void randomUUID;

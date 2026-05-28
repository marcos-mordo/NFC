import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TransactionType, TransactionStatus, PaymentMethod } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';

export interface BalanceMovement {
  cardId: string;
  type: TransactionType;
  amountCents: number; // siempre positivo; el signo se infiere del type
  description?: string;
  paymentMethod?: PaymentMethod;
  externalRef?: string;
  idempotencyKey?: string;
  metadata?: Prisma.InputJsonValue;
  userId?: string;
  tripId?: string;
}

/**
 * Servicio de saldo con **transacciones atómicas y optimistic locking**.
 *
 * Garantías:
 *  - Nunca se aplica el mismo `idempotencyKey` dos veces (índice UNIQUE en `transactions`).
 *  - La fila `balances` se actualiza con `WHERE version = expectedVersion`; si otro
 *    proceso la modificó, lanzamos `ConflictException` y el caller decide reintentar.
 *  - Las operaciones de débito (`TRIP_FARE`, `BONUS_PURCHASE`, `TRANSFER_OUT`, etc.)
 *    rechazan si el saldo resultante quedaría negativo.
 *  - Cada movimiento crea una `Transaction` con `balanceBeforeCents` y `balanceAfterCents`
 *    para auditoría y reconciliación contable.
 */
@Injectable()
export class BalancesService {
  private readonly logger = new Logger(BalancesService.name);

  private static readonly DEBIT_TYPES: ReadonlyArray<TransactionType> = [
    'TRIP_FARE',
    'BONUS_PURCHASE',
    'TRANSFER_OUT',
    'ADJUSTMENT_DEBIT',
  ];

  constructor(private readonly prisma: PrismaService) {}

  /** Saldo actual + versión optimistic. */
  async getBalance(cardId: string) {
    const balance = await this.prisma.balance.findUnique({ where: { cardId } });
    if (!balance) throw new NotFoundException('Saldo no encontrado para la tarjeta');
    return balance;
  }

  /**
   * Aplica un movimiento de saldo de forma atómica.
   * Retorna la `Transaction` creada y el nuevo saldo.
   */
  async applyMovement(m: BalanceMovement) {
    if (m.amountCents <= 0) {
      throw new BadRequestException('El importe debe ser positivo');
    }

    // Comprobación de idempotencia antes de transacción para evitar trabajo inútil
    if (m.idempotencyKey) {
      const existing = await this.prisma.transaction.findUnique({
        where: { idempotencyKey: m.idempotencyKey },
      });
      if (existing) return { transaction: existing, alreadyApplied: true };
    }

    return this.prisma.runInTransaction(async (tx) => {
      const balance = await tx.balance.findUnique({ where: { cardId: m.cardId } });
      if (!balance) throw new NotFoundException('Saldo no encontrado');

      const isDebit = BalancesService.DEBIT_TYPES.includes(m.type);
      const delta = isDebit ? -m.amountCents : m.amountCents;
      const newBalance = balance.amountCents + delta;

      if (newBalance < 0) {
        throw new BadRequestException(
          `Saldo insuficiente: tienes ${balance.amountCents} céntimos, se requieren ${m.amountCents}`,
        );
      }

      // Optimistic lock: sólo actualiza si la versión sigue siendo la que vimos
      const updated = await tx.balance.updateMany({
        where: { cardId: m.cardId, version: balance.version },
        data: {
          amountCents: newBalance,
          version: balance.version + 1,
          lastMovementAt: new Date(),
        },
      });
      if (updated.count !== 1) {
        // Otro proceso tocó la fila — el caller debe reintentar
        throw new ConflictException('Conflicto de saldo (versión desactualizada). Reintenta.');
      }

      const transaction = await tx.transaction.create({
        data: {
          userId: m.userId,
          cardId: m.cardId,
          tripId: m.tripId,
          type: m.type,
          status: TransactionStatus.COMPLETED,
          amountCents: m.amountCents,
          balanceBeforeCents: balance.amountCents,
          balanceAfterCents: newBalance,
          paymentMethod: m.paymentMethod,
          externalRef: m.externalRef,
          idempotencyKey: m.idempotencyKey,
          description: m.description,
          metadata: m.metadata,
          processedAt: new Date(),
        },
      });

      this.logger.log(
        `Movimiento ${m.type} card=${m.cardId} amount=${m.amountCents} balance ${balance.amountCents}→${newBalance}`,
      );
      return { transaction, alreadyApplied: false, newBalanceCents: newBalance };
    });
  }
}

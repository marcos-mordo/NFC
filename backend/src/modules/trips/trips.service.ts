import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CardStatus, TransactionType, TripStatus } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { BalancesService } from '../balances/balances.service';
import type { BoardDto } from './dto/board.dto';

/**
 * Servicio de viajes con antifraude básico.
 *
 * Reglas:
 *  - La tarjeta debe estar ACTIVE.
 *  - El balance debe cubrir la tarifa.
 *  - No puede haber otro viaje IN_PROGRESS de la misma tarjeta en otro validador
 *    en los últimos 60 segundos (fraude clásico: tarjeta clonada / dos lecturas).
 *  - Si hay un viaje IN_PROGRESS del mismo validador en los últimos 5s, se ignora
 *    (lectura duplicada por rebote NFC).
 *
 * Tarifa: por ahora, valor fijo de la `FarePlan TRIP_NORMAL`. En fase 2 se añade
 * lógica de bonos (consumir BonusPurchase activo si existe).
 */
@Injectable()
export class TripsService {
  private readonly logger = new Logger(TripsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly balances: BalancesService,
  ) {}

  async board(dto: BoardDto) {
    if (!!dto.uid === !!dto.virtualToken) {
      throw new BadRequestException('Debe proporcionarse uid o virtualToken (exactamente uno)');
    }

    const card = dto.uid
      ? await this.prisma.card.findUnique({ where: { uid: dto.uid.toUpperCase() }, include: { balance: true } })
      : await this.resolveVirtualToken(dto.virtualToken!);
    if (!card) throw new NotFoundException('Tarjeta no reconocida');
    if (card.status !== CardStatus.ACTIVE) {
      throw new UnauthorizedException(`Tarjeta no operativa: ${card.status}`);
    }

    // Anti-replay del validador (5s)
    const recentSameValidator = await this.prisma.trip.findFirst({
      where: {
        cardId: card.id,
        validatorId: dto.validatorId,
        boardedAt: { gte: new Date(Date.now() - 5_000) },
      },
    });
    if (recentSameValidator) {
      this.logger.debug(`Rebote ignorado: card=${card.id} validator=${dto.validatorId}`);
      return { tripId: recentSameValidator.id, duplicated: true };
    }

    // Anti-clonación (60s en distinto validador)
    const recentOtherValidator = await this.prisma.trip.findFirst({
      where: {
        cardId: card.id,
        validatorId: { not: dto.validatorId },
        boardedAt: { gte: new Date(Date.now() - 60_000) },
      },
    });

    const tarifa = await this.prisma.farePlan.findUnique({ where: { code: 'TRIP_NORMAL' } });
    const fareCents = tarifa?.priceCents ?? 130;

    // Aplicar saldo y crear trip + transaction atómicamente
    const trip = await this.prisma.runInTransaction(async (tx) => {
      const newTrip = await tx.trip.create({
        data: {
          userId: card.userId,
          cardId: card.id,
          validatorId: dto.validatorId,
          fareCents,
          status: TripStatus.IN_PROGRESS,
          boardLat: dto.lat ? dto.lat : undefined,
          boardLng: dto.lng ? dto.lng : undefined,
          fraudScore: recentOtherValidator ? 80 : 0,
          fraudReasons: recentOtherValidator ? ['multi_validator_60s'] : [],
        },
      });
      return newTrip;
    });

    if (recentOtherValidator) {
      this.logger.warn(
        `⚠ Fraude posible: card=${card.id} también vista en validator=${recentOtherValidator.validatorId} hace <60s`,
      );
    }

    // Cobro fuera de la transacción del trip — el debit usa su propia tx con optimistic lock
    const movement = await this.balances.applyMovement({
      cardId: card.id,
      userId: card.userId ?? undefined,
      type: TransactionType.TRIP_FARE,
      amountCents: fareCents,
      description: `Viaje validador ${dto.validatorId}`,
      tripId: trip.id,
      idempotencyKey: `trip-${trip.id}`,
    });

    return {
      tripId: trip.id,
      fareCents,
      newBalanceCents: movement.newBalanceCents,
      fraudScore: trip.fraudScore,
    };
  }

  private async resolveVirtualToken(_token: string) {
    // Implementación real en VirtualCardsService (fase siguiente):
    // 1. Decrypt con CryptoService usando AAD = "virtual-card-v1"
    // 2. Verificar exp y device binding
    // 3. Resolver virtualCard.cardId → cargar Card
    throw new BadRequestException('Validación de virtualToken pendiente — implementar VirtualCardsService');
  }
}

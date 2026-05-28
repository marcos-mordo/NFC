import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  CardStatus,
  TransactionType,
  TripStatus,
  Validator,
  ValidatorStatus,
} from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { CryptoService } from '@/shared/crypto/crypto.service';
import { BalancesService } from '../balances/balances.service';
import { VirtualCardsService } from '../virtual-cards/virtual-cards.service';
import { FreeTransferService } from '../trips/free-transfer.service';
import type { ValidatorBoardDto } from './dto/board.dto';
import type { OfflineTripDto, SyncBatchResultDto } from './dto/sync-batch.dto';

/**
 * Servicio que centraliza la lógica que ejecuta un validador físico.
 *
 * Diseño en 3 capas:
 *   1. `board(validator, dto)`: caso online — boarding inmediato con respuesta
 *      al usuario en pantalla del validador (allow / deny + saldo).
 *   2. `applyOfflineBatch(validator, dtos)`: caso offline — el validador
 *      almacenó N viajes localmente sin red y los envía al recuperar.
 *      Cada trip lleva `localId` que también actúa como idempotency key.
 *   3. `registerValidator(...)` + `rotateToken(...)`: gestión administrativa.
 *
 * Antifraude:
 *  - Reaprovechamos la lógica anti-replay y anti-clonación de TripsService
 *    pero la duplicamos aquí porque el validador tiene reglas adicionales
 *    (timestamps locales no son confiables al 100%, marcamos fraudScore más
 *    alto si la diferencia con `now()` excede 60 minutos).
 */
@Injectable()
export class ValidatorsService {
  private readonly logger = new Logger(ValidatorsService.name);
  private static readonly DEFAULT_FARE_CODE = 'TRIP_NORMAL';

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly balances: BalancesService,
    private readonly virtualCards: VirtualCardsService,
    private readonly freeTransfer: FreeTransferService,
  ) {}

  // ------------------------------------------------------------------------
  //  ALTA + ROTACIÓN DE TOKENS
  // ------------------------------------------------------------------------

  async registerValidator(input: {
    serialNumber: string;
    vehicleId?: string;
    lineId?: string;
    firmwareVersion?: string;
  }) {
    const existing = await this.prisma.validator.findUnique({
      where: { serialNumber: input.serialNumber },
    });
    if (existing) throw new BadRequestException('Ya existe un validador con ese serial');

    const plaintext = this.crypto.randomToken(32);
    const tokenHash = this.crypto.sha256(plaintext);

    const validator = await this.prisma.validator.create({
      data: {
        serialNumber: input.serialNumber,
        vehicleId: input.vehicleId,
        lineId: input.lineId,
        firmwareVersion: input.firmwareVersion,
        status: ValidatorStatus.OFFLINE,
        serviceTokenHash: tokenHash,
        serviceTokenIssuedAt: new Date(),
        installedAt: new Date(),
      },
    });

    this.logger.log(`Validador registrado: ${validator.serialNumber}`);
    // ⚠ Devolvemos el plaintext UNA SOLA VEZ. El admin debe copiarlo.
    return { validator, serviceToken: plaintext };
  }

  async rotateToken(validatorId: string) {
    const validator = await this.prisma.validator.findUnique({ where: { id: validatorId } });
    if (!validator) throw new NotFoundException('Validador no encontrado');

    const plaintext = this.crypto.randomToken(32);
    const tokenHash = this.crypto.sha256(plaintext);

    await this.prisma.validator.update({
      where: { id: validatorId },
      data: { serviceTokenHash: tokenHash, serviceTokenIssuedAt: new Date() },
    });
    return { serviceToken: plaintext };
  }

  async decommission(validatorId: string) {
    await this.prisma.validator.update({
      where: { id: validatorId },
      data: { status: ValidatorStatus.DECOMMISSIONED, serviceTokenHash: null },
    });
  }

  async list() {
    return this.prisma.validator.findMany({
      include: {
        vehicle: { select: { id: true, fleetNumber: true, plate: true } },
        line: { select: { id: true, code: true, name: true } },
      },
      orderBy: { serialNumber: 'asc' },
    });
  }

  // ------------------------------------------------------------------------
  //  CONFIGURACIÓN PARA EL TERMINAL (POLL)
  // ------------------------------------------------------------------------

  /**
   * Configuración remota servida al validador. Se llama en cada heartbeat
   * para que el operador pueda cambiar la línea/ruta del bus sin tocar
   * físicamente el terminal.
   */
  async getConfig(validator: Validator) {
    const fare = await this.prisma.farePlan.findUnique({
      where: { code: ValidatorsService.DEFAULT_FARE_CODE },
    });
    return {
      validatorId: validator.id,
      serialNumber: validator.serialNumber,
      lineId: validator.lineId,
      defaultFareCents: fare?.priceCents ?? 130,
      currency: fare?.currency ?? 'EUR',
      offlineMaxMinutes: 30,
      tokenRotatedAt: validator.serviceTokenIssuedAt,
      serverTimeIso: new Date().toISOString(),
    };
  }

  async heartbeat(validator: Validator, batteryPct?: number) {
    await this.prisma.validator.update({
      where: { id: validator.id },
      data: { lastSeenAt: new Date() },
    });
    return { ok: true, now: new Date().toISOString(), battery: batteryPct };
  }

  // ------------------------------------------------------------------------
  //  BOARDING ONLINE
  // ------------------------------------------------------------------------

  async board(validator: Validator, dto: ValidatorBoardDto) {
    if (!!dto.uid === !!dto.virtualToken) {
      throw new BadRequestException('Debe llegar uid o virtualToken (uno solo)');
    }

    const cardInfo = await this.resolveCard(dto);
    return this.commitTrip({
      validator,
      cardId: cardInfo.cardId,
      userId: cardInfo.userId,
      boardedAt: new Date(),
      lat: dto.lat,
      lng: dto.lng,
      isOfflineReplay: false,
    });
  }

  // ------------------------------------------------------------------------
  //  BOARDING OFFLINE — BATCH
  // ------------------------------------------------------------------------

  async applyOfflineBatch(
    validator: Validator,
    trips: OfflineTripDto[],
  ): Promise<SyncBatchResultDto> {
    const result: SyncBatchResultDto = { applied: [], rejected: [], duplicated: [] };

    for (const trip of trips) {
      if (!!trip.uid === !!trip.virtualToken) {
        result.rejected.push({ localId: trip.localId, reason: 'uid_xor_virtualToken' });
        continue;
      }

      // Idempotencia por localId — buscamos en transactions por idempotencyKey
      const idemKey = `validator-${validator.id}-${trip.localId}`;
      const existing = await this.prisma.transaction.findUnique({
        where: { idempotencyKey: idemKey },
      });
      if (existing) {
        result.duplicated.push(trip.localId);
        continue;
      }

      try {
        const cardInfo = await this.resolveCard(trip);
        await this.commitTrip({
          validator,
          cardId: cardInfo.cardId,
          userId: cardInfo.userId,
          boardedAt: new Date(trip.boardedAt),
          lat: trip.lat,
          lng: trip.lng,
          isOfflineReplay: true,
          idempotencyKey: idemKey,
        });
        result.applied.push(trip.localId);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'unknown';
        result.rejected.push({ localId: trip.localId, reason: message });
      }
    }

    await this.prisma.validator.update({
      where: { id: validator.id },
      data: { lastSyncedAt: new Date() },
    });

    this.logger.log(
      `Sync batch validator=${validator.serialNumber} applied=${result.applied.length} rejected=${result.rejected.length} duplicated=${result.duplicated.length}`,
    );
    return result;
  }

  // ------------------------------------------------------------------------
  //  HELPERS
  // ------------------------------------------------------------------------

  /** Resuelve uid o virtualToken a { cardId, userId }. */
  private async resolveCard(input: {
    uid?: string;
    virtualToken?: string;
  }): Promise<{ cardId: string; userId?: string }> {
    if (input.uid) {
      const card = await this.prisma.card.findUnique({
        where: { uid: input.uid.toUpperCase() },
      });
      if (!card) throw new BadRequestException('Tarjeta no reconocida');
      return { cardId: card.id, userId: card.userId ?? undefined };
    }
    if (input.virtualToken) {
      const resolved = await this.virtualCards.resolveToken(input.virtualToken);
      return { cardId: resolved.cardId, userId: resolved.userId };
    }
    throw new BadRequestException('Falta uid o virtualToken');
  }

  /**
   * Crea Trip + descuenta saldo con BalancesService. Antifraude:
   *  - Misma tarjeta en mismo validador en <5s → trip duplicado (skip silencioso).
   *  - Misma tarjeta en distinto validador en <60s → fraudScore=80.
   *  - Offline replay con boardedAt > 60min de desfase con now() → fraudScore=60.
   */
  private async commitTrip(input: {
    validator: Validator;
    cardId: string;
    userId?: string;
    boardedAt: Date;
    lat?: number;
    lng?: number;
    isOfflineReplay: boolean;
    idempotencyKey?: string;
  }) {
    const card = await this.prisma.card.findUnique({
      where: { id: input.cardId },
      include: { balance: true },
    });
    if (!card) throw new NotFoundException('Tarjeta no encontrada');
    if (card.status !== CardStatus.ACTIVE) {
      throw new BadRequestException(`Tarjeta no operativa: ${card.status}`);
    }

    // Anti-rebote 5s mismo validador
    const rebound = await this.prisma.trip.findFirst({
      where: {
        cardId: card.id,
        validatorId: input.validator.id,
        boardedAt: { gte: new Date(input.boardedAt.getTime() - 5_000) },
      },
    });
    if (rebound) return { tripId: rebound.id, duplicated: true };

    // Anti-clonación 60s otro validador
    const otherValidator = await this.prisma.trip.findFirst({
      where: {
        cardId: card.id,
        validatorId: { not: input.validator.id },
        boardedAt: { gte: new Date(input.boardedAt.getTime() - 60_000) },
      },
    });

    // Tarifa base
    const farePlan = await this.prisma.farePlan.findUnique({
      where: { code: ValidatorsService.DEFAULT_FARE_CODE },
    });
    let fareCents = farePlan?.priceCents ?? 130;

    // Transbordo gratuito 60min (línea distinta)
    const transfer = await this.freeTransfer.shouldApplyFreeTransfer({
      cardId: input.cardId,
      currentLineId: input.validator.lineId,
      boardedAt: input.boardedAt,
    });
    const isTransfer = transfer.free;
    if (isTransfer) {
      fareCents = 0;
    }

    // fraudScore
    const fraudReasons: string[] = [];
    let fraudScore = 0;
    if (otherValidator) {
      fraudReasons.push('multi_validator_60s');
      fraudScore += 80;
    }
    if (input.isOfflineReplay) {
      const skewMs = Math.abs(Date.now() - input.boardedAt.getTime());
      if (skewMs > 60 * 60_000) {
        fraudReasons.push('offline_skew_gt_60min');
        fraudScore += 60;
      }
    }
    fraudScore = Math.min(100, fraudScore);

    // Insertar trip + descontar saldo en operaciones separadas (cada una
    // con su propia atómica). BalancesService rechaza si saldo insuficiente.
    const trip = await this.prisma.trip.create({
      data: {
        userId: input.userId,
        cardId: input.cardId,
        validatorId: input.validator.id,
        vehicleId: input.validator.vehicleId,
        lineId: input.validator.lineId,
        fareCents,
        isTransfer,
        status: TripStatus.IN_PROGRESS,
        boardedAt: input.boardedAt,
        boardLat: input.lat,
        boardLng: input.lng,
        fraudScore,
        fraudReasons,
      },
    });

    // Si es transbordo, NO hay movimiento de saldo
    if (isTransfer) {
      return {
        tripId: trip.id,
        fareCents: 0,
        newBalanceCents: undefined,
        fraudScore,
        allow: true,
        isTransfer: true,
      };
    }

    try {
      const movement = await this.balances.applyMovement({
        cardId: input.cardId,
        userId: input.userId,
        type: TransactionType.TRIP_FARE,
        amountCents: fareCents,
        description: `Viaje validador ${input.validator.serialNumber}`,
        tripId: trip.id,
        idempotencyKey: input.idempotencyKey ?? `validator-trip-${trip.id}`,
      });

      return {
        tripId: trip.id,
        fareCents,
        newBalanceCents: movement.newBalanceCents,
        fraudScore,
        allow: true,
      };
    } catch (err) {
      // Saldo insuficiente o conflicto: marcar viaje como CANCELLED para
      // que quede traza pero no facture.
      await this.prisma.trip.update({
        where: { id: trip.id },
        data: { status: TripStatus.CANCELLED },
      });
      throw err;
    }
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/shared/prisma/prisma.service';

/**
 * Política de transbordo gratuito.
 *
 * Reglas:
 *  - Si la tarjeta ya validó en los últimos `windowMinutes` (default 60),
 *    en **una línea distinta** a la actual, el nuevo viaje cuenta como
 *    transbordo → `isTransfer=true` + `fareCents=0`.
 *  - NO se aplica si la línea es la misma (eso no es transbordo, es duplicado
 *    o usuario indeciso — el antifraude ya lo gestiona aparte).
 *  - NO se aplica si el viaje previo era a su vez un transbordo (evita
 *    encadenamiento ilimitado: 1 viaje cobrado → máx 1 transbordo gratis).
 *  - NO se aplica si el viaje previo está FRAUD_FLAGGED.
 *
 * Mantenemos esta lógica SEPARADA de `BalancesService` y `TripsService`
 * para que sea trivial activarla/desactivarla por configuración municipal
 * (por ejemplo "transbordo gratis en finde sí, en laborable no").
 */
@Injectable()
export class FreeTransferService {
  private readonly logger = new Logger(FreeTransferService.name);
  private static readonly DEFAULT_WINDOW_MIN = 60;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Decide si el próximo boarding es transbordo gratuito.
   * Devuelve `{ free: true, previousTripId }` o `{ free: false }`.
   */
  async shouldApplyFreeTransfer(input: {
    cardId: string;
    currentLineId: string | null;
    boardedAt: Date;
    windowMinutes?: number;
  }): Promise<{ free: boolean; previousTripId?: string }> {
    if (!input.currentLineId) return { free: false };

    const windowMs = (input.windowMinutes ?? FreeTransferService.DEFAULT_WINDOW_MIN) * 60_000;
    const since = new Date(input.boardedAt.getTime() - windowMs);

    const previous = await this.prisma.trip.findFirst({
      where: {
        cardId: input.cardId,
        boardedAt: { gte: since, lt: input.boardedAt },
        // Línea distinta a la actual
        lineId: { not: input.currentLineId, notIn: [] },
        // El viaje previo NO puede haber sido a su vez un transbordo
        isTransfer: false,
        // No transferir tras fraude detectado
        status: { not: 'FRAUD_FLAGGED' },
      },
      orderBy: { boardedAt: 'desc' },
      select: { id: true, lineId: true },
    });

    if (!previous) return { free: false };

    this.logger.log(
      `Transbordo aplicado: card=${input.cardId} línea ${previous.lineId} → ${input.currentLineId} (previo trip=${previous.id})`,
    );
    return { free: true, previousTripId: previous.id };
  }
}

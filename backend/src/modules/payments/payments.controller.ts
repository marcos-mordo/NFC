import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  Post,
  Req,
} from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import type { Request } from 'express';
import { PAYMENT_GATEWAY, PaymentGatewayPort } from '@/shared/ports/payment-gateway.port';
import { Public } from '../auth/decorators/public.decorator';
import { RechargesService } from '../recharges/recharges.service';

/**
 * Webhook de la pasarela de pago.
 *
 * IMPORTANTE: este endpoint necesita el **body crudo** para verificar la firma.
 * Por eso registramos un middleware específico en `main.ts` que conserva
 * `req.rawBody` sólo para esta ruta — el resto sigue parseando JSON normal.
 *
 * Se monta como `@Public()` porque la pasarela autentica por firma HMAC, no JWT.
 */
@Public()
@Controller({ path: 'payments/webhook', version: '1' })
export class PaymentsController {
  private readonly logger = new Logger(PaymentsController.name);

  constructor(
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGatewayPort,
    private readonly recharges: RechargesService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint()
  async handle(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('stripe-signature') stripeSig?: string,
    @Headers('x-signature') genericSig?: string,
  ): Promise<{ received: true }> {
    const signature = stripeSig ?? genericSig ?? '';
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body));

    let event;
    try {
      event = await this.gateway.parseWebhook(rawBody, signature);
    } catch (err) {
      this.logger.error('Firma de webhook inválida', err);
      throw new BadRequestException('Firma de webhook inválida');
    }

    this.logger.debug(`Webhook ${this.gateway.name}: ${event.type} (${event.status})`);

    switch (event.status) {
      case 'succeeded':
        await this.recharges.confirmFromWebhook(event.externalId, event.amountCents);
        break;
      case 'failed':
        // PaymentsService.markFailed(...) — se añade en iteración futura
        this.logger.warn(`Pago fallido externalId=${event.externalId}`);
        break;
      case 'refunded':
        // RefundsService.applyExternalRefund(...) — iteración futura
        this.logger.log(`Reembolso confirmado externalId=${event.externalId}`);
        break;
      case 'disputed':
        this.logger.warn(`Disputa abierta externalId=${event.externalId} — revisar manualmente`);
        break;
    }

    return { received: true };
  }
}

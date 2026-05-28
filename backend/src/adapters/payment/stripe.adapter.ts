import { Injectable, Logger } from '@nestjs/common';
import Stripe from 'stripe';
import { AppConfig } from '@/config/app.config';
import type {
  PaymentGatewayPort,
  PaymentIntentInput,
  PaymentIntentResult,
  PaymentRefundInput,
  PaymentRefundResult,
  PaymentWebhookEvent,
} from '@/shared/ports/payment-gateway.port';

/**
 * Adapter de Stripe para `PaymentGatewayPort`. Fase comercial inicial.
 *
 * Notas:
 *  - `amount` en Stripe va en céntimos (igual que nuestra BD).
 *  - `idempotencyKey` se propaga a Stripe para evitar dobles cobros si el
 *    cliente reintenta — el server siempre obtiene la misma intent.
 *  - El webhook valida firma con `STRIPE_WEBHOOK_SECRET`.
 *
 * Cuando haya convenio con el concesionario, este adapter se reemplaza por
 * `ConcesionarioAdapter` cambiando un `useClass` en `payment.module.ts`.
 */
@Injectable()
export class StripeAdapter implements PaymentGatewayPort {
  readonly name = 'stripe';
  private readonly logger = new Logger(StripeAdapter.name);
  private readonly client: Stripe;
  private readonly webhookSecret: string;

  constructor(config: AppConfig) {
    const key = config.get('STRIPE_SECRET_KEY');
    if (!key) throw new Error('STRIPE_SECRET_KEY no configurado');
    // Sin apiVersion explícita: el SDK usa la última versión pinneada en la propia dep.
    // Evita romper si el día de mañana actualizamos la lib sin tocar este string.
    this.client = new Stripe(key);
    this.webhookSecret = config.get('STRIPE_WEBHOOK_SECRET') ?? '';
  }

  async createIntent(input: PaymentIntentInput): Promise<PaymentIntentResult> {
    const intent = await this.client.paymentIntents.create(
      {
        amount: input.amountCents,
        currency: input.currency.toLowerCase(),
        description: input.description,
        metadata: { userId: input.userId, ...input.metadata },
        automatic_payment_methods: { enabled: true },
      },
      { idempotencyKey: input.idempotencyKey },
    );
    return {
      externalId: intent.id,
      clientSecret: intent.client_secret ?? undefined,
      status: this.mapStatus(intent.status),
      raw: intent,
    };
  }

  async capture(externalId: string): Promise<PaymentIntentResult> {
    const intent = await this.client.paymentIntents.retrieve(externalId);
    return {
      externalId: intent.id,
      status: this.mapStatus(intent.status),
      raw: intent,
    };
  }

  async refund(input: PaymentRefundInput): Promise<PaymentRefundResult> {
    const refund = await this.client.refunds.create(
      {
        payment_intent: input.externalId,
        amount: input.amountCents,
        reason: this.mapReason(input.reason),
      },
      { idempotencyKey: input.idempotencyKey },
    );
    return {
      externalRefundId: refund.id,
      status: refund.status === 'succeeded' ? 'succeeded' : refund.status === 'failed' ? 'failed' : 'pending',
      raw: refund,
    };
  }

  async parseWebhook(rawBody: Buffer, signatureHeader: string): Promise<PaymentWebhookEvent> {
    if (!this.webhookSecret) throw new Error('STRIPE_WEBHOOK_SECRET no configurado');
    const event = this.client.webhooks.constructEvent(rawBody, signatureHeader, this.webhookSecret);
    this.logger.debug(`Webhook Stripe: ${event.type}`);

    switch (event.type) {
      case 'payment_intent.succeeded': {
        const pi = event.data.object as Stripe.PaymentIntent;
        return { type: event.type, externalId: pi.id, status: 'succeeded', amountCents: pi.amount, raw: event };
      }
      case 'payment_intent.payment_failed': {
        const pi = event.data.object as Stripe.PaymentIntent;
        return { type: event.type, externalId: pi.id, status: 'failed', raw: event };
      }
      case 'charge.refunded': {
        const ch = event.data.object as Stripe.Charge;
        return { type: event.type, externalId: ch.payment_intent as string, status: 'refunded', raw: event };
      }
      case 'charge.dispute.created': {
        const dispute = event.data.object as Stripe.Dispute;
        return { type: event.type, externalId: dispute.payment_intent as string, status: 'disputed', raw: event };
      }
      default:
        return { type: event.type, externalId: '', status: 'succeeded', raw: event };
    }
  }

  private mapStatus(s: Stripe.PaymentIntent.Status): PaymentIntentResult['status'] {
    switch (s) {
      case 'succeeded':
        return 'succeeded';
      case 'requires_action':
      case 'requires_confirmation':
      case 'requires_payment_method':
        return 'requires_action';
      case 'canceled':
        return 'failed';
      default:
        return 'pending';
    }
  }

  private mapReason(reason?: string): Stripe.RefundCreateParams.Reason | undefined {
    switch (reason) {
      case 'duplicate':
      case 'fraudulent':
      case 'requested_by_customer':
        return reason;
      default:
        return undefined;
    }
  }
}

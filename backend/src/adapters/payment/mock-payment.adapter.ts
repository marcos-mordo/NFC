import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type {
  PaymentGatewayPort,
  PaymentIntentInput,
  PaymentIntentResult,
  PaymentRefundInput,
  PaymentRefundResult,
  PaymentWebhookEvent,
} from '@/shared/ports/payment-gateway.port';

/**
 * Adapter de pago mock — siempre "succeeds" inmediatamente.
 *
 * Usos:
 *  - Tests unitarios y e2e.
 *  - Entornos de desarrollo sin claves Stripe.
 *  - Demo al Ayuntamiento antes de claves productivas.
 *
 * Acepta un webhook simulado con `{ externalId, status }` en JSON crudo, sin firma.
 */
@Injectable()
export class MockPaymentAdapter implements PaymentGatewayPort {
  readonly name = 'mock';
  private readonly logger = new Logger(MockPaymentAdapter.name);

  async createIntent(input: PaymentIntentInput): Promise<PaymentIntentResult> {
    const externalId = `mock_${randomUUID()}`;
    this.logger.debug(`createIntent ${externalId} amount=${input.amountCents}`);
    return {
      externalId,
      clientSecret: `${externalId}_secret`,
      status: 'pending',
    };
  }

  async capture(externalId: string): Promise<PaymentIntentResult> {
    this.logger.debug(`capture ${externalId}`);
    return { externalId, status: 'succeeded' };
  }

  async refund(input: PaymentRefundInput): Promise<PaymentRefundResult> {
    this.logger.debug(`refund ${input.externalId}`);
    return { externalRefundId: `refund_${randomUUID()}`, status: 'succeeded' };
  }

  /**
   * En dev verificamos opcionalmente HMAC. Si `MOCK_WEBHOOK_SECRET` está
   * configurado, exigimos firma; si no, dejamos pasar (modo demo puro).
   *
   * Esto cierra el riesgo de que en un staging real con MockPaymentAdapter
   * cualquier curl no autenticado pueda aplicar saldos.
   */
  async parseWebhook(rawBody: Buffer, signatureHeader: string): Promise<PaymentWebhookEvent> {
    const secret = process.env.MOCK_WEBHOOK_SECRET;
    if (secret) {
      const { createHmac } = await import('crypto');
      const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
      if (signatureHeader !== expected) {
        throw new Error('Firma de webhook (mock) inválida');
      }
    }
    const parsed = JSON.parse(rawBody.toString('utf8')) as {
      externalId: string;
      status: PaymentWebhookEvent['status'];
      amountCents?: number;
      type?: string;
    };
    return {
      type: parsed.type ?? 'mock.event',
      externalId: parsed.externalId,
      status: parsed.status,
      amountCents: parsed.amountCents,
      raw: parsed,
    };
  }
}

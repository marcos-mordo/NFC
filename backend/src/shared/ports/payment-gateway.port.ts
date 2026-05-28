/**
 * Puerto (interface) para pasarelas de pago.
 *
 * Implementaciones previstas:
 *  - StripeAdapter        (fase comercial inicial)
 *  - ConcesionarioAdapter (cuando exista convenio con el operador)
 *  - MockPaymentAdapter   (tests + entornos sin claves)
 *
 * El dominio (modules/recharges, modules/payments) sólo conoce este puerto.
 */
export interface PaymentIntentInput {
  amountCents: number;
  currency: string;
  description: string;
  userId: string;
  metadata?: Record<string, string>;
  idempotencyKey: string;
}

export interface PaymentIntentResult {
  externalId: string;
  clientSecret?: string; // Stripe-style; null para pasarelas sin SDK cliente
  status: 'pending' | 'requires_action' | 'succeeded' | 'failed';
  raw?: unknown;
}

export interface PaymentRefundInput {
  externalId: string;
  amountCents?: number; // null = refund total
  reason?: string;
  idempotencyKey: string;
}

export interface PaymentRefundResult {
  externalRefundId: string;
  status: 'pending' | 'succeeded' | 'failed';
  raw?: unknown;
}

export interface PaymentWebhookEvent {
  type: string;
  externalId: string;
  status: 'succeeded' | 'failed' | 'refunded' | 'disputed';
  amountCents?: number;
  raw: unknown;
}

export interface PaymentGatewayPort {
  readonly name: string;
  createIntent(input: PaymentIntentInput): Promise<PaymentIntentResult>;
  capture(externalId: string): Promise<PaymentIntentResult>;
  refund(input: PaymentRefundInput): Promise<PaymentRefundResult>;
  parseWebhook(rawBody: Buffer, signatureHeader: string): Promise<PaymentWebhookEvent>;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

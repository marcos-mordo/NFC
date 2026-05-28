import { Global, Module } from '@nestjs/common';
import { AppConfig } from '@/config/app.config';
import { PAYMENT_GATEWAY } from '@/shared/ports/payment-gateway.port';
import { StripeAdapter } from './stripe.adapter';
import { MockPaymentAdapter } from './mock-payment.adapter';

/**
 * Selecciona el adapter de pago según configuración:
 *   - Si `STRIPE_SECRET_KEY` está definido → `StripeAdapter`
 *   - En otro caso → `MockPaymentAdapter`
 *
 * Para forzar Mock en pruebas, basta con no setear `STRIPE_SECRET_KEY`.
 * En el futuro: añadir `ConcesionarioAdapter` y elegir por `PAYMENT_PROVIDER` env.
 */
@Global()
@Module({
  providers: [
    StripeAdapter,
    MockPaymentAdapter,
    {
      provide: PAYMENT_GATEWAY,
      inject: [AppConfig, StripeAdapter, MockPaymentAdapter],
      useFactory: (config: AppConfig, stripe: StripeAdapter, mock: MockPaymentAdapter) => {
        return config.get('STRIPE_SECRET_KEY') ? stripe : mock;
      },
    },
  ],
  exports: [PAYMENT_GATEWAY],
})
export class PaymentAdaptersModule {}

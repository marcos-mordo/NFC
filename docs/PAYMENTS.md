# Pagos — Arquitectura

## Puerto y adapters

El dominio sólo conoce `PaymentGatewayPort`. Implementaciones disponibles:

| Adapter                    | Cuándo se usa | Estado |
|---------------------------|---------------|--------|
| `StripeAdapter`           | Si `STRIPE_SECRET_KEY` está definido | Implementado |
| `MockPaymentAdapter`      | Dev / CI / sin claves | Implementado |
| `ConcesionarioAdapter`    | Cuando exista convenio con el operador del transporte | Pendiente |

Selección automática en `PaymentAdaptersModule.useFactory`: si hay clave Stripe → Stripe, sino → Mock.

## Flujo de recarga (Stripe)

```
1. [App móvil] POST /v1/recharges { cardId, amountCents, paymentMethod, idempotencyKey }
   ↓
2. [RechargesService.createForUser]
     ├─ Verifica ownership de la tarjeta
     ├─ Crea Transaction PENDING con idempotencyKey
     ├─ PaymentGatewayPort.createIntent({ amount, currency, idempotencyKey })
     ├─ Actualiza Transaction → PROCESSING + externalRef
     └─ Devuelve { clientSecret, transactionId }
   ↓
3. [App móvil] Stripe SDK confirma pago con clientSecret
     (o Apple Pay / Google Pay flow nativo)
   ↓
4. [Stripe] envía webhook a /v1/payments/webhook
   ↓
5. [PaymentsController.handle]
     ├─ Verifica firma HMAC (rawBody + STRIPE_WEBHOOK_SECRET)
     ├─ event.status === 'succeeded'
     └─ RechargesService.confirmFromWebhook(externalId, amount)
         ├─ encuentra Transaction por externalRef
         ├─ idempotente (skip si COMPLETED)
         ├─ valida amount coincide
         ├─ BalancesService.applyMovement (atomic + optimistic lock)
         ├─ Transaction.status = COMPLETED + balanceBefore/After
         └─ RechargeHistory.create
```

## Métodos de pago soportados

| Método              | Pasarela          | Notas |
|---------------------|-------------------|-------|
| Tarjeta crédito/débito | Stripe         | Vía Stripe Elements / PaymentSheet |
| Apple Pay           | Stripe + Apple    | iOS nativo, requiere Merchant ID |
| Google Pay          | Stripe + Google   | Android nativo |
| Efectivo (oficina)  | Manual admin      | Recarga manual + `PaymentMethod.CASH_OPERATOR` |
| Transferencia       | Conciliación banco | Fase 2, manual hasta integrar SEPA |
| Pasarela concesionario | TBD            | Cuando se firme convenio |

## Idempotencia

- El cliente genera un UUID v4 como `idempotencyKey` y lo persiste hasta confirmación.
- El servidor lo propaga a Stripe (`Idempotency-Key` header).
- Si el cliente reintenta, ambos lados devuelven la misma operación → cero riesgo de doble cobro.

## Reembolsos

- `PaymentGatewayPort.refund({ externalId, amountCents?, reason, idempotencyKey })`.
- Total si `amountCents` omitido.
- Tras éxito: `BalancesService.applyMovement` con `type: REFUND` (crédito al usuario).
- Endpoint admin: `/v1/admin/transactions/:id/refund` (pendiente — fase 1.1).

## Webhooks: notas operacionales

- Stripe reintenta hasta 3 días con backoff exponencial si el endpoint no responde 2xx.
- Si recibimos `payment_intent.payment_failed`, marcamos Transaction → FAILED.
- Disputas (`charge.dispute.created`) sólo se loguean; revisión humana.
- En producción, configurar el endpoint en Stripe Dashboard y el secret correspondiente en `STRIPE_WEBHOOK_SECRET`.

## Integración móvil (Stripe SDK)

La app móvil usa `flutter_stripe`. El flujo cliente:

```dart
// 1. Backend crea PaymentIntent y devuelve clientSecret
final intent = await rechargesRepo.createIntent(
  cardId: cardId,
  amountCents: 1000,
  method: PaymentMethod.CARD_STRIPE,
  idempotencyKey: Uuid().v4(),
);

// 2. App configura el sheet con el clientSecret
await Stripe.instance.initPaymentSheet(
  paymentSheetParameters: SetupPaymentSheetParameters(
    paymentIntentClientSecret: intent.clientSecret!,
    merchantDisplayName: 'NFC Transporte',
    applePay: const PaymentSheetApplePay(merchantCountryCode: 'ES'),
    googlePay: const PaymentSheetGooglePay(
      merchantCountryCode: 'ES',
      currencyCode: 'EUR',
    ),
  ),
);

// 3. Presentar UI nativa (Stripe se ocupa de todo)
await Stripe.instance.presentPaymentSheet();

// 4. Stripe webhook → backend aplica saldo → WebSocket emite balance:updated
// 5. App escucha y anima el saldo nuevo. Sin pull manual.
```

**Modo demo** (sin `STRIPE_PUBLISHABLE_KEY`): `StripePaymentService.presentPaymentSheet` devuelve `StripeSuccess` inmediatamente — el flujo se cierra contra `MockPaymentAdapter` del backend simulando webhook en dev.

### Apple Pay — pasos producción

1. Apple Developer → Identifiers → crear **Merchant ID** (`merchant.com.elpuerto.nfctransporte`).
2. Asociar el Merchant ID al App ID.
3. En Stripe Dashboard → Payment methods → Apple Pay → registrar el Merchant ID.
4. En el build, pasar `--dart-define=APPLE_PAY_MERCHANT_ID=merchant.com.elpuerto.nfctransporte`.

### Google Pay — pasos producción

1. Google Pay Business Console → registrar el comercio.
2. Stripe Dashboard → Payment methods → Google Pay → habilitar.
3. En el build, dejar `testEnv: true` hasta certificación, después `false`.

## Cambio futuro a pasarela del concesionario

Pasos para añadir `ConcesionarioAdapter`:

1. Implementar clase en `backend/src/adapters/payment/concesionario.adapter.ts` con `PaymentGatewayPort`.
2. Registrar en `PaymentAdaptersModule`.
3. Cambiar la factory para elegir por `PAYMENT_PROVIDER` env var (`stripe` | `concesionario` | `mock`).
4. Actualizar Stripe-specific UI del admin si las redirecciones del concesionario lo requieren.
5. Adaptar firma de webhook según protocolo del concesionario (suele ser HMAC o JWS).

Nada del dominio cambia.

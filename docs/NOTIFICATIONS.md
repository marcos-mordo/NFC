# Notificaciones — Diseño

## Tres canales unificados

Toda notificación al usuario pasa por `NotificationsService.notify()`, que dispara los canales disponibles:

| Canal     | Cuándo se usa                                           | Implementación |
|-----------|---------------------------------------------------------|----------------|
| `in_app`  | Siempre — persistido en `notifications`                 | Prisma directo |
| `push`    | Si el usuario tiene `pushToken` registrado              | `PushNotifierPort` (mock / FCM) |
| `realtime`| Si el usuario está conectado por WebSocket              | `RealtimeGateway.emitToUser` |

Las tres ejecutan en paralelo y son **best effort**: ningún fallo de canal rompe el flujo principal. La fila in_app siempre se crea (es el "fallback histórico" que el usuario puede ver al abrir la app).

## Email (transaccional)

Separado de las notificaciones porque tiene otra naturaleza (envío pesado, plantillas HTML, no se persiste como inbox del usuario).

`EmailService` expone métodos por tipo:
- `sendEmailVerification(to, name, token)`
- `sendPasswordReset(to, name, token)`
- `sendRechargeConfirmation(to, name, amountEuros, balanceEuros)`

Por debajo, `EmailSenderPort` selecciona adapter:
- `ConsoleEmailAdapter` — logs a stdout. Default en dev y CI.
- `SmtpEmailAdapter` — nodemailer contra SMTP real.

Para producción de alto volumen: añadir `SesAdapter` o `SendGridAdapter` (API HTTP). El dominio no cambia.

## WebSocket (`/ws` namespace)

Socket.IO con autenticación JWT en el handshake (header `Authorization` o `auth.token`).

**Conexión:**
```ts
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000/ws', {
  auth: { token: accessToken },
});

socket.on('ready', ({ userId }) => console.log('Conectado como', userId));
socket.on('balance:updated', (data) => updateBalanceUI(data));
socket.on('trip:boarded', (data) => showTripPopup(data));
socket.on('notification:new', (data) => showInAppNotification(data));
```

**Salas:**
- `user:<userId>` — automática al autenticar
- `card:<cardId>` — opt-in con `socket.emit('card:subscribe', { cardId })`

**Eventos servidor→cliente:**

| Evento                | Payload                                       |
|-----------------------|------------------------------------------------|
| `ready`               | `{ userId }` — confirma auth correcta         |
| `error`               | `{ message }` — antes de disconnect           |
| `balance:updated`     | `{ notificationId, title, body, data }`       |
| `trip:boarded`        | `{ tripId, fareCents, newBalanceCents }`      |
| `notification:new`    | `{ notificationId, title, body, data }`       |

**Eventos cliente→servidor:**

| Evento            | Body                  | Respuesta              |
|-------------------|-----------------------|------------------------|
| `ping`            | —                     | `{ pong: <timestamp> }` |
| `card:subscribe`  | `{ cardId }`          | `{ subscribed: true }` |

## Recargas → notificación automática

Cuando un webhook de pago confirma una recarga, `RechargesService.confirmFromWebhook` dispara:

```ts
notifications.notify({
  userId,
  title: 'Recarga confirmada',
  body: `Se han añadido ${amountEuros} € ...`,
  data: { transactionId, cardId, amountCents },
  realtimeEvent: 'balance:updated',
});
```

Esto resulta en:
1. Fila en `notifications` (in-app)
2. Push al `pushToken` del usuario (si existe)
3. Emit a la sala `user:<userId>` con evento `balance:updated`

La app móvil ve actualizado el saldo sin necesidad de pull.

## Migración a producción

| Componente         | Dev                            | Producción                            |
|--------------------|--------------------------------|---------------------------------------|
| Email              | Console (logs)                 | SES API / SendGrid                    |
| Push               | Mock (logs)                    | Firebase Admin SDK (FCM unificado)    |
| WebSocket          | Single-node Socket.IO          | Redis adapter para multi-instancia    |
| Storage            | Prisma directo                 | + cola BullMQ para envíos pesados     |

El último punto (BullMQ) está previsto: ya tenemos Redis listo y `bullmq` en `package.json`. Se añadirá cuando el volumen lo justifique — para fase 1 (< 100 notificaciones/min) Prisma directo es suficiente.

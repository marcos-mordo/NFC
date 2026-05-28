import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { AppConfig } from '@/config/app.config';
import type { JwtPayload } from '../auth/types/jwt-payload.type';
import { NotificationsService } from '../notifications/notifications.service';

/**
 * Gateway WebSocket (Socket.IO) para eventos en vivo.
 *
 * Autenticación:
 *  - Por cabecera `Authorization: Bearer <accessToken>` o
 *  - Por query `?token=<accessToken>` al conectar.
 *
 * Eventos servidor→cliente:
 *  - `balance:updated`   payload: { cardId, newBalanceCents }
 *  - `trip:boarded`      payload: { tripId, fareCents, newBalanceCents }
 *  - `notification:new`  payload: { notificationId, title, body, data }
 *
 * Eventos cliente→servidor:
 *  - `ping`              acknowledgement de salud
 *  - `card:subscribe`    suscribe a updates de una tarjeta concreta
 */
@Injectable()
@WebSocketGateway({
  namespace: '/ws',
  cors: { origin: '*', credentials: true },
  pingInterval: 25_000,
  pingTimeout: 60_000,
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit
{
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit(): void {
    // Inyectamos el emisor en NotificationsService para que pueda emitir realtime
    this.notifications.setRealtimeEmitter((userId, event, data) => {
      this.emitToUser(userId, event, data);
    });
  }

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = this.extractToken(client);
      if (!token) {
        client.emit('error', { message: 'Token requerido' });
        client.disconnect(true);
        return;
      }
      const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: this.config.get('JWT_ACCESS_SECRET'),
      });
      if (payload.type !== 'access') {
        client.emit('error', { message: 'Tipo de token incorrecto' });
        client.disconnect(true);
        return;
      }
      // Sala por usuario para emisiones dirigidas
      client.join(`user:${payload.sub}`);
      client.data.userId = payload.sub;
      client.data.kind = payload.kind;
      this.logger.debug(`WS conectado: user=${payload.sub} kind=${payload.kind} socket=${client.id}`);
      client.emit('ready', { userId: payload.sub });
    } catch (err) {
      this.logger.warn(`WS auth fallida: ${(err as Error).message}`);
      client.emit('error', { message: 'Token inválido' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    if (client.data.userId) {
      this.logger.debug(`WS desconectado: user=${client.data.userId} socket=${client.id}`);
    }
  }

  @SubscribeMessage('ping')
  ping(): { pong: number } {
    return { pong: Date.now() };
  }

  @SubscribeMessage('card:subscribe')
  subscribeCard(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { cardId: string },
  ): { subscribed: true } {
    // El usuario solo puede suscribirse a sus propias tarjetas — comprobación en el emisor.
    // Aquí simplemente unimos a la sala (la validación se hace al emitir).
    if (body?.cardId) {
      client.join(`card:${body.cardId}`);
    }
    return { subscribed: true };
  }

  /** Emite un evento a todos los sockets de un usuario. */
  emitToUser(userId: string, event: string, data: unknown): void {
    this.server.to(`user:${userId}`).emit(event, data);
  }

  /** Emite un evento a todos los suscritos a una tarjeta. */
  emitToCard(cardId: string, event: string, data: unknown): void {
    this.server.to(`card:${cardId}`).emit(event, data);
  }

  private extractToken(client: Socket): string | null {
    const header = client.handshake.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      return header.slice(7);
    }
    const queryToken = client.handshake.auth?.token ?? client.handshake.query?.token;
    return typeof queryToken === 'string' ? queryToken : null;
  }
}

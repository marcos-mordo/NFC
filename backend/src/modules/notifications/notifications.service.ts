import { Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { PUSH_NOTIFIER, PushNotifierPort } from '@/shared/ports/push-notifier.port';

/**
 * Servicio de notificaciones unificado:
 *  - Persiste en `notifications` (historial in-app del usuario).
 *  - Envía push si el usuario tiene `pushToken` configurado.
 *  - Emite por WebSocket si el usuario está conectado en la app móvil.
 *
 * El gateway WebSocket se inyecta opcionalmente mediante `setRealtimeEmitter`
 * para romper el ciclo de dependencias Service ↔ Gateway.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private realtimeEmitter: ((userId: string, event: string, data: unknown) => void) | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PUSH_NOTIFIER) private readonly push: PushNotifierPort,
  ) {}

  /** El RealtimeGateway llama esto en su onModuleInit para registrarse. */
  setRealtimeEmitter(fn: (userId: string, event: string, data: unknown) => void): void {
    this.realtimeEmitter = fn;
  }

  /**
   * Notifica al usuario por todos los canales disponibles.
   * No lanza si alguno falla — siempre persiste en BD.
   */
  async notify(input: {
    userId: string;
    title: string;
    body: string;
    data?: Prisma.InputJsonValue;
    realtimeEvent?: string;
  }): Promise<void> {
    const notification = await this.prisma.notification.create({
      data: {
        userId: input.userId,
        channel: 'in_app',
        title: input.title,
        body: input.body,
        data: input.data,
      },
    });

    // Push (best effort)
    const user = await this.prisma.user.findUnique({
      where: { id: input.userId },
      select: { pushToken: true },
    });
    if (user?.pushToken) {
      try {
        const result = await this.push.send({
          userId: input.userId,
          tokens: [user.pushToken],
          title: input.title,
          body: input.body,
          data: input.data as Record<string, string> | undefined,
        });
        await this.prisma.notification.update({
          where: { id: notification.id },
          data: {
            sentAt: result.successCount > 0 ? new Date() : null,
            failureReason: result.failureCount > 0 ? 'push_failed' : null,
          },
        });
        if (result.invalidTokens.length > 0) {
          // Token inválido — limpiar para no seguir intentando
          await this.prisma.user.update({
            where: { id: input.userId },
            data: { pushToken: null },
          });
        }
      } catch (err) {
        this.logger.error(`Fallo enviando push a ${input.userId}`, err);
      }
    }

    // Realtime (best effort)
    if (this.realtimeEmitter && input.realtimeEvent) {
      try {
        this.realtimeEmitter(input.userId, input.realtimeEvent, {
          notificationId: notification.id,
          title: input.title,
          body: input.body,
          data: input.data,
        });
      } catch (err) {
        this.logger.warn(`Fallo emitiendo realtime`, err);
      }
    }
  }

  async listMine(userId: string, limit = 50) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async markAsRead(userId: string, notificationId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { id: notificationId, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }

  async unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { AuditAction, Prisma } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';

/**
 * Servicio de auditoría append-only.
 *
 * Diseño:
 *  - Nunca se borran ni modifican filas. Sólo INSERT.
 *  - Para retención RGPD, se exporta a almacenamiento frío + se purgan tras N años
 *    (configurable; default 7 años para auditoría financiera).
 *  - El `diff` debe estar saneado: nunca incluir password, tokens ni claves.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(input: {
    actorType: 'admin' | 'user' | 'system';
    actorId?: string;
    adminId?: string;
    action: AuditAction;
    resource: string;
    resourceId?: string;
    ipAddress?: string;
    userAgent?: string;
    diff?: Prisma.InputJsonValue;
    metadata?: Prisma.InputJsonValue;
  }): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorType: input.actorType,
          actorId: input.actorId,
          adminId: input.adminId,
          action: input.action,
          resource: input.resource,
          resourceId: input.resourceId,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent,
          diff: input.diff,
          metadata: input.metadata,
        },
      });
    } catch (err) {
      // La auditoría no debe romper la operación principal — sólo loguear.
      this.logger.error('No se pudo registrar auditoría', err);
    }
  }
}

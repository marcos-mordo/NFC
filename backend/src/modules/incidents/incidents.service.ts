import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { IncidentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import type { CreateIncidentDto } from './dto/create-incident.dto';
import type { ResolveIncidentDto } from './dto/resolve-incident.dto';

/**
 * Gestión de incidencias / soporte técnico.
 *
 * Reglas:
 *  - El usuario solo ve y lista sus propias incidencias.
 *  - Los admins ven todo, pueden filtrar por categoría/severidad/estado.
 *  - Cambios de estado de admin marcan `resolverAdminId`, `resolvedAt`, `closedAt`.
 *  - No se permite editar la `description` original (auditoría) — se añade `resolutionNotes`.
 */
@Injectable()
export class IncidentsService {
  constructor(private readonly prisma: PrismaService) {}

  async createByUser(userId: string, dto: CreateIncidentDto) {
    if (dto.cardId) {
      const card = await this.prisma.card.findUnique({ where: { id: dto.cardId } });
      if (card && card.userId !== userId) {
        throw new ForbiddenException('La tarjeta indicada no es tuya');
      }
    }
    if (dto.tripId) {
      const trip = await this.prisma.trip.findUnique({ where: { id: dto.tripId } });
      if (trip && trip.userId !== userId) {
        throw new ForbiddenException('El viaje indicado no es tuyo');
      }
    }
    return this.prisma.incident.create({
      data: {
        reporterUserId: userId,
        category: dto.category,
        severity: dto.severity ?? 'LOW',
        title: dto.title,
        description: dto.description,
        cardId: dto.cardId,
        tripId: dto.tripId,
      },
    });
  }

  async listMine(userId: string, limit = 50) {
    return this.prisma.incident.findMany({
      where: { reporterUserId: userId },
      orderBy: { reportedAt: 'desc' },
      take: limit,
    });
  }

  async getMine(userId: string, id: string) {
    const incident = await this.prisma.incident.findUnique({ where: { id } });
    if (!incident) throw new NotFoundException('Incidencia no encontrada');
    if (incident.reporterUserId !== userId) {
      throw new ForbiddenException('Esta incidencia no es tuya');
    }
    return incident;
  }

  async adminList(opts: {
    page: number;
    pageSize: number;
    status?: IncidentStatus;
    category?: string;
    q?: string;
  }) {
    const where: Prisma.IncidentWhereInput = {
      ...(opts.status ? { status: opts.status } : {}),
      ...(opts.category ? { category: opts.category } : {}),
      ...(opts.q
        ? {
            OR: [
              { title: { contains: opts.q, mode: 'insensitive' } },
              { description: { contains: opts.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.incident.findMany({
        where,
        include: {
          reporterUser: { select: { id: true, email: true, firstName: true, lastName: true } },
          resolverAdmin: { select: { id: true, email: true } },
        },
        orderBy: [{ severity: 'desc' }, { reportedAt: 'desc' }],
        skip: (opts.page - 1) * opts.pageSize,
        take: opts.pageSize,
      }),
      this.prisma.incident.count({ where }),
    ]);
    return { items, total, page: opts.page, pageSize: opts.pageSize };
  }

  async adminGet(id: string) {
    const incident = await this.prisma.incident.findUnique({
      where: { id },
      include: {
        reporterUser: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
        resolverAdmin: { select: { id: true, email: true } },
      },
    });
    if (!incident) throw new NotFoundException('Incidencia no encontrada');
    return incident;
  }

  async adminResolve(adminId: string, id: string, dto: ResolveIncidentDto) {
    const incident = await this.prisma.incident.findUnique({ where: { id } });
    if (!incident) throw new NotFoundException('Incidencia no encontrada');

    const isFinalState = dto.status === 'RESOLVED' || dto.status === 'REJECTED' || dto.status === 'CLOSED';

    return this.prisma.incident.update({
      where: { id },
      data: {
        status: dto.status,
        resolutionNotes: dto.resolutionNotes ?? incident.resolutionNotes,
        resolverAdminId: adminId,
        resolvedAt: dto.status === 'RESOLVED' || dto.status === 'REJECTED'
          ? incident.resolvedAt ?? new Date()
          : incident.resolvedAt,
        closedAt: dto.status === 'CLOSED' ? new Date() : incident.closedAt,
        ...(isFinalState && !incident.resolvedAt ? { resolvedAt: new Date() } : {}),
      },
    });
  }
}

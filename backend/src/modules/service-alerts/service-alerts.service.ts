import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/shared/prisma/prisma.service';
import type { UpsertServiceAlertDto } from './dto/upsert-alert.dto';

@Injectable()
export class ServiceAlertsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Avisos activos en este momento (público para la app). */
  async listActive() {
    const now = new Date();
    return this.prisma.serviceAlert.findMany({
      where: {
        activeFrom: { lte: now },
        OR: [{ activeUntil: null }, { activeUntil: { gte: now } }],
      },
      orderBy: [{ severity: 'desc' }, { activeFrom: 'desc' }],
    });
  }

  /** Catálogo completo para admin. */
  async listAll() {
    return this.prisma.serviceAlert.findMany({
      orderBy: { activeFrom: 'desc' },
      take: 200,
    });
  }

  async create(adminId: string, dto: UpsertServiceAlertDto) {
    return this.prisma.serviceAlert.create({
      data: {
        type: dto.type,
        severity: dto.severity ?? 'WARNING',
        title: dto.title,
        body: dto.body,
        lineIds: dto.lineIds ?? [],
        activeFrom: dto.activeFrom,
        activeUntil: dto.activeUntil,
        createdByAdminId: adminId,
      },
    });
  }

  async update(id: string, dto: UpsertServiceAlertDto) {
    const existing = await this.prisma.serviceAlert.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Aviso no encontrado');
    return this.prisma.serviceAlert.update({
      where: { id },
      data: {
        type: dto.type,
        severity: dto.severity ?? existing.severity,
        title: dto.title,
        body: dto.body,
        lineIds: dto.lineIds ?? existing.lineIds,
        activeFrom: dto.activeFrom,
        activeUntil: dto.activeUntil,
      },
    });
  }

  async remove(id: string) {
    await this.prisma.serviceAlert.delete({ where: { id } });
  }
}

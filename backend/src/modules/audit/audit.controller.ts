import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuditAction, Prisma } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('admin-audit')
@ApiBearerAuth('JWT')
@Controller({ path: 'admin/audit', version: '1' })
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('audit:read')
  @ApiOperation({ summary: '[Admin] Listar audit logs con filtros' })
  async list(
    @Query('action') action?: string,
    @Query('resource') resource?: string,
    @Query('actorId') actorId?: string,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '50',
  ) {
    const where: Prisma.AuditLogWhereInput = {
      ...(action ? { action: action as AuditAction } : {}),
      ...(resource ? { resource } : {}),
      ...(actorId ? { actorId } : {}),
    };
    const take = Math.min(parseInt(pageSize, 10), 200);
    const skip = (parseInt(page, 10) - 1) * take;
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total };
  }
}

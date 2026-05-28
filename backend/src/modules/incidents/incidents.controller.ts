import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IncidentStatus } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Audit } from '../audit/decorators/audit.decorator';
import { IncidentsService } from './incidents.service';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { ResolveIncidentDto } from './dto/resolve-incident.dto';

@ApiTags('incidents')
@ApiBearerAuth('JWT')
@Controller({ version: '1' })
export class IncidentsController {
  constructor(private readonly incidents: IncidentsService) {}

  // ---- Self-service ----
  @Post('incidents')
  @Audit({ action: 'CREATE', resource: 'incident', resourceIdFrom: 'response.id' })
  @ApiOperation({ summary: 'Reportar una incidencia' })
  create(@CurrentUser('id') userId: string, @Body() dto: CreateIncidentDto) {
    return this.incidents.createByUser(userId, dto);
  }

  @Get('incidents/mine')
  @ApiOperation({ summary: 'Mis incidencias' })
  listMine(@CurrentUser('id') userId: string, @Query('limit') limit?: string) {
    return this.incidents.listMine(userId, limit ? Math.min(parseInt(limit, 10), 200) : 50);
  }

  @Get('incidents/:id')
  @ApiOperation({ summary: 'Detalle de mi incidencia' })
  getMine(@CurrentUser('id') userId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.incidents.getMine(userId, id);
  }

  // ---- Admin ----
  @Get('admin/incidents')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'SUPPORT')
  @Permissions('incidents:read')
  @ApiOperation({ summary: '[Admin] Listar incidencias con filtros' })
  adminList(
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
    @Query('status') status?: IncidentStatus,
    @Query('category') category?: string,
    @Query('q') q?: string,
  ) {
    return this.incidents.adminList({
      page: parseInt(page, 10),
      pageSize: Math.min(parseInt(pageSize, 10), 100),
      status,
      category,
      q,
    });
  }

  @Get('admin/incidents/:id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'SUPPORT')
  @Permissions('incidents:read')
  @ApiOperation({ summary: '[Admin] Detalle de incidencia' })
  adminGet(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.incidents.adminGet(id);
  }

  @Patch('admin/incidents/:id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'SUPPORT')
  @Permissions('incidents:resolve')
  @Audit({ action: 'INCIDENT_RESOLVED', resource: 'incident', resourceIdFrom: 'params.id' })
  @ApiOperation({ summary: '[Admin] Cambiar estado / resolver incidencia' })
  adminResolve(
    @CurrentUser('id') adminId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ResolveIncidentDto,
  ) {
    return this.incidents.adminResolve(adminId, id, dto);
  }
}

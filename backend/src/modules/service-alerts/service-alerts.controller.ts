import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Audit } from '../audit/decorators/audit.decorator';
import { ServiceAlertsService } from './service-alerts.service';
import { UpsertServiceAlertDto } from './dto/upsert-alert.dto';

@ApiTags('service-alerts')
@Controller({ version: '1' })
export class ServiceAlertsController {
  constructor(private readonly service: ServiceAlertsService) {}

  // -------- Público (app del ciudadano) --------

  @Public()
  @Get('service-alerts/active')
  @ApiOperation({ summary: 'Avisos operativos activos ahora (público)' })
  listActive() {
    return this.service.listActive();
  }

  // -------- Admin --------

  @ApiBearerAuth('JWT')
  @Get('admin/service-alerts')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'VIEWER')
  @Permissions('lines:write')
  @ApiOperation({ summary: '[Admin] Listar todos los avisos (activos + pasados)' })
  listAll() {
    return this.service.listAll();
  }

  @ApiBearerAuth('JWT')
  @Post('admin/service-alerts')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR')
  @Permissions('lines:write')
  @Audit({ action: 'CREATE', resource: 'service_alert', resourceIdFrom: 'response.id' })
  @ApiOperation({ summary: '[Admin] Crear aviso operativo' })
  create(@CurrentUser('id') adminId: string, @Body() dto: UpsertServiceAlertDto) {
    return this.service.create(adminId, dto);
  }

  @ApiBearerAuth('JWT')
  @Put('admin/service-alerts/:id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR')
  @Permissions('lines:write')
  @Audit({ action: 'UPDATE', resource: 'service_alert', resourceIdFrom: 'params.id' })
  @ApiOperation({ summary: '[Admin] Editar aviso operativo' })
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpsertServiceAlertDto) {
    return this.service.update(id, dto);
  }

  @ApiBearerAuth('JWT')
  @Delete('admin/service-alerts/:id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('lines:write')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit({ action: 'DELETE', resource: 'service_alert', resourceIdFrom: 'params.id' })
  @ApiOperation({ summary: '[Admin] Borrar aviso operativo' })
  remove(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.remove(id);
  }
}

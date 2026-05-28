import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Audit } from '../audit/decorators/audit.decorator';
import { RechargesService } from './recharges.service';
import { CreateRechargeDto } from './dto/create-recharge.dto';
import { ManualRechargeDto } from './dto/manual-recharge.dto';

@ApiTags('recharges')
@ApiBearerAuth('JWT')
@Controller({ version: '1' })
export class RechargesController {
  constructor(private readonly recharges: RechargesService) {}

  // ---- Usuario final ----
  @Post('recharges')
  @ApiOperation({ summary: 'Iniciar recarga (devuelve clientSecret de la pasarela)' })
  create(@CurrentUser('id') userId: string, @Body() dto: CreateRechargeDto) {
    return this.recharges.createForUser(userId, dto);
  }

  @Get('recharges/mine')
  @ApiOperation({ summary: 'Mis recargas (últimas 50)' })
  listMine(@CurrentUser('id') userId: string, @Query('limit') limit?: string) {
    return this.recharges.listMine(userId, limit ? Math.min(parseInt(limit, 10), 200) : 50);
  }

  // ---- Admin ----
  @Post('admin/recharges/manual')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR')
  @Permissions('recharges:manual')
  @Audit({ action: 'RECHARGE_MANUAL', resource: 'recharge' })
  @ApiOperation({ summary: '[Admin] Recarga manual (efectivo, cortesía, etc.)' })
  manual(@CurrentUser('id') adminId: string, @Body() dto: ManualRechargeDto) {
    return this.recharges.manualByAdmin(adminId, dto);
  }
}

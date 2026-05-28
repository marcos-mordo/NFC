import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Validator } from '@prisma/client';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Audit } from '../audit/decorators/audit.decorator';
import { ValidatorAuthGuard } from './validator-auth.guard';
import { CurrentValidator } from './decorators/current-validator.decorator';
import { ValidatorsService } from './validators.service';
import { ValidatorBoardDto } from './dto/board.dto';
import { SyncBatchDto, SyncBatchResultDto } from './dto/sync-batch.dto';
import { RegisterValidatorDto, RotateTokenDto } from './dto/register-validator.dto';

/**
 * Endpoints del validador físico (terminales NFC del bus).
 *
 * Dos audiencias distintas:
 *  - **Validador**: usa `X-Validator-Token`, todas las rutas bajo `/v1/validators/*`
 *    aparte de las admin. Marcadas `@Public()` para que el `JwtAuthGuard`
 *    global no las bloquee, y usan `@UseGuards(ValidatorAuthGuard)` para
 *    autenticarse por token de servicio.
 *  - **Admin**: usa JWT normal con RBAC (`fleet:write`). Vive bajo
 *    `/v1/admin/validators/*`.
 */
@ApiTags('validators')
@Controller({ version: '1' })
export class ValidatorsController {
  constructor(private readonly service: ValidatorsService) {}

  // ====================================================================
  //  Endpoints CONSUMIDOS POR EL VALIDADOR FÍSICO
  // ====================================================================

  @Public()
  @UseGuards(ValidatorAuthGuard)
  @ApiHeader({ name: 'X-Validator-Token', required: true })
  @Get('validators/config')
  @ApiOperation({ summary: '[Validator] Configuración remota (línea, tarifa, server time)' })
  config(@CurrentValidator() validator: Validator) {
    return this.service.getConfig(validator);
  }

  @Public()
  @UseGuards(ValidatorAuthGuard)
  @ApiHeader({ name: 'X-Validator-Token', required: true })
  @HttpCode(HttpStatus.OK)
  @Post('validators/heartbeat')
  @ApiOperation({ summary: '[Validator] Heartbeat — actualiza lastSeenAt y devuelve hora del server' })
  heartbeat(@CurrentValidator() validator: Validator, @Body() body?: { batteryPct?: number }) {
    return this.service.heartbeat(validator, body?.batteryPct);
  }

  @Public()
  @UseGuards(ValidatorAuthGuard)
  @ApiHeader({ name: 'X-Validator-Token', required: true })
  @Throttle({ default: { limit: 120, ttl: 60_000 } }) // 2 req/s sostenido
  @HttpCode(HttpStatus.OK)
  @Post('validators/board')
  @ApiOperation({ summary: '[Validator] Boarding online de un pasajero' })
  board(@CurrentValidator() validator: Validator, @Body() dto: ValidatorBoardDto) {
    return this.service.board(validator, dto);
  }

  @Public()
  @UseGuards(ValidatorAuthGuard)
  @ApiHeader({ name: 'X-Validator-Token', required: true })
  @HttpCode(HttpStatus.OK)
  @Post('validators/sync/batch')
  @ApiOperation({
    summary: '[Validator] Sincronizar lote de viajes ejecutados offline',
  })
  syncBatch(
    @CurrentValidator() validator: Validator,
    @Body() dto: SyncBatchDto,
  ): Promise<SyncBatchResultDto> {
    return this.service.applyOfflineBatch(validator, dto.trips);
  }

  // ====================================================================
  //  Endpoints ADMIN — gestión de validadores
  // ====================================================================

  @ApiBearerAuth('JWT')
  @Get('admin/validators')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'VIEWER')
  @Permissions('fleet:read')
  @ApiOperation({ summary: '[Admin] Listar todos los validadores' })
  listAll() {
    return this.service.list();
  }

  @ApiBearerAuth('JWT')
  @Post('admin/validators')
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('fleet:write')
  @Audit({ action: 'CREATE', resource: 'validator', resourceIdFrom: 'response.id' })
  @ApiOperation({ summary: '[Admin] Alta de validador — devuelve serviceToken plaintext UNA VEZ' })
  register(@Body() dto: RegisterValidatorDto) {
    return this.service.registerValidator(dto);
  }

  @ApiBearerAuth('JWT')
  @Post('admin/validators/:id/rotate-token')
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('fleet:write')
  @Audit({ action: 'SECURITY_EVENT', resource: 'validator', resourceIdFrom: 'params.id' })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Rotar token de servicio (invalida el anterior)' })
  rotate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() _dto: RotateTokenDto,
  ) {
    return this.service.rotateToken(id);
  }

  @ApiBearerAuth('JWT')
  @Post('admin/validators/:id/decommission')
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('fleet:write')
  @Audit({ action: 'DELETE', resource: 'validator', resourceIdFrom: 'params.id' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: '[Admin] Dar de baja un validador (revoca token + status DECOMMISSIONED)' })
  decommission(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.decommission(id);
  }

  // Helper — no usar en producción
  @ApiBearerAuth('JWT')
  @Get('admin/validators/_demo-query')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: '[Admin/Dev] Query de prueba (sin uso en producción)' })
  demoQuery(@Query('serial') serial?: string) {
    return { serial: serial ?? null };
  }
}

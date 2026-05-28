import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Audit } from '../audit/decorators/audit.decorator';
import { UsersService } from './users.service';
import { UsersExportService } from './users-export.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UserQueryDto } from './dto/user-query.dto';

/**
 * Dos secciones:
 *  - `/v1/users/me`: self-service del usuario final (app móvil)
 *  - `/v1/admin/users/*`: gestión por administradores
 */
@ApiTags('users')
@ApiBearerAuth('JWT')
@Controller({ version: '1' })
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly exportService: UsersExportService,
  ) {}

  // ---- Self-service ----
  @Get('users/me')
  @ApiOperation({ summary: 'Perfil del usuario autenticado' })
  me(@CurrentUser('id') id: string) {
    return this.usersService.me(id);
  }

  @Patch('users/me')
  @ApiOperation({ summary: 'Actualizar perfil propio' })
  updateMe(@CurrentUser('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.update(id, dto);
  }

  @Post('users/me/change-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cambiar contraseña — revoca todas las sesiones' })
  changePassword(@CurrentUser('id') id: string, @Body() dto: ChangePasswordDto) {
    return this.usersService.changePassword(id, dto);
  }

  @Delete('users/me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar cuenta (RGPD — soft-delete + anonimización)' })
  @Audit({ action: 'DELETE', resource: 'user' })
  deleteMe(@CurrentUser('id') id: string) {
    return this.usersService.deleteSelf(id);
  }

  @Get('users/me/export')
  @Audit({ action: 'EXPORT_DATA', resource: 'user' })
  @ApiOperation({
    summary: 'Portabilidad RGPD (Art. 20) — ZIP con todos tus datos en CSV',
  })
  exportMyData(@CurrentUser('id') id: string, @Res() res: Response): void {
    const filename = `nfc-transporte-datos-${id}-${Date.now()}.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    const stream = this.exportService.buildExportArchive(id);
    stream.pipe(res);
  }

  // ---- Admin ----
  @Get('admin/users')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'SUPPORT')
  @Permissions('users:read')
  @ApiOperation({ summary: '[Admin] Listar usuarios con paginación y filtros' })
  adminList(@Query() q: UserQueryDto) {
    return this.usersService.adminList(q);
  }

  @Get('admin/users/:id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'SUPPORT')
  @Permissions('users:read')
  @ApiOperation({ summary: '[Admin] Obtener usuario por id' })
  adminGet(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.usersService.adminGet(id);
  }

  @Get('admin/users/:id/cards')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'SUPPORT')
  @Permissions('users:read')
  @ApiOperation({ summary: '[Admin] Tarjetas de un usuario' })
  adminUserCards(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.usersService.cardsOf(id);
  }

  @Get('admin/users/:id/trips')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'SUPPORT')
  @Permissions('users:read')
  @ApiOperation({ summary: '[Admin] Últimos viajes de un usuario' })
  adminUserTrips(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.usersService.tripsOf(id);
  }

  @Get('admin/users/:id/transactions')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'SUPPORT')
  @Permissions('transactions:read')
  @ApiOperation({ summary: '[Admin] Últimas transacciones de un usuario' })
  adminUserTransactions(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.usersService.transactionsOf(id);
  }

  @Post('admin/users/:id/suspend')
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('users:write')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit({ action: 'UPDATE', resource: 'user', resourceIdFrom: 'params.id' })
  @ApiOperation({ summary: '[Admin] Suspender usuario y revocar sesiones' })
  adminSuspend(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.usersService.adminSuspend(id, true);
  }

  @Post('admin/users/:id/unsuspend')
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('users:write')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit({ action: 'UPDATE', resource: 'user', resourceIdFrom: 'params.id' })
  @ApiOperation({ summary: '[Admin] Reactivar usuario suspendido' })
  adminUnsuspend(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.usersService.adminSuspend(id, false);
  }
}

import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Audit } from '../audit/decorators/audit.decorator';
import { ExportsService } from './exports.service';

/**
 * Endpoints de export CSV. Devuelven stream directo al cliente con cabeceras
 * `Content-Disposition: attachment` para que el navegador descargue.
 *
 * Permisos: requieren `reports:export`. Toda exportación queda en audit_logs
 * (acción `EXPORT_DATA`) — requisito RGPD para trazabilidad de exfiltración.
 */
@ApiTags('admin-exports')
@ApiBearerAuth('JWT')
@Controller({ path: 'admin/exports', version: '1' })
export class ExportsController {
  constructor(private readonly exports: ExportsService) {}

  @Get('users.csv')
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('reports:export')
  @Audit({ action: 'EXPORT_DATA', resource: 'users' })
  @ApiOperation({ summary: '[Admin] Export CSV — todos los usuarios' })
  usersCsv(@Res() res: Response) {
    this.sendCsv(res, 'usuarios.csv', this.exports.usersCsv());
  }

  @Get('cards.csv')
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('reports:export')
  @Audit({ action: 'EXPORT_DATA', resource: 'cards' })
  @ApiOperation({ summary: '[Admin] Export CSV — todas las tarjetas' })
  cardsCsv(@Res() res: Response) {
    this.sendCsv(res, 'tarjetas.csv', this.exports.cardsCsv());
  }

  @Get('transactions.csv')
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('reports:export')
  @Audit({ action: 'EXPORT_DATA', resource: 'transactions' })
  @ApiQuery({ name: 'from', required: false, type: String, example: '2026-01-01' })
  @ApiQuery({ name: 'to', required: false, type: String, example: '2026-12-31' })
  @ApiQuery({ name: 'type', required: false, type: String })
  @ApiOperation({ summary: '[Admin] Export CSV — transacciones filtradas' })
  transactionsCsv(
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('type') type?: string,
  ) {
    const stream = this.exports.transactionsCsv({
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
      type,
    });
    this.sendCsv(res, 'transacciones.csv', stream);
  }

  @Get('recharges.csv')
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('reports:export')
  @Audit({ action: 'EXPORT_DATA', resource: 'recharges' })
  @ApiOperation({ summary: '[Admin] Export CSV — historial de recargas' })
  rechargesCsv(@Res() res: Response) {
    this.sendCsv(res, 'recargas.csv', this.exports.rechargesCsv());
  }

  private sendCsv(res: Response, filename: string, stream: NodeJS.ReadableStream) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    stream.pipe(res);
  }
}

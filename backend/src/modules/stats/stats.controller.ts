import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { StatsService } from './stats.service';

@ApiTags('stats')
@ApiBearerAuth('JWT')
@Controller({ path: 'admin/stats', version: '1' })
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get('overview')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'VIEWER', 'SUPPORT')
  @ApiOperation({ summary: '[Admin] KPIs principales del dashboard' })
  overview() {
    return this.stats.overview();
  }

  @Get('trips-hourly-today')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'VIEWER')
  @ApiOperation({ summary: '[Admin] Viajes por hora hoy (24 buckets)' })
  hourly() {
    return this.stats.tripsHourlyToday();
  }

  @Get('top-lines')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'VIEWER')
  @ApiOperation({ summary: '[Admin] Top líneas por viajes en los últimos N días' })
  top(@Query('days') days = '7', @Query('limit') limit = '10') {
    return this.stats.topLines(parseInt(days, 10), Math.min(parseInt(limit, 10), 50));
  }
}

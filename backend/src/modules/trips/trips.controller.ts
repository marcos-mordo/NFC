import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { TripsService } from './trips.service';
import { BoardDto } from './dto/board.dto';

@ApiTags('trips')
@ApiBearerAuth('JWT')
@Controller({ version: '1' })
export class TripsController {
  constructor(
    private readonly trips: TripsService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Endpoint usado por los validadores físicos del bus.
   * En producción se autenticará con un token de servicio dedicado al validador,
   * no JWT de usuario (TODO fase 3 — `ValidatorAuthGuard`).
   */
  @Post('trips/board')
  @ApiOperation({ summary: 'Validar entrada al bus (NFC / virtual)' })
  board(@Body() dto: BoardDto) {
    return this.trips.board(dto);
  }

  @Get('trips/mine')
  @ApiOperation({ summary: 'Mis últimos viajes' })
  listMine(@CurrentUser('id') userId: string, @Query('limit') limit?: string) {
    return this.prisma.trip.findMany({
      where: { userId },
      orderBy: { boardedAt: 'desc' },
      take: limit ? Math.min(parseInt(limit, 10), 200) : 50,
      include: {
        line: { select: { code: true, name: true, color: true } },
        validator: { select: { id: true, serialNumber: true } },
      },
    });
  }
}

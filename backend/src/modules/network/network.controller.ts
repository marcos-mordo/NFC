import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { Public } from '../auth/decorators/public.decorator';

/**
 * Información de la red de transporte. Los endpoints de listado son PÚBLICOS
 * (la app puede mostrar el mapa sin login para captar usuarios), pero la
 * edición administrativa va con guards estándar en módulos `lines-admin`
 * (futuro).
 */
@ApiTags('network')
@Controller({ version: '1' })
export class NetworkController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('lines')
  @ApiOperation({ summary: 'Listar líneas activas' })
  listLines() {
    return this.prisma.line.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
    });
  }

  @Public()
  @Get('lines/:id')
  @ApiOperation({ summary: 'Detalle de línea con rutas y paradas' })
  getLine(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.prisma.line.findUnique({
      where: { id },
      include: {
        routes: {
          where: { isActive: true },
          include: { stops: { orderBy: { sequence: 'asc' } } },
          orderBy: { direction: 'asc' },
        },
      },
    });
  }

  @Public()
  @Get('stops')
  @ApiOperation({ summary: 'Listar todas las paradas (para mapa)' })
  listStops() {
    return this.prisma.stop.findMany({
      include: { route: { include: { line: { select: { code: true, color: true } } } } },
    });
  }
}

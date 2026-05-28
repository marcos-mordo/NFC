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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Audit } from '../audit/decorators/audit.decorator';
import { CardsService } from './cards.service';
import { CreateCardDto } from './dto/create-card.dto';
import { BlockCardDto } from './dto/block-card.dto';
import { ScanUidDto } from './dto/scan-uid.dto';

@ApiTags('cards')
@ApiBearerAuth('JWT')
@Controller({ version: '1' })
export class CardsController {
  constructor(private readonly cards: CardsService) {}

  // ---- Self-service usuario final ----
  @Get('cards/mine')
  @ApiOperation({ summary: 'Listar mis tarjetas' })
  listMine(@CurrentUser('id') id: string) {
    return this.cards.listMine(id);
  }

  @Post('cards/scan')
  @ApiOperation({ summary: 'Identificar tarjeta por UID escaneado' })
  scan(@Body() dto: ScanUidDto) {
    return this.cards.scanUid(dto.uid);
  }

  @Get('cards/:id')
  @ApiOperation({ summary: 'Detalle de una tarjeta (sólo si es tuya)' })
  getById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: { id: string; kind: 'user' | 'admin' },
  ) {
    return this.cards.getById(id, actor);
  }

  // ---- Admin ----
  @Post('admin/cards')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR')
  @Permissions('cards:write')
  @Audit({ action: 'CREATE', resource: 'card', resourceIdFrom: 'response.id' })
  @ApiOperation({ summary: '[Admin] Alta de tarjeta' })
  adminCreate(@Body() dto: CreateCardDto) {
    return this.cards.create(dto);
  }

  @Get('admin/cards')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'SUPPORT', 'VIEWER')
  @Permissions('cards:read')
  @ApiOperation({ summary: '[Admin] Listar tarjetas' })
  adminList(
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
  ) {
    return this.cards.adminList({
      page: parseInt(page, 10),
      pageSize: Math.min(parseInt(pageSize, 10), 100),
      q,
      status,
      type,
    });
  }

  @Post('admin/cards/:id/block')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'SUPPORT')
  @Permissions('cards:block')
  @HttpCode(HttpStatus.OK)
  @Audit({ action: 'CARD_BLOCK', resource: 'card', resourceIdFrom: 'params.id' })
  @ApiOperation({ summary: '[Admin] Bloquear tarjeta' })
  adminBlock(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: BlockCardDto) {
    return this.cards.block(id, dto);
  }

  @Post('admin/cards/:id/unblock')
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR')
  @Permissions('cards:block')
  @HttpCode(HttpStatus.OK)
  @Audit({ action: 'CARD_UNBLOCK', resource: 'card', resourceIdFrom: 'params.id' })
  @ApiOperation({ summary: '[Admin] Desbloquear tarjeta' })
  adminUnblock(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.cards.unblock(id);
  }
}

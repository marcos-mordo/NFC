import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Audit } from '../audit/decorators/audit.decorator';
import { BonusesService } from './bonuses.service';
import { BuyBonusDto } from './dto/buy-bonus.dto';

@ApiTags('bonuses')
@ApiBearerAuth('JWT')
@Controller({ version: '1' })
export class BonusesController {
  constructor(private readonly bonuses: BonusesService) {}

  @Public()
  @Get('fare-plans')
  @ApiOperation({ summary: 'Catálogo público de planes tarifarios activos' })
  list() {
    return this.bonuses.listActivePlans();
  }

  @Get('bonuses/mine')
  @ApiOperation({ summary: 'Mis bonos activos no caducados' })
  mine(@CurrentUser('id') userId: string) {
    return this.bonuses.listMyActive(userId);
  }

  @Post('bonuses/buy')
  @Audit({ action: 'CREATE', resource: 'bonus_purchase' })
  @ApiOperation({ summary: 'Comprar un bono descontando saldo de la tarjeta' })
  buy(@CurrentUser('id') userId: string, @Body() dto: BuyBonusDto) {
    return this.bonuses.buy(userId, dto.cardId, dto.farePlanCode);
  }
}

import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BalancesService } from './balances.service';

@ApiTags('balances')
@ApiBearerAuth('JWT')
@Controller({ path: 'balances', version: '1' })
export class BalancesController {
  constructor(private readonly balances: BalancesService) {}

  @Get('cards/:cardId')
  @ApiOperation({ summary: 'Saldo actual de una tarjeta (requiere ownership o admin)' })
  // NOTA: validar ownership va en CardsService.assertOwnership; el controlador
  // delega allí en módulos siguientes para no acoplar.
  get(@Param('cardId', new ParseUUIDPipe()) cardId: string) {
    return this.balances.getBalance(cardId);
  }
}

import { Body, Controller, Delete, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { VirtualCardsService } from './virtual-cards.service';
import { ProvisionVirtualCardDto } from './dto/provision.dto';

@ApiTags('virtual-cards')
@ApiBearerAuth('JWT')
@Controller({ path: 'virtual-cards', version: '1' })
export class VirtualCardsController {
  constructor(private readonly service: VirtualCardsService) {}

  @Post('provision')
  @ApiOperation({ summary: 'Provisionar tarjeta virtual para este dispositivo (idempotente)' })
  provision(@CurrentUser('id') userId: string, @Body() dto: ProvisionVirtualCardDto) {
    return this.service.provision({ userId, ...dto });
  }

  @Post(':id/token')
  @ApiOperation({ summary: 'Emitir token cifrado nuevo (rotación)' })
  issueToken(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser('id') userId: string) {
    return this.service.issueToken(id, userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revocar tarjeta virtual (dispositivo perdido)' })
  revoke(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser('id') userId: string) {
    return this.service.revoke(id, userId);
  }
}

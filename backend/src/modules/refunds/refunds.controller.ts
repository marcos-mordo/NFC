import { Body, Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Audit } from '../audit/decorators/audit.decorator';
import { RefundsService } from './refunds.service';
import { CreateRefundDto } from './dto/create-refund.dto';

@ApiTags('refunds')
@ApiBearerAuth('JWT')
@Controller({ version: '1' })
export class RefundsController {
  constructor(private readonly refunds: RefundsService) {}

  @Post('admin/transactions/:id/refund')
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Permissions('transactions:refund')
  @Audit({ action: 'REFUND', resource: 'transaction', resourceIdFrom: 'params.id' })
  @ApiOperation({ summary: '[Admin] Reembolsar una transacción (total o parcial)' })
  refund(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateRefundDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.refunds.refund({
      transactionId: id,
      amountCents: dto.amountCents,
      reason: dto.reason,
      adminId,
    });
  }
}

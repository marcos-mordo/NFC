import { Module } from '@nestjs/common';
import { BalancesModule } from '../balances/balances.module';
import { VirtualCardsModule } from '../virtual-cards/virtual-cards.module';
import { ValidatorAuthGuard } from './validator-auth.guard';
import { ValidatorsController } from './validators.controller';
import { ValidatorsService } from './validators.service';

@Module({
  imports: [BalancesModule, VirtualCardsModule],
  controllers: [ValidatorsController],
  providers: [ValidatorsService, ValidatorAuthGuard],
  exports: [ValidatorsService],
})
export class ValidatorsModule {}

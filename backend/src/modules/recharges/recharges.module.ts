import { Module } from '@nestjs/common';
import { CardsModule } from '../cards/cards.module';
import { BalancesModule } from '../balances/balances.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RechargesController } from './recharges.controller';
import { RechargesService } from './recharges.service';

@Module({
  imports: [CardsModule, BalancesModule, NotificationsModule],
  controllers: [RechargesController],
  providers: [RechargesService],
  exports: [RechargesService],
})
export class RechargesModule {}

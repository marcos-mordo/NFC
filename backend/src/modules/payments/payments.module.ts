import { Module } from '@nestjs/common';
import { RechargesModule } from '../recharges/recharges.module';
import { PaymentsController } from './payments.controller';

@Module({
  imports: [RechargesModule],
  controllers: [PaymentsController],
})
export class PaymentsModule {}

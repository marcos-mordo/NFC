import { Module } from '@nestjs/common';
import { ServiceAlertsController } from './service-alerts.controller';
import { ServiceAlertsService } from './service-alerts.service';

@Module({
  controllers: [ServiceAlertsController],
  providers: [ServiceAlertsService],
  exports: [ServiceAlertsService],
})
export class ServiceAlertsModule {}

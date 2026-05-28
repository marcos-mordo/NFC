import { Global, Module } from '@nestjs/common';
import { QueueModule } from '@/shared/queue/queue.module';
import { EmailService } from './email.service';
import { EmailWorker } from './email.worker';
import { EmailEnqueuer } from './email-enqueuer.service';

@Global()
@Module({
  imports: [QueueModule],
  providers: [EmailService, EmailWorker, EmailEnqueuer],
  exports: [EmailService, EmailEnqueuer],
})
export class EmailModule {}

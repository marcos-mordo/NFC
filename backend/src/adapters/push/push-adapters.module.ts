import { Global, Module } from '@nestjs/common';
import { PUSH_NOTIFIER } from '@/shared/ports/push-notifier.port';
import { MockPushAdapter } from './mock-push.adapter';

@Global()
@Module({
  providers: [
    MockPushAdapter,
    { provide: PUSH_NOTIFIER, useExisting: MockPushAdapter },
  ],
  exports: [PUSH_NOTIFIER],
})
export class PushAdaptersModule {}

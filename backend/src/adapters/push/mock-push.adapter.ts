import { Injectable, Logger } from '@nestjs/common';
import type {
  PushNotifierPort,
  PushNotificationInput,
  PushNotificationResult,
} from '@/shared/ports/push-notifier.port';

/**
 * Adapter push mock — sólo loguea. Útil en dev y CI.
 *
 * Para producción se sustituye por `FirebaseAdapter` (FCM unificado para
 * Android e iOS, o APNs directo para iOS si se prefiere).
 */
@Injectable()
export class MockPushAdapter implements PushNotifierPort {
  readonly name = 'mock-push';
  private readonly logger = new Logger(MockPushAdapter.name);

  async send(input: PushNotificationInput): Promise<PushNotificationResult> {
    this.logger.log(
      `📲 [MOCK PUSH] user=${input.userId} tokens=${input.tokens.length} title="${input.title}" body="${input.body}"`,
    );
    return {
      successCount: input.tokens.length,
      failureCount: 0,
      invalidTokens: [],
    };
  }
}

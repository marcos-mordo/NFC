/**
 * Puerto para notificaciones push (FCM Android + APNs iOS).
 * Implementaciones: FirebaseAdapter, MockPushAdapter.
 */
export interface PushNotificationInput {
  userId: string;
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, string>;
  imageUrl?: string;
}

export interface PushNotificationResult {
  successCount: number;
  failureCount: number;
  invalidTokens: string[];
}

export interface PushNotifierPort {
  readonly name: string;
  send(input: PushNotificationInput): Promise<PushNotificationResult>;
}

export const PUSH_NOTIFIER = Symbol('PUSH_NOTIFIER');

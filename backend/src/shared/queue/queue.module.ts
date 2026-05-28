import { Global, Module } from '@nestjs/common';
import type Redis from 'ioredis';
import { Queue, Worker } from 'bullmq';
import { REDIS_CLIENT } from '@/shared/redis/redis.module';

export const EMAIL_QUEUE = Symbol('EMAIL_QUEUE');

/**
 * Wrapper sobre BullMQ. Expone:
 *  - `EMAIL_QUEUE` token con `Queue` para hacer enqueue desde cualquier servicio.
 *  - Worker se registra en `EmailWorker` (en email.module.ts) con concurrencia.
 *
 * Reutilizamos la conexión Redis existente (REDIS_CLIENT) — BullMQ exige
 * `maxRetriesPerRequest: null` y `enableReadyCheck: true`, ya configurado.
 */
@Global()
@Module({
  providers: [
    {
      provide: EMAIL_QUEUE,
      inject: [REDIS_CLIENT],
      useFactory: (redis: Redis): Queue => {
        return new Queue('emails', {
          connection: redis,
          defaultJobOptions: {
            attempts: 5,
            backoff: { type: 'exponential', delay: 5000 },
            removeOnComplete: { age: 86400, count: 5000 },
            removeOnFail: { age: 7 * 86400 },
          },
        });
      },
    },
  ],
  exports: [EMAIL_QUEUE],
})
export class QueueModule {}

// Re-exportamos Worker para que email.worker.ts lo use sin importar bullmq dos veces
export { Worker };

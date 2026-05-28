import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type Redis from 'ioredis';
import { Worker } from 'bullmq';
import { REDIS_CLIENT } from '@/shared/redis/redis.module';
import { EmailService } from './email.service';

/**
 * Worker BullMQ que procesa la cola `emails`.
 *
 * Tipos de job:
 *   - `verify`   → sendEmailVerification
 *   - `reset`    → sendPasswordReset
 *   - `recharge` → sendRechargeConfirmation
 *   - `newLogin` → sendNewLoginAlert
 *
 * Concurrencia 10 — el SMTP raramente soporta más sin rate-limit.
 * Retry / backoff vive en el QueueModule (5 intentos, exponencial 5s).
 */
@Injectable()
export class EmailWorker implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;
  private readonly logger = new Logger(EmailWorker.name);

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly email: EmailService,
  ) {}

  onModuleInit(): void {
    this.worker = new Worker(
      'emails',
      async (job) => {
        const data = job.data as Record<string, unknown>;
        switch (job.name) {
          case 'verify':
            await this.email.sendEmailVerification(
              data.to as string,
              data.name as string,
              data.token as string,
            );
            break;
          case 'reset':
            await this.email.sendPasswordReset(
              data.to as string,
              data.name as string,
              data.token as string,
            );
            break;
          case 'recharge':
            await this.email.sendRechargeConfirmation(
              data.to as string,
              data.name as string,
              data.amountEuros as string,
              data.newBalanceEuros as string,
            );
            break;
          case 'newLogin':
            await this.email.sendNewLoginAlert({
              to: data.to as string,
              name: data.name as string,
              ipAddress: data.ipAddress as string,
              userAgent: data.userAgent as string,
              when: new Date(data.when as string),
            });
            break;
          default:
            this.logger.warn(`Job desconocido: ${job.name}`);
        }
      },
      { connection: this.redis, concurrency: 10 },
    );

    this.worker.on('completed', (job) => {
      this.logger.debug(`Email job OK: ${job.name} (${job.id})`);
    });
    this.worker.on('failed', (job, err) => {
      this.logger.error(
        `Email job FAIL: ${job?.name} (${job?.id}) tras ${job?.attemptsMade} intentos: ${err.message}`,
      );
    });

    this.logger.log('EmailWorker arrancado (concurrencia=10)');
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}

import { Inject, Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { EMAIL_QUEUE } from '@/shared/queue/queue.module';

/**
 * Fachada que encola jobs en la cola `emails`. Los servicios de dominio
 * (Auth, Recharges, LoginSecurity) deben llamar a este enqueuer en lugar de
 * a `EmailService` directamente — así el envío SMTP no bloquea el request.
 *
 * Idempotencia: opcionalmente se puede pasar `jobId` para evitar duplicados
 * (ej. "no reenviar 2 veces el mismo verify token").
 */
@Injectable()
export class EmailEnqueuer {
  constructor(@Inject(EMAIL_QUEUE) private readonly queue: Queue) {}

  verify(to: string, name: string, token: string, jobId?: string) {
    return this.queue.add('verify', { to, name, token }, jobId ? { jobId } : undefined);
  }

  reset(to: string, name: string, token: string, jobId?: string) {
    return this.queue.add('reset', { to, name, token }, jobId ? { jobId } : undefined);
  }

  recharge(to: string, name: string, amountEuros: string, newBalanceEuros: string) {
    return this.queue.add('recharge', { to, name, amountEuros, newBalanceEuros });
  }

  newLogin(input: {
    to: string;
    name: string;
    ipAddress: string;
    userAgent: string;
    when: Date;
  }) {
    return this.queue.add('newLogin', {
      to: input.to,
      name: input.name,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      when: input.when.toISOString(),
    });
  }
}

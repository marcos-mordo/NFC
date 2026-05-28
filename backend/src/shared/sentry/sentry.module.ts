import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { SentryModule as NestSentryModule, SentryGlobalFilter } from '@sentry/nestjs/setup';

/**
 * Conecta Sentry al ciclo de vida de NestJS.
 *
 * Notas:
 *  - El SDK ya está inicializado en `bootstrap/telemetry.ts` (antes de NestFactory).
 *  - Aquí registramos el `SentryGlobalFilter` para capturar excepciones que
 *    no maneja `GlobalExceptionFilter`. El filter de Sentry tiene prioridad
 *    (lo registramos primero) para que vea todo, pero deja pasar al siguiente.
 */
@Global()
@Module({
  imports: [NestSentryModule.forRoot()],
  providers: [{ provide: APP_FILTER, useClass: SentryGlobalFilter }],
})
export class SentryModule {}

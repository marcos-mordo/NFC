// IMPORTANTE: telemetría ANTES que NestFactory para que las instrumentations
// de OpenTelemetry y Sentry hookeen los módulos a tiempo.
import './bootstrap/telemetry';

import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';
import compression from 'compression';
import { json } from 'express';
import { AppModule } from './app.module';
import { AppConfig } from './config/app.config';

/**
 * Bootstrap de la API.
 *
 * Producción:
 *   - `trust proxy 1`: respeta `X-Forwarded-For/Proto` del ALB de AWS.
 *   - Sentry + OpenTelemetry inicializados antes vía `bootstrap/telemetry.ts`.
 *   - Graceful shutdown: `enableShutdownHooks` + drain de Prisma/Redis vía OnModuleDestroy.
 *   - HSTS + CSP estricto en producción; relajado en dev para Swagger.
 *   - Swagger configurable por env; recomendado deshabilitar en prod.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    rawBody: true,
  });

  const config = app.get(AppConfig);
  app.useLogger(app.get(Logger));

  // Detrás del ALB / Cloudflare confiamos en el primer hop
  const http = app.getHttpAdapter().getInstance() as { set?: (k: string, v: number) => void };
  http.set?.('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: config.isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'https:'],
              connectSrc: ["'self'", 'https:', 'wss:'],
              objectSrc: ["'none'"],
              frameAncestors: ["'none'"],
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
      hsts: config.isProduction
        ? { maxAge: 31_536_000, includeSubDomains: true, preload: true }
        : false,
    }),
  );
  app.use(compression());

  app.use(
    json({
      limit: '1mb',
      verify: (req: { rawBody?: Buffer }, _res, buf) => {
        req.rawBody = Buffer.from(buf);
      },
    }),
  );

  app.enableCors({
    origin: config.get('CORS_ORIGINS'),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    exposedHeaders: ['x-request-id'],
  });

  app.setGlobalPrefix(config.get('API_PREFIX'));
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: config.get('API_VERSION'),
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      stopAtFirstError: false,
    }),
  );

  app.enableShutdownHooks();

  if (config.get('SWAGGER_ENABLED')) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('NFC Transporte API')
      .setDescription(
        'API oficial de la plataforma NFC de transporte urbano — Ayuntamiento de El Puerto de Santa María',
      )
      .setVersion(config.get('APP_VERSION'))
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', name: 'Authorization', in: 'header' },
        'JWT',
      )
      .addServer(`http://localhost:${config.get('PORT')}`, 'Local')
      .addTag('auth')
      .addTag('admin-auth')
      .addTag('users')
      .addTag('cards')
      .addTag('virtual-cards')
      .addTag('balances')
      .addTag('recharges')
      .addTag('refunds')
      .addTag('bonuses')
      .addTag('trips')
      .addTag('validators')
      .addTag('network')
      .addTag('notifications')
      .addTag('incidents')
      .addTag('stats')
      .addTag('admin-exports')
      .addTag('health')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(config.get('SWAGGER_PATH'), app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  const port = config.get('PORT');
  await app.listen(port, '0.0.0.0');

  const logger = app.get(Logger);
  logger.log(
    `🚀 API levantada en :${port}/${config.get('API_PREFIX')}/v${config.get('API_VERSION')} (env=${config.get('NODE_ENV')}, version=${config.get('APP_VERSION')})`,
  );
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Fallo al arrancar la aplicación:', err);
  process.exit(1);
});

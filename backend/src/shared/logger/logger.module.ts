import { Global, Module } from '@nestjs/common';
import { LoggerModule as PinoModule } from 'nestjs-pino';
import { AppConfig } from '@/config/app.config';

@Global()
@Module({
  imports: [
    PinoModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        pinoHttp: {
          level: config.get('LOG_LEVEL'),
          transport: config.get('LOG_PRETTY')
            ? { target: 'pino-pretty', options: { colorize: true, singleLine: false } }
            : undefined,
          customProps: (req) => ({ requestId: (req as { id?: string }).id }),
          serializers: {
            req: (req) => ({
              method: req.method,
              url: req.url,
              id: req.id,
            }),
            res: (res) => ({ statusCode: res.statusCode }),
          },
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'req.body.password',
              'req.body.passwordHash',
              'req.body.refreshToken',
              'res.headers["set-cookie"]',
            ],
            censor: '[REDACTED]',
          },
        },
      }),
    }),
  ],
})
export class LoggerModule {}

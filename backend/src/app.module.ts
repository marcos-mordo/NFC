import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule } from '@/config/config.module';
import { AppConfig } from '@/config/app.config';
import { PrismaModule } from '@/shared/prisma/prisma.module';
import { RedisModule } from '@/shared/redis/redis.module';
import { CryptoModule } from '@/shared/crypto/crypto.module';
import { LoggerModule } from '@/shared/logger/logger.module';
import { SentryModule as AppSentryModule } from '@/shared/sentry/sentry.module';
import { GlobalExceptionFilter } from '@/shared/filters/http-exception.filter';
import { ResponseInterceptor } from '@/shared/interceptors/response.interceptor';
import { RequestIdMiddleware } from '@/shared/interceptors/request-id.middleware';

// Adapters
import { PaymentAdaptersModule } from '@/adapters/payment/payment-adapters.module';
import { NfcAdaptersModule } from '@/adapters/nfc/nfc-adapters.module';
import { PushAdaptersModule } from '@/adapters/push/push-adapters.module';
import { EmailAdaptersModule } from '@/adapters/email/email-adapters.module';

// Transversales
import { AuthModule } from '@/modules/auth/auth.module';
import { AuditModule } from '@/modules/audit/audit.module';
import { EmailModule } from '@/modules/email/email.module';
import { RealtimeModule } from '@/modules/realtime/realtime.module';
import { HealthModule } from '@/modules/health/health.module';

// Dominio
import { UsersModule } from '@/modules/users/users.module';
import { CardsModule } from '@/modules/cards/cards.module';
import { VirtualCardsModule } from '@/modules/virtual-cards/virtual-cards.module';
import { BalancesModule } from '@/modules/balances/balances.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { RechargesModule } from '@/modules/recharges/recharges.module';
import { PaymentsModule } from '@/modules/payments/payments.module';
import { RefundsModule } from '@/modules/refunds/refunds.module';
import { TripsModule } from '@/modules/trips/trips.module';
import { FreeTransferModule } from '@/modules/trips/free-transfer.module';
import { NetworkModule } from '@/modules/network/network.module';
import { IncidentsModule } from '@/modules/incidents/incidents.module';
import { BonusesModule } from '@/modules/bonuses/bonuses.module';
import { ValidatorsModule } from '@/modules/validators/validators.module';
import { ServiceAlertsModule } from '@/modules/service-alerts/service-alerts.module';
import { StatsModule } from '@/modules/stats/stats.module';
import { ExportsModule } from '@/modules/exports/exports.module';

/**
 * AppModule — composición raíz.
 *
 * Orden:
 *  1. Infra global (Config, Logger, Prisma, Redis, Crypto).
 *  2. Adapters (payment, nfc, push, email).
 *  3. Transversales (Auth, Audit, Email, Realtime).
 *  4. Dominio.
 *  5. Providers globales: filtros, interceptors, throttler.
 */
@Module({
  imports: [
    ConfigModule,
    LoggerModule,
    AppSentryModule,
    PrismaModule,
    RedisModule,
    CryptoModule,

    PaymentAdaptersModule,
    NfcAdaptersModule,
    PushAdaptersModule,
    EmailAdaptersModule,

    ThrottlerModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => [
        { ttl: config.get('RATE_LIMIT_TTL') * 1000, limit: config.get('RATE_LIMIT_MAX') },
      ],
    }),

    AuthModule,
    AuditModule,
    EmailModule,
    NotificationsModule,
    RealtimeModule,
    HealthModule,

    UsersModule,
    CardsModule,
    VirtualCardsModule,
    BalancesModule,
    RechargesModule,
    PaymentsModule,
    RefundsModule,
    TripsModule,
    FreeTransferModule,
    NetworkModule,
    IncidentsModule,
    BonusesModule,
    ValidatorsModule,
    ServiceAlertsModule,
    StatsModule,
    ExportsModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}

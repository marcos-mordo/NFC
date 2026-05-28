import { Module, Provider } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AppConfig } from '@/config/app.config';
import { AuthController } from './auth.controller';
import { AdminAuthController } from './admin-auth.controller';
import { VerificationController } from './verification.controller';
import { TotpController } from './totp.controller';
import { AuthService } from './auth.service';
import { AdminAuthService } from './admin-auth.service';
import { TokenService } from './token.service';
import { PasswordService } from './password.service';
import { VerificationService } from './verification.service';
import { TotpService } from './totp.service';
import { HibpService } from './hibp.service';
import { LoginSecurityService } from './login-security.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { LocalStrategy } from './strategies/local.strategy';
import { GoogleStrategy } from './strategies/google.strategy';
import { AppleStrategy } from './strategies/apple.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { PermissionsGuard } from './guards/permissions.guard';

/**
 * Módulo Auth — registra estrategias condicionalmente:
 *   - Local + JWT siempre activas.
 *   - Google sólo si `GOOGLE_CLIENT_ID` está definido.
 *   - Apple sólo si `APPLE_CLIENT_ID` + `APPLE_PRIVATE_KEY_PATH` están definidos.
 *
 * Servicios expuestos:
 *   - AuthService, AdminAuthService, TokenService, PasswordService
 *   - VerificationService (email verify + password reset)
 *   - TotpService (2FA real con otplib)
 *
 * Guards globales:
 *   - JwtAuthGuard como APP_GUARD → todos los endpoints requieren auth
 *     salvo los marcados con `@Public()`.
 *   - RolesGuard y PermissionsGuard también globales: aplican sólo si el
 *     handler tiene `@Roles(...)` / `@Permissions(...)`.
 */
@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt', session: false }),
    JwtModule.register({}),
  ],
  controllers: [AuthController, AdminAuthController, VerificationController, TotpController],
  providers: [
    AuthService,
    AdminAuthService,
    TokenService,
    PasswordService,
    VerificationService,
    TotpService,
    HibpService,
    LoginSecurityService,
    JwtStrategy,
    LocalStrategy,
    ...buildOAuthProviders(),
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
  exports: [
    AuthService,
    AdminAuthService,
    TokenService,
    PasswordService,
    VerificationService,
    TotpService,
    HibpService,
    LoginSecurityService,
  ],
})
export class AuthModule {}

function buildOAuthProviders(): Provider[] {
  return [
    {
      provide: GoogleStrategy,
      inject: [AppConfig, AuthService],
      useFactory: (config: AppConfig, authService: AuthService) => {
        if (!config.get('GOOGLE_CLIENT_ID')) return null;
        return new GoogleStrategy(config, authService);
      },
    },
    {
      provide: AppleStrategy,
      inject: [AppConfig, AuthService],
      useFactory: (config: AppConfig, authService: AuthService) => {
        if (!config.get('APPLE_CLIENT_ID') || !config.get('APPLE_PRIVATE_KEY_PATH')) return null;
        return new AppleStrategy(config, authService);
      },
    },
  ];
}

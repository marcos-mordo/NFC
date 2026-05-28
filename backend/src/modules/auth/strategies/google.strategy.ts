import { Injectable, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy, VerifyCallback } from 'passport-google-oauth20';
import { AppConfig } from '@/config/app.config';
import { AuthService } from '../auth.service';

/**
 * OAuth 2.0 con Google. El callback recibe el `Profile` ya validado por
 * Google y delega en `AuthService.upsertOAuthUser` para crear/actualizar
 * el usuario y emitir tokens.
 *
 * Requiere `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`.
 * Si faltan, el módulo no registra la estrategia (la app sigue arrancando).
 */
@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  private readonly logger = new Logger(GoogleStrategy.name);

  constructor(config: AppConfig, private readonly authService: AuthService) {
    super({
      clientID: config.get('GOOGLE_CLIENT_ID')!,
      clientSecret: config.get('GOOGLE_CLIENT_SECRET')!,
      callbackURL: config.get('GOOGLE_CALLBACK_URL')!,
      scope: ['email', 'profile'],
    });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<void> {
    try {
      const email = profile.emails?.[0]?.value;
      if (!email) {
        return done(new Error('Cuenta de Google sin email verificado'), undefined);
      }
      const user = await this.authService.upsertOAuthUser({
        provider: 'GOOGLE',
        providerId: profile.id,
        email,
        firstName: profile.name?.givenName ?? '',
        lastName: profile.name?.familyName ?? '',
        rawProfile: profile,
      });
      done(null, user);
    } catch (err) {
      this.logger.error('Fallo Google OAuth', err);
      done(err as Error, undefined);
    }
  }
}

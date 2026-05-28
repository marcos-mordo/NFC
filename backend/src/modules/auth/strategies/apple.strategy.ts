import { Injectable, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-apple';
import { AppConfig } from '@/config/app.config';
import { AuthService } from '../auth.service';

/**
 * Sign in with Apple. Requiere clave privada `.p8` generada en Apple Developer.
 *
 * Notas:
 *  - Apple SOLO devuelve `firstName`/`lastName` en el primer login. El servicio
 *    debe conservarlos si llegan; en logins posteriores no vuelven.
 *  - El email puede ser una alias relay (privaterelay.appleid.com) — válido.
 *  - El `sub` de Apple es estable; lo guardamos como `providerId`.
 *
 * Vars requeridas: APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID,
 * APPLE_PRIVATE_KEY_PATH, APPLE_CALLBACK_URL.
 */
@Injectable()
export class AppleStrategy extends PassportStrategy(Strategy, 'apple') {
  private readonly logger = new Logger(AppleStrategy.name);

  constructor(config: AppConfig, private readonly authService: AuthService) {
    super({
      clientID: config.get('APPLE_CLIENT_ID')!,
      teamID: config.get('APPLE_TEAM_ID')!,
      keyID: config.get('APPLE_KEY_ID')!,
      privateKeyLocation: config.get('APPLE_PRIVATE_KEY_PATH')!,
      callbackURL: config.get('APPLE_CALLBACK_URL')!,
      scope: ['name', 'email'],
      passReqToCallback: false,
    });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    idToken: { sub: string; email?: string; email_verified?: boolean },
    profile: { name?: { firstName?: string; lastName?: string } } | undefined,
    done: (err: Error | null, user?: unknown) => void,
  ): Promise<void> {
    try {
      if (!idToken.email) {
        return done(new Error('Apple no devolvió email — el usuario debe permitirlo'));
      }
      const user = await this.authService.upsertOAuthUser({
        provider: 'APPLE',
        providerId: idToken.sub,
        email: idToken.email,
        firstName: profile?.name?.firstName ?? '',
        lastName: profile?.name?.lastName ?? '',
        rawProfile: { idToken, profile },
      });
      done(null, user);
    } catch (err) {
      this.logger.error('Fallo Apple OAuth', err);
      done(err as Error);
    }
  }
}

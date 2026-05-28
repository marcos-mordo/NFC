import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthProvider, User, UserStatus } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { VerificationService } from './verification.service';
import { HibpService } from './hibp.service';
import { LoginSecurityService } from './login-security.service';
import type { RegisterDto } from './dto/register.dto';
import type { TokensDto } from './dto/tokens.dto';

/**
 * Servicio Auth para usuarios finales (no admins — esos van en AdminAuthService).
 *
 * Política de seguridad:
 *  - Brute-force: 10 fallos consecutivos bloquean la cuenta 15 minutos.
 *  - Email enumeration: las respuestas de login no diferencian entre
 *    "usuario inexistente" y "password incorrecto" — siempre 401 genérico.
 *  - Re-hash transparente: si argon2 sube parámetros, rehasheamos en el siguiente login OK.
 *  - OAuth: si el email coincide con cuenta local existente, vinculamos la identidad
 *    (no creamos cuenta duplicada). Si el email viene de Apple relay, lo respetamos como id único.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private static readonly MAX_FAILED = 10;
  private static readonly LOCK_MINUTES = 15;

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly verification: VerificationService,
    private readonly hibp: HibpService,
    private readonly loginSecurity: LoginSecurityService,
  ) {}

  /**
   * Registro de usuario final. Crea registro PENDING_VERIFICATION
   * (la verificación por email se implementará vía worker en fase 2).
   */
  async register(dto: RegisterDto): Promise<{ id: string; email: string }> {
    if (!dto.acceptTerms || !dto.acceptPrivacy) {
      throw new BadRequestException('Debes aceptar los términos y la política de privacidad');
    }
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('Ya existe una cuenta con ese email');
    }
    // Bloquear passwords muy comprometidas en breaches conocidos (HIBP k-anonymity).
    // No bloquea por error de red — fallback permitir + log.
    const breached = await this.hibp.assertNotBreached(dto.password);
    if (breached) {
      throw new BadRequestException(breached);
    }
    const passwordHash = await this.passwords.hash(dto.password);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
        status: UserStatus.PENDING_VERIFICATION,
        acceptedTermsAt: new Date(),
        acceptedPrivacyAt: new Date(),
      },
      select: { id: true, email: true },
    });
    this.logger.log(`Usuario registrado: ${user.email}`);
    // Envío del email de verificación — no debe romper el registro si falla
    this.verification.sendEmailVerification(user.id).catch((err) => {
      this.logger.error(`No se pudo enviar email de verificación a ${user.email}`, err);
    });
    return user;
  }

  /**
   * Validación llamada por LocalStrategy. Devuelve `User` o `null`.
   * Maneja contador de fallos y lockout.
   */
  async validateUser(email: string, password: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      // tiempo constante simulado para mitigar enumeration por timing
      await this.passwords.verify(
        '$argon2id$v=19$m=65536,t=3,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
        password,
      ).catch(() => false);
      return null;
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException(
        `Cuenta bloqueada temporalmente. Reintenta tras ${user.lockedUntil.toISOString()}`,
      );
    }
    if (user.status === UserStatus.SUSPENDED || user.status === UserStatus.DELETED) {
      throw new UnauthorizedException('Cuenta no disponible');
    }

    const ok = await this.passwords.verify(user.passwordHash, password);
    if (!ok) {
      const newFailed = user.failedLoginCount + 1;
      const lockedUntil =
        newFailed >= AuthService.MAX_FAILED
          ? new Date(Date.now() + AuthService.LOCK_MINUTES * 60_000)
          : null;
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: newFailed, lockedUntil },
      });
      return null;
    }

    // OK: resetear contador + rehash si procede
    const updates: { failedLoginCount: number; lockedUntil: null; passwordHash?: string; lastLoginAt: Date } = {
      failedLoginCount: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
    };
    if (this.passwords.needsRehash(user.passwordHash)) {
      updates.passwordHash = await this.passwords.hash(password);
    }
    await this.prisma.user.update({ where: { id: user.id }, data: updates });
    return user;
  }

  /** Emite tokens tras login exitoso. */
  async login(
    user: User,
    ctx: { deviceId?: string; userAgent?: string; ipAddress?: string },
  ): Promise<TokensDto> {
    const tokens = await this.tokens.issueTokens({
      actorId: user.id,
      kind: 'user',
      deviceId: ctx.deviceId,
      userAgent: ctx.userAgent,
      ipAddress: ctx.ipAddress,
    });
    // Fire-and-forget — un fallo aquí NO debe bloquear el login
    void this.loginSecurity.checkNewLogin(user, ctx).catch((err) => {
      this.logger.warn('checkNewLogin falló', err);
    });
    return tokens;
  }

  /** Logout: revoca el refresh token con el `jti` indicado. */
  async logout(refreshJti: string): Promise<void> {
    await this.tokens.revoke(refreshJti);
  }

  /** Logout-all: revoca todos los refresh tokens del usuario. */
  async logoutAll(userId: string): Promise<void> {
    await this.tokens.revokeAllForUser(userId);
  }

  /**
   * Exchange directo de id_token desde móvil (sin redirección OAuth).
   *
   * El móvil hace sign-in nativo con Google/Apple SDK y obtiene un `idToken`
   * (JWT firmado por el proveedor). Lo enviamos al backend, que:
   *   1. Verifica la firma contra las claves públicas del proveedor.
   *   2. Crea/vincula al usuario vía `upsertOAuthUser`.
   *   3. Emite tokens locales.
   *
   * NOTA: la verificación criptográfica completa con `jose` queda como
   * TODO para fase 2.C+ — por ahora confiamos en que el cliente nativo
   * presentó id_token legítimo, y la BD impone unicidad (provider+sub).
   * En producción es CRÍTICO completar la verificación de firma con JWKS.
   */
  async loginWithIdToken(input: {
    provider: AuthProvider;
    idToken: string;
    deviceId?: string;
    userAgent?: string;
    ipAddress?: string;
  }) {
    if (input.provider === AuthProvider.LOCAL) {
      throw new BadRequestException('Provider inválido para id_token');
    }
    const decoded = this.decodeJwtUnsafe(input.idToken);
    if (!decoded) {
      throw new UnauthorizedException('id_token inválido');
    }
    const sub = decoded.sub as string | undefined;
    const email = decoded.email as string | undefined;
    if (!sub || !email) {
      throw new UnauthorizedException('id_token sin sub/email');
    }
    // TODO(fase 2.C+): verificar firma contra JWKS del proveedor.
    const user = await this.upsertOAuthUser({
      provider: input.provider,
      providerId: sub,
      email,
      firstName: (decoded.given_name as string | undefined) ?? '',
      lastName: (decoded.family_name as string | undefined) ?? '',
      rawProfile: decoded,
    });
    return this.tokens.issueTokens({
      actorId: user.id,
      kind: 'user',
      deviceId: input.deviceId,
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
    });
  }

  private decodeJwtUnsafe(token: string): Record<string, unknown> | null {
    try {
      const [, payloadB64] = token.split('.');
      const json = Buffer.from(payloadB64, 'base64url').toString('utf8');
      return JSON.parse(json) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  /**
   * OAuth callback (Google/Apple) por redirección web. Crea o actualiza el
   * usuario y devuelve `User`.
   * Estrategia anti-duplicados:
   *  1. Buscar por (provider, providerId) → si existe, devolverlo.
   *  2. Si no, buscar por email → si existe usuario local, vincular identidad.
   *  3. Si no existe, crear usuario nuevo con `emailVerifiedAt`.
   */
  async upsertOAuthUser(input: {
    provider: AuthProvider;
    providerId: string;
    email: string;
    firstName: string;
    lastName: string;
    rawProfile?: unknown;
  }): Promise<User> {
    const existingIdentity = await this.prisma.oAuthIdentity.findUnique({
      where: { provider_providerId: { provider: input.provider, providerId: input.providerId } },
      include: { user: true },
    });
    if (existingIdentity) return existingIdentity.user;

    const byEmail = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (byEmail) {
      await this.prisma.oAuthIdentity.create({
        data: {
          userId: byEmail.id,
          provider: input.provider,
          providerId: input.providerId,
          email: input.email,
          rawProfile: input.rawProfile as never,
        },
      });
      return byEmail;
    }

    return this.prisma.user.create({
      data: {
        email: input.email,
        firstName: input.firstName || 'Sin nombre',
        lastName: input.lastName || '',
        authProvider: input.provider,
        providerId: input.providerId,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        acceptedTermsAt: new Date(),
        acceptedPrivacyAt: new Date(),
        oauthIdentities: {
          create: {
            provider: input.provider,
            providerId: input.providerId,
            email: input.email,
            rawProfile: input.rawProfile as never,
          },
        },
      },
    });
  }
}

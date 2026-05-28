import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UserStatus, VerificationTokenPurpose } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { CryptoService } from '@/shared/crypto/crypto.service';
import { AppConfig } from '@/config/app.config';
import { EmailService } from '../email/email.service';
import { EmailEnqueuer } from '../email/email-enqueuer.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { HibpService } from './hibp.service';

/**
 * Verificación de email + reset de contraseña con tokens de un solo uso.
 *
 * Diseño:
 *  - El plaintext del token (32 bytes base64url) **solo viaja por email**.
 *  - En BD persistimos `tokenHash = sha256(plaintext)` con índice UNIQUE.
 *  - Al consumir, marcamos `consumedAt` para invalidar reutilizaciones.
 *  - Por seguridad: `requestPasswordReset` **nunca** revela si el email existe
 *    (siempre devuelve OK). Igual de importante que en login.
 */
@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly config: AppConfig,
    private readonly email: EmailService,
    private readonly emailQueue: EmailEnqueuer,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly hibp: HibpService,
  ) {}

  /**
   * Envía un email de verificación al usuario indicado.
   * Idempotente: invalida tokens previos del mismo propósito y crea uno nuevo.
   */
  async sendEmailVerification(userId: string, ctx: { ipAddress?: string; userAgent?: string } = {}): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    if (user.emailVerifiedAt) return; // ya verificado, no spammeamos

    const plaintext = this.crypto.randomToken(32);
    const tokenHash = this.crypto.sha256(plaintext);
    const ttl = this.config.get('EMAIL_VERIFICATION_TTL');

    await this.invalidateExisting(userId, VerificationTokenPurpose.EMAIL_VERIFICATION);

    await this.prisma.verificationToken.create({
      data: {
        userId,
        purpose: VerificationTokenPurpose.EMAIL_VERIFICATION,
        tokenHash,
        expiresAt: new Date(Date.now() + ttl * 1000),
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      },
    });

    await this.emailQueue.verify(user.email, user.firstName, plaintext, `verify-${user.id}-${tokenHash.slice(0, 12)}`);
    this.logger.log(`Email de verificación encolado para ${user.email}`);
  }

  /**
   * Consume un token de verificación de email.
   * Si es válido, marca al usuario como verificado y activo.
   */
  async confirmEmail(plaintext: string): Promise<{ userId: string }> {
    const stored = await this.prisma.verificationToken.findUnique({
      where: { tokenHash: this.crypto.sha256(plaintext) },
    });
    if (!stored || stored.purpose !== VerificationTokenPurpose.EMAIL_VERIFICATION) {
      throw new UnauthorizedException('Token inválido');
    }
    if (stored.consumedAt) throw new UnauthorizedException('Token ya utilizado');
    if (stored.expiresAt < new Date()) throw new UnauthorizedException('Token expirado');

    await this.prisma.runInTransaction(async (tx) => {
      await tx.verificationToken.update({
        where: { id: stored.id },
        data: { consumedAt: new Date() },
      });
      await tx.user.update({
        where: { id: stored.userId },
        data: {
          emailVerifiedAt: new Date(),
          status: UserStatus.ACTIVE,
        },
      });
    });

    return { userId: stored.userId };
  }

  /**
   * Solicita reset de contraseña. **No revela** si el email existe — siempre OK.
   */
  async requestPasswordReset(email: string, ctx: { ipAddress?: string; userAgent?: string } = {}): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status === UserStatus.DELETED) {
      // Aceptamos silenciosamente para no enumerar emails
      return;
    }

    const plaintext = this.crypto.randomToken(32);
    const tokenHash = this.crypto.sha256(plaintext);
    const ttl = this.config.get('PASSWORD_RESET_TTL');

    await this.invalidateExisting(user.id, VerificationTokenPurpose.PASSWORD_RESET);
    await this.prisma.verificationToken.create({
      data: {
        userId: user.id,
        purpose: VerificationTokenPurpose.PASSWORD_RESET,
        tokenHash,
        expiresAt: new Date(Date.now() + ttl * 1000),
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      },
    });

    await this.emailQueue.reset(user.email, user.firstName, plaintext, `reset-${user.id}-${tokenHash.slice(0, 12)}`);
  }

  /**
   * Aplica un nuevo password tras presentar un token válido.
   * Revoca todas las sesiones del usuario por seguridad.
   */
  async resetPassword(plaintext: string, newPassword: string): Promise<void> {
    const stored = await this.prisma.verificationToken.findUnique({
      where: { tokenHash: this.crypto.sha256(plaintext) },
    });
    if (!stored || stored.purpose !== VerificationTokenPurpose.PASSWORD_RESET) {
      throw new UnauthorizedException('Token inválido');
    }
    if (stored.consumedAt) throw new UnauthorizedException('Token ya utilizado');
    if (stored.expiresAt < new Date()) throw new UnauthorizedException('Token expirado');

    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{10,128}$/.test(newPassword)) {
      throw new BadRequestException('La contraseña no cumple la política');
    }
    // Bloquear passwords muy comprometidas
    const breached = await this.hibp.assertNotBreached(newPassword);
    if (breached) {
      throw new BadRequestException(breached);
    }

    const passwordHash = await this.passwords.hash(newPassword);
    await this.prisma.runInTransaction(async (tx) => {
      await tx.verificationToken.update({
        where: { id: stored.id },
        data: { consumedAt: new Date() },
      });
      await tx.user.update({
        where: { id: stored.userId },
        data: {
          passwordHash,
          failedLoginCount: 0,
          lockedUntil: null,
        },
      });
    });
    // Revocar sesiones existentes — el usuario debe re-loguearse
    await this.tokens.revokeAllForUser(stored.userId);
  }

  private async invalidateExisting(userId: string, purpose: VerificationTokenPurpose): Promise<void> {
    await this.prisma.verificationToken.updateMany({
      where: { userId, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    });
  }
}

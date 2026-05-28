import {
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Admin } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { TotpService } from './totp.service';
import type { AdminLoginDto } from './dto/admin-login.dto';
import type { TokensDto } from './dto/tokens.dto';

/**
 * Auth para administradores del panel web. Sigue la misma política de
 * brute-force que `AuthService` (10 intentos → 15 min lock).
 *
 * 2FA TOTP: si `totpEnabled`, el dto debe incluir un código de 6 dígitos
 * válido. La verificación TOTP se implementa con `otplib` en fase 2 (stub aquí).
 */
@Injectable()
export class AdminAuthService {
  private readonly logger = new Logger(AdminAuthService.name);
  private static readonly MAX_FAILED = 10;
  private static readonly LOCK_MINUTES = 15;

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly totp: TotpService,
  ) {}

  async login(
    dto: AdminLoginDto,
    ctx: { userAgent?: string; ipAddress?: string },
  ): Promise<TokensDto & { admin: { id: string; email: string; role: string; permissions: string[] } }> {
    const admin = await this.prisma.admin.findUnique({
      where: { email: dto.email },
      include: { permissions: { include: { permission: true } } },
    });
    if (!admin) throw new UnauthorizedException('Credenciales inválidas');
    if (admin.deletedAt || !admin.isActive) throw new UnauthorizedException('Admin desactivado');

    if (admin.lockedUntil && admin.lockedUntil > new Date()) {
      throw new UnauthorizedException(
        `Cuenta bloqueada. Reintenta tras ${admin.lockedUntil.toISOString()}`,
      );
    }

    const ok = await this.passwords.verify(admin.passwordHash, dto.password);
    if (!ok) {
      await this.handleFailedAttempt(admin);
      throw new UnauthorizedException('Credenciales inválidas');
    }

    if (admin.totpEnabled) {
      if (!dto.totp) throw new UnauthorizedException('Código 2FA requerido');
      if (!admin.totpSecretEnc) {
        throw new UnauthorizedException('Configuración 2FA inconsistente — contacta soporte');
      }
      const result = await this.totp.verifyForLogin(admin.id, admin.totpSecretEnc, dto.totp);
      if (!result.valid) {
        await this.handleFailedAttempt(admin);
        throw new UnauthorizedException('Código 2FA inválido');
      }
      if (result.usedBackupCode) {
        this.logger.warn(
          `Admin ${admin.email} usó backup code 2FA — quedan ${result.remainingBackupCodes}`,
        );
      }
    }

    await this.prisma.admin.update({
      where: { id: admin.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        lastLoginIp: ctx.ipAddress,
      },
    });

    const permissionCodes = admin.permissions.map((ap) => ap.permission.code);
    const tokens = await this.tokens.issueTokens({
      actorId: admin.id,
      kind: 'admin',
      roles: [admin.role],
      permissions: permissionCodes,
      userAgent: ctx.userAgent,
      ipAddress: ctx.ipAddress,
    });

    this.logger.log(`Login admin: ${admin.email} (rol ${admin.role})`);
    return {
      ...tokens,
      admin: {
        id: admin.id,
        email: admin.email,
        role: admin.role,
        permissions: permissionCodes,
      },
    };
  }

  private async handleFailedAttempt(admin: Admin): Promise<void> {
    const failed = admin.failedLoginCount + 1;
    const lockedUntil =
      failed >= AdminAuthService.MAX_FAILED
        ? new Date(Date.now() + AdminAuthService.LOCK_MINUTES * 60_000)
        : null;
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: { failedLoginCount: failed, lockedUntil },
    });
  }

}

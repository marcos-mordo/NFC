import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { authenticator } from 'otplib';
import * as qrcode from 'qrcode';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { CryptoService } from '@/shared/crypto/crypto.service';
import { AppConfig } from '@/config/app.config';

/**
 * Servicio TOTP (RFC 6238) para 2FA de administradores.
 *
 * Seguridad reforzada:
 *  - **`totpSecret` cifrado at-rest** con AES-256-GCM (AAD `totp-secret-v1`).
 *    El plaintext sólo vive en memoria mientras se verifica un código.
 *  - **Backup codes** (10 unidades) generados al activar 2FA. Permiten recuperar
 *    acceso si el admin pierde el dispositivo Authenticator. sha256 en BD;
 *    plaintext mostrado UNA VEZ.
 *  - **Anti-replay** en memoria — el mismo código no se acepta dos veces en
 *    el mismo step de 30s.
 *  - Ventana de tolerancia ±1 step (30s) para clock skew.
 */
@Injectable()
export class TotpService {
  private readonly logger = new Logger(TotpService.name);
  private readonly recentlyUsed = new Map<string, number>();
  private static readonly TOTP_AAD = 'totp-secret-v1';
  private static readonly BACKUP_CODES_COUNT = 10;
  private static readonly BACKUP_CODE_BYTES = 5;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly crypto: CryptoService,
  ) {
    authenticator.options = { window: 1, step: 30 };
  }

  async setup(adminId: string): Promise<{ otpauthUrl: string; qrDataUrl: string; secret: string }> {
    const admin = await this.prisma.admin.findUnique({ where: { id: adminId } });
    if (!admin) throw new NotFoundException('Admin no encontrado');
    if (admin.totpEnabled) {
      throw new BadRequestException('2FA ya está activado — desactívalo primero para regenerar');
    }

    const secret = authenticator.generateSecret();
    const issuer = this.config.get('TOTP_ISSUER');
    const otpauthUrl = authenticator.keyuri(admin.email, issuer, secret);
    const qrDataUrl = await qrcode.toDataURL(otpauthUrl);

    // Cifrar antes de persistir — el plaintext NUNCA llega a la BD.
    const encrypted = this.crypto.encrypt(secret, TotpService.TOTP_AAD);
    await this.prisma.admin.update({
      where: { id: adminId },
      data: { totpSecretEnc: encrypted, totpEnabled: false },
    });

    return { otpauthUrl, qrDataUrl, secret };
  }

  /**
   * Activa 2FA tras verificar el primer código. Genera y devuelve los backup
   * codes en plaintext UNA SOLA VEZ — el admin debe guardarlos en sitio seguro.
   */
  async enable(adminId: string, code: string): Promise<{ backupCodes: string[] }> {
    const admin = await this.prisma.admin.findUnique({ where: { id: adminId } });
    if (!admin?.totpSecretEnc) {
      throw new BadRequestException('Debes llamar a /setup primero');
    }
    if (admin.totpEnabled) {
      throw new BadRequestException('2FA ya está activado');
    }
    const secret = this.crypto.decrypt(admin.totpSecretEnc, TotpService.TOTP_AAD);
    if (!authenticator.verify({ token: code, secret })) {
      throw new BadRequestException('Código TOTP inválido');
    }

    const { plain, rows } = this._buildBackupCodes(adminId);

    await this.prisma.runInTransaction(async (tx) => {
      await tx.admin.update({
        where: { id: adminId },
        data: { totpEnabled: true },
      });
      await tx.totpBackupCode.deleteMany({ where: { adminId } });
      await tx.totpBackupCode.createMany({ data: rows });
    });

    return { backupCodes: plain };
  }

  /**
   * Regenera los backup codes (admin ya logueado con TOTP válido).
   * Invalida los anteriores.
   */
  async regenerateBackupCodes(
    adminId: string,
    totpCode: string,
  ): Promise<{ backupCodes: string[] }> {
    const admin = await this.prisma.admin.findUnique({ where: { id: adminId } });
    if (!admin?.totpEnabled || !admin.totpSecretEnc) {
      throw new BadRequestException('2FA no está activo');
    }
    const secret = this.crypto.decrypt(admin.totpSecretEnc, TotpService.TOTP_AAD);
    if (!authenticator.verify({ token: totpCode, secret })) {
      throw new BadRequestException('Código TOTP inválido — no se regeneran códigos');
    }

    const { plain, rows } = this._buildBackupCodes(adminId);

    await this.prisma.runInTransaction(async (tx) => {
      await tx.totpBackupCode.deleteMany({ where: { adminId } });
      await tx.totpBackupCode.createMany({ data: rows });
    });

    return { backupCodes: plain };
  }

  async disable(adminId: string, code: string): Promise<void> {
    const admin = await this.prisma.admin.findUnique({ where: { id: adminId } });
    if (!admin || !admin.totpEnabled || !admin.totpSecretEnc) {
      throw new BadRequestException('2FA no está activado');
    }
    const secret = this.crypto.decrypt(admin.totpSecretEnc, TotpService.TOTP_AAD);
    if (!authenticator.verify({ token: code, secret })) {
      throw new BadRequestException('Código TOTP inválido — desactivación denegada');
    }
    await this.prisma.runInTransaction(async (tx) => {
      await tx.admin.update({
        where: { id: adminId },
        data: { totpEnabled: false, totpSecretEnc: null },
      });
      await tx.totpBackupCode.deleteMany({ where: { adminId } });
    });
  }

  /**
   * Verifica un código TOTP en el contexto de login. Acepta también backup codes
   * (formato `XXXX-XXXX`). Anti-replay para TOTP normal.
   *
   * Devuelve `{ valid, usedBackupCode, remainingBackupCodes? }` para que el caller
   * pueda informar al admin si está consumiendo backup ("te quedan N códigos").
   */
  async verifyForLogin(
    adminId: string,
    totpSecretEnc: string,
    code: string,
  ): Promise<{ valid: boolean; usedBackupCode: boolean; remainingBackupCodes?: number }> {
    // Caso 1: TOTP de 6 dígitos
    if (/^\d{6}$/.test(code)) {
      try {
        const secret = this.crypto.decrypt(totpSecretEnc, TotpService.TOTP_AAD);
        if (!authenticator.verify({ token: code, secret })) {
          return { valid: false, usedBackupCode: false };
        }
        if (this._isReplay(adminId)) {
          return { valid: false, usedBackupCode: false };
        }
        return { valid: true, usedBackupCode: false };
      } catch (err) {
        this.logger.error('Fallo descifrando totpSecret', err);
        return { valid: false, usedBackupCode: false };
      }
    }

    // Caso 2: backup code XXXX-XXXX
    const normalized = code.toUpperCase().trim();
    if (/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalized)) {
      const hash = this.crypto.sha256(normalized);
      const found = await this.prisma.totpBackupCode.findUnique({ where: { codeHash: hash } });
      if (!found || found.adminId !== adminId || found.usedAt) {
        return { valid: false, usedBackupCode: false };
      }
      await this.prisma.totpBackupCode.update({
        where: { id: found.id },
        data: { usedAt: new Date() },
      });
      const remaining = await this.prisma.totpBackupCode.count({
        where: { adminId, usedAt: null },
      });
      return { valid: true, usedBackupCode: true, remainingBackupCodes: remaining };
    }

    return { valid: false, usedBackupCode: false };
  }

  // ---- helpers ----

  /**
   * Genera N backup codes con formato visual `XXXX-XXXX` y devuelve plain + rows
   * listos para insertar en BD.
   */
  private _buildBackupCodes(adminId: string): {
    plain: string[];
    rows: { adminId: string; codeHash: string }[];
  } {
    const plain: string[] = [];
    const rows: { adminId: string; codeHash: string }[] = [];
    for (let i = 0; i < TotpService.BACKUP_CODES_COUNT; i++) {
      const raw = this.crypto.randomToken(TotpService.BACKUP_CODE_BYTES);
      const pretty = raw
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .substring(0, 8)
        .replace(/^(.{4})(.{4}).*/, '$1-$2');
      plain.push(pretty);
      rows.push({ adminId, codeHash: this.crypto.sha256(pretty) });
    }
    return { plain, rows };
  }

  private _isReplay(adminId: string): boolean {
    const lastUsed = this.recentlyUsed.get(adminId);
    const now = Date.now();
    if (lastUsed && now - lastUsed < 30_000) return true;
    this.recentlyUsed.set(adminId, now);
    if (this.recentlyUsed.size > 1000) {
      for (const [k, v] of this.recentlyUsed) {
        if (now - v > 60_000) this.recentlyUsed.delete(k);
      }
    }
    return false;
  }
}

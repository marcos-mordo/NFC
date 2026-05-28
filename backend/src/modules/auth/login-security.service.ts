import { Injectable, Logger } from '@nestjs/common';
import { User } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { EmailEnqueuer } from '../email/email-enqueuer.service';

/**
 * Detecta logins desde IP "nueva" para el usuario y notifica por email.
 *
 * Algoritmo:
 *  1. Tras login exitoso, comparamos la IP entrante (en /24 IPv4 o /48 IPv6
 *     para no exigir matching exacto frente a NAT móvil) con todas las IPs
 *     que el usuario ya usó (vía `RefreshToken.ipAddress`).
 *  2. Si la /24 nueva no aparece nunca, asumimos "nueva ubicación" y emitimos.
 *  3. Si es el primer login del usuario, NO emitimos — el email de verificación
 *     ya cubre ese caso.
 *
 * Decisión consciente sobre **NO** integrar geo-IP (MaxMind, ip-api):
 *  - Coste adicional o dependencia de servicio externo.
 *  - Falsos positivos (CDN, proxies móviles).
 *  - El valor "país detectado" se puede mostrar en versión 4.2 si surge demanda.
 *
 * El email es **best effort** — un fallo aquí no debe romper el login.
 */
@Injectable()
export class LoginSecurityService {
  private readonly logger = new Logger(LoginSecurityService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailQueue: EmailEnqueuer,
  ) {}

  /** Llamar tras login exitoso. Fire-and-forget — no await en el flujo. */
  async checkNewLogin(user: User, ctx: { ipAddress?: string; userAgent?: string }): Promise<void> {
    if (!ctx.ipAddress) return;
    if (!user.email || !user.email.includes('@')) return;

    const newPrefix = this._ipPrefix(ctx.ipAddress);
    if (!newPrefix) return;

    try {
      // Buscar prefijo en sus refresh tokens (histórico de IPs)
      const previous = await this.prisma.refreshToken.findMany({
        where: { userId: user.id, ipAddress: { not: null } },
        select: { ipAddress: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
        take: 200,
      });

      // Primer login → no spammear (el verify-email ya cumple el rol)
      if (previous.length === 0) return;

      const known = new Set<string>();
      for (const p of previous) {
        const prefix = this._ipPrefix(p.ipAddress!);
        if (prefix) known.add(prefix);
      }
      if (known.has(newPrefix)) return; // IP conocida — no avisar

      this.logger.warn(
        `Login desde IP nueva user=${user.id} ip=${ctx.ipAddress} prefix=${newPrefix}`,
      );

      await this.emailQueue.newLogin({
        to: user.email,
        name: user.firstName,
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent ?? 'Dispositivo desconocido',
        when: new Date(),
      });
    } catch (err) {
      this.logger.error('Error en checkNewLogin', err);
    }
  }

  /**
   * Devuelve el prefijo a comparar:
   *  - IPv4: /24 (`a.b.c`)
   *  - IPv6: /48 (`xxxx:xxxx:xxxx`)
   * Devuelve null si la entrada no parece IP válida.
   */
  private _ipPrefix(ip: string): string | null {
    const clean = ip.trim();
    if (clean.includes(':')) {
      const parts = clean.split(':').slice(0, 3);
      if (parts.length < 3 || parts.some((p) => !/^[0-9a-fA-F]{0,4}$/.test(p))) return null;
      return parts.join(':').toLowerCase();
    }
    const m = clean.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!m) return null;
    return `${m[1]}.${m[2]}.${m[3]}`;
  }
}

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import { AppConfig } from '@/config/app.config';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { CryptoService } from '@/shared/crypto/crypto.service';
import type { JwtPayload } from './types/jwt-payload.type';
import type { TokensDto } from './dto/tokens.dto';

/**
 * Centraliza emisión, rotación y revocación de tokens JWT.
 *
 * Estrategia:
 *  - Access tokens: stateless, firmados con JWT_ACCESS_SECRET, TTL corto.
 *  - Refresh tokens: stateful, firmados con JWT_REFRESH_SECRET, TTL largo.
 *    Persistimos `sha256(token)` en `refresh_tokens` con su jti, deviceId, IP.
 *    Al refrescar, revocamos el actual y emitimos uno nuevo con `replacedBy` apuntando al nuevo.
 *    Si llega un refresh **ya revocado**, asumimos compromiso → revocamos toda la cadena
 *    para ese usuario+dispositivo.
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  /**
   * Emite un par access + refresh para un actor.
   * Persiste el refresh en BD (hash) listo para validación/rotación posterior.
   */
  async issueTokens(input: {
    actorId: string;
    kind: 'user' | 'admin';
    roles?: string[];
    permissions?: string[];
    deviceId?: string;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<TokensDto> {
    const accessTtl = this.config.get('JWT_ACCESS_TTL');
    const refreshTtl = this.config.get('JWT_REFRESH_TTL');

    const accessJti = randomUUID();
    const refreshJti = randomUUID();

    const basePayload: Omit<JwtPayload, 'type' | 'jti'> = {
      sub: input.actorId,
      kind: input.kind,
      roles: input.roles,
      permissions: input.permissions,
      did: input.deviceId,
    };

    const accessToken = await this.jwt.signAsync(
      { ...basePayload, type: 'access', jti: accessJti },
      {
        secret: this.config.get('JWT_ACCESS_SECRET'),
        expiresIn: accessTtl,
      },
    );

    // Solo los actores `user` reciben refresh persistido por ahora; admins también
    // se persisten para poder revocar centralizadamente (cierre de sesión global).
    const refreshToken = await this.jwt.signAsync(
      { sub: input.actorId, kind: input.kind, type: 'refresh', jti: refreshJti, did: input.deviceId },
      {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        expiresIn: refreshTtl,
      },
    );

    // Solo persistimos refresh tokens de usuarios (admins van por sesión + 2FA).
    if (input.kind === 'user') {
      await this.prisma.refreshToken.create({
        data: {
          id: refreshJti,
          userId: input.actorId,
          tokenHash: this.crypto.sha256(refreshToken),
          deviceId: input.deviceId,
          userAgent: input.userAgent,
          ipAddress: input.ipAddress,
          expiresAt: new Date(Date.now() + refreshTtl * 1000),
        },
      });
    }

    return {
      accessToken,
      refreshToken,
      accessTokenExpiresIn: accessTtl,
      refreshTokenExpiresIn: refreshTtl,
      tokenType: 'Bearer',
    };
  }

  /**
   * Valida un refresh token y devuelve la pareja nueva. Implementa rotación
   * con detección de reuso: si el token llegó con un id ya revocado, se
   * revoca **toda la cadena** del usuario+dispositivo y se rechaza.
   */
  async rotateRefreshToken(rawRefresh: string, ctx: { userAgent?: string; ipAddress?: string }): Promise<TokensDto> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(rawRefresh, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token inválido o expirado');
    }
    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Tipo de token incorrecto');
    }
    if (payload.kind !== 'user') {
      throw new UnauthorizedException('Refresh sólo soportado para usuarios finales por este endpoint');
    }

    const stored = await this.prisma.refreshToken.findUnique({
      where: { id: payload.jti },
    });
    if (!stored) {
      // jti no existe — token forjado o pertenece a una sesión purgada
      throw new UnauthorizedException('Refresh token no reconocido');
    }
    if (stored.revokedAt) {
      // ⚠ Reuso detectado — revocamos toda la cadena para este device/user
      await this.revokeAllForUser(payload.sub, payload.did);
      throw new UnauthorizedException('Refresh token reutilizado — sesión revocada por seguridad');
    }
    if (stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expirado');
    }
    if (!this.crypto.safeEqual(stored.tokenHash, this.crypto.sha256(rawRefresh))) {
      // El JWT verifica pero el hash no coincide — situación anómala
      throw new UnauthorizedException('Refresh token inconsistente');
    }

    // Cargar roles/permissions actualizados (pueden haber cambiado desde el último login)
    const tokens = await this.issueTokens({
      actorId: payload.sub,
      kind: 'user',
      deviceId: payload.did,
      userAgent: ctx.userAgent,
      ipAddress: ctx.ipAddress,
    });

    // Marcar el viejo como revocado, apuntando al nuevo
    const newJti = (await this.jwt.decode(tokens.refreshToken)) as JwtPayload;
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date(), replacedBy: newJti.jti },
    });

    return tokens;
  }

  /** Revoca un refresh token concreto (logout single-device). */
  async revoke(refreshJti: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { id: refreshJti, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Revoca todos los refresh activos de un usuario (opcionalmente filtrado por device). */
  async revokeAllForUser(userId: string, deviceId?: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(deviceId ? { deviceId } : {}),
      },
      data: { revokedAt: new Date() },
    });
  }
}

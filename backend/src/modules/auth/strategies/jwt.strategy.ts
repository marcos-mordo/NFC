import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppConfig } from '@/config/app.config';
import { PrismaService } from '@/shared/prisma/prisma.service';
import type { JwtPayload, AuthenticatedActor } from '../types/jwt-payload.type';

/**
 * Estrategia JWT para access tokens. Convierte el payload validado en
 * un `AuthenticatedActor` que el resto de la app consume vía `@CurrentUser`.
 *
 * Recargamos roles/permissions desde BD si el actor es admin: así un cambio
 * de permisos surte efecto inmediato al siguiente request (no esperamos
 * a que caduque el access token).
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: AppConfig,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedActor> {
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Tipo de token inválido');
    }

    if (payload.kind === 'admin') {
      const admin = await this.prisma.admin.findUnique({
        where: { id: payload.sub },
        include: { permissions: { include: { permission: true } } },
      });
      if (!admin || !admin.isActive || admin.deletedAt) {
        throw new UnauthorizedException('Administrador inactivo o eliminado');
      }
      return {
        id: admin.id,
        kind: 'admin',
        email: admin.email,
        roles: [admin.role],
        permissions: admin.permissions.map((ap) => ap.permission.code),
        jti: payload.jti,
      };
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.status === 'DELETED' || user.deletedAt) {
      throw new UnauthorizedException('Usuario no disponible');
    }
    if (user.status === 'SUSPENDED') {
      throw new UnauthorizedException('Cuenta suspendida');
    }
    return {
      id: user.id,
      kind: 'user',
      email: user.email,
      roles: [],
      permissions: [],
      jti: payload.jti,
    };
  }
}

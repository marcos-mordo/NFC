import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AdminRole } from '@prisma/client';
import { ROLES_KEY } from '../decorators/roles.decorator';
import type { AuthenticatedActor } from '../types/jwt-payload.type';

/**
 * Comprueba que el actor sea admin con uno de los roles requeridos.
 * Usuarios finales nunca pasan; los admins SUPER_ADMIN siempre pasan.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<AdminRole[] | undefined>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = ctx.switchToHttp().getRequest<{ user?: AuthenticatedActor }>();
    const user = req.user;
    if (!user || user.kind !== 'admin') {
      throw new ForbiddenException('Recurso restringido a administradores');
    }
    if (user.roles.includes('SUPER_ADMIN')) return true;
    if (!required.some((r) => user.roles.includes(r))) {
      throw new ForbiddenException(`Rol insuficiente. Requiere uno de: ${required.join(', ')}`);
    }
    return true;
  }
}

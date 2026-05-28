import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import type { AuthenticatedActor } from '../types/jwt-payload.type';

/**
 * Comprueba que el actor admin tenga TODOS los permisos requeridos.
 * SUPER_ADMIN bypassa siempre.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[] | undefined>(PERMISSIONS_KEY, [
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
    const missing = required.filter((code) => !user.permissions.includes(code));
    if (missing.length) {
      throw new ForbiddenException(`Faltan permisos: ${missing.join(', ')}`);
    }
    return true;
  }
}

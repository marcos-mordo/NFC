import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedActor } from '../types/jwt-payload.type';

/**
 * Inyecta el actor autenticado actual en un handler.
 *
 * Uso:
 *   @Get('me')
 *   me(@CurrentUser() user: AuthenticatedActor) { ... }
 *
 * Acepta un campo opcional para extraer una propiedad concreta:
 *   @CurrentUser('id') userId: string
 */
export const CurrentUser = createParamDecorator(
  <K extends keyof AuthenticatedActor>(
    field: K | undefined,
    ctx: ExecutionContext,
  ): AuthenticatedActor | AuthenticatedActor[K] | undefined => {
    const req = ctx.switchToHttp().getRequest<{ user?: AuthenticatedActor }>();
    if (!req.user) return undefined;
    return field ? req.user[field] : req.user;
  },
);

import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Validator } from '@prisma/client';

/**
 * Inyecta el [Validator] autenticado en un handler. Requiere [ValidatorAuthGuard]
 * activo en el controlador / endpoint.
 */
export const CurrentValidator = createParamDecorator(
  (_, ctx: ExecutionContext): Validator => {
    return ctx.switchToHttp().getRequest<{ validator: Validator }>().validator;
  },
);

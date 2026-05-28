import { SetMetadata } from '@nestjs/common';
import type { AdminRole } from '@prisma/client';

/**
 * Restringe un handler a uno o más roles de administrador.
 * El `RolesGuard` lee este metadata y deniega si el actor no tiene rol válido.
 *
 * Sólo aplica a actores con `kind === 'admin'`. Usuarios finales nunca pasan.
 *
 * Uso:
 *   @Roles('SUPER_ADMIN', 'ADMIN')
 *   @Delete(':id')
 *   remove(...) {}
 */
export const ROLES_KEY = 'roles';
export const Roles = (...roles: AdminRole[]) => SetMetadata(ROLES_KEY, roles);

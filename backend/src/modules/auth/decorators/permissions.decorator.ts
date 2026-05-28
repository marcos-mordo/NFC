import { SetMetadata } from '@nestjs/common';

/**
 * Restringe un handler a actores con todos los permisos listados.
 * Más granular que `@Roles` — los permisos vienen de la tabla `admin_permissions`.
 *
 * Uso:
 *   @Permissions('cards:block')
 *   @Post(':id/block')
 *   block(...) {}
 */
export const PERMISSIONS_KEY = 'permissions';
export const Permissions = (...codes: string[]) => SetMetadata(PERMISSIONS_KEY, codes);

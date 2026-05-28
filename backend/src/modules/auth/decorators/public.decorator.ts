import { SetMetadata } from '@nestjs/common';

/**
 * Marca un controlador o handler como público (sin auth).
 * El `JwtAuthGuard` global comprueba este metadata y skip-ea la validación.
 *
 * Uso:
 *   @Public()
 *   @Post('login')
 *   login() { ... }
 */
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

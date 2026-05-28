/**
 * Payload de los JWT emitidos por el backend.
 *
 * Hay dos tipos de tokens en circulación:
 *  - `access`  → corta vida (15 min por defecto). Va en cada request en `Authorization: Bearer`.
 *  - `refresh` → larga vida (30 días). Se almacena como `tokenHash` (sha256) en BD
 *                con rotación: al usarse, se revoca y se emite uno nuevo. Si llega
 *                un refresh ya revocado, asumimos compromiso y revocamos toda la cadena.
 *
 * Campos:
 *  - `sub` (subject)  → id del usuario o admin
 *  - `kind`           → 'user' o 'admin' (los admins tienen su propio store y RBAC)
 *  - `type`           → 'access' o 'refresh'
 *  - `roles`          → roles del actor (vacío para usuarios finales; rol único para admins)
 *  - `permissions`    → códigos de permiso resueltos (sólo admins)
 *  - `jti`            → id único del token. Para refresh, coincide con `RefreshToken.id`.
 *  - `did`            → device id opcional para binding del refresh a dispositivo
 */
export interface JwtPayload {
  sub: string;
  kind: 'user' | 'admin';
  type: 'access' | 'refresh';
  roles?: string[];
  permissions?: string[];
  jti: string;
  did?: string;
  iat?: number;
  exp?: number;
}

/**
 * Información mínima que el guard JWT adjunta a `req.user` tras autenticar.
 * Los controladores la consumen vía `@CurrentUser()`.
 */
export interface AuthenticatedActor {
  id: string;
  kind: 'user' | 'admin';
  email?: string;
  roles: string[];
  permissions: string[];
  jti: string;
}

# Seguridad — NFC Transporte

Documento vivo. Toda decisión de seguridad relevante se registra aquí y en `audit_logs` cuando se aplica.

## Modelo de amenazas (resumen)

| Activo                       | Amenaza principal                          | Mitigación |
|-----------------------------|--------------------------------------------|------------|
| Credenciales de usuario     | Credential stuffing, brute force          | argon2id + lockout (10 fallos / 15 min), throttler global + por endpoint |
| Tokens de sesión            | Robo XSS / device pwned                    | Access TTL 15min, refresh con rotación + detección de reuso |
| Saldo                       | Doble cobro, race conditions               | Idempotency keys + optimistic locking + transacciones atómicas |
| Tarjeta virtual (HCE / QR)  | Replay del token, clonación                | AES-256-GCM + TTL corto + rotación + binding al device fingerprint |
| Tarjeta física              | Clonación de UID                           | El UID solo identifica; el saldo y RBAC viven en backend. Antifraude marca solapamientos imposibles |
| Webhook de pagos            | Falsificación de eventos                   | Firma HMAC verificada con `STRIPE_WEBHOOK_SECRET` sobre body crudo |
| Datos personales (RGPD)     | Exposición / acceso indebido               | Pseudonimización en logs (redact en pino), soft-delete + anonimización, auditoría obligatoria |
| Panel admin                 | Toma de control                            | Login separado + 2FA TOTP opcional + RBAC granular + auditoría de todas las acciones |

## Política de contraseñas

- Mínimo 10 caracteres.
- Regex en `RegisterDto`: mayúscula + minúscula + dígito + símbolo.
- Hash con argon2id (memoryCost 64 MiB, timeCost 3, parallelism 1).
- Re-hash transparente cuando se eleven parámetros (sin invalidar hashes antiguos).
- Cambio de password revoca todos los refresh tokens del usuario.

## Tokens JWT

| Tipo    | TTL    | Secreto                    | Almacenamiento |
|---------|--------|----------------------------|----------------|
| Access  | 15 min | `JWT_ACCESS_SECRET`        | Stateless      |
| Refresh | 30 días | `JWT_REFRESH_SECRET`       | Hash sha256 en `refresh_tokens` + jti |

**Rotación de refresh:** cada uso emite uno nuevo y revoca el actual (`replacedBy = nuevoJti`). Si llega un refresh ya revocado → asumimos cuenta comprometida y revocamos toda la cadena del usuario+dispositivo (función `revokeAllForUser`).

**Bind a dispositivo:** los refresh tokens se asocian al `deviceId` (UUID generado por la app, persistido). Permite revocar selectivamente "este dispositivo" sin afectar otros.

## Cifrado de tarjetas virtuales

- Algoritmo: AES-256-GCM con AAD `virtual-card-v1`.
- Clave: `VIRTUAL_CARD_ENCRYPTION_KEY` (32 bytes en base64). En producción → KMS rotativo (AWS KMS / Vault).
- Cada token incluye: virtualCardId, cardId, userId, rotation, exp, deviceFingerprint truncado (binding).
- TTL configurable (`VIRTUAL_CARD_TOKEN_TTL`, default 300s).
- Validación rechaza si: descifrado falla / exp pasada / rotation no coincide / hash no coincide / virtualCard revocada.

## Rate limiting

- Throttler global: 100 req / 60s por IP (configurable).
- `/auth/login`: 10 req / 60s.
- `/admin/auth/login`: 5 req / 60s.
- `/auth/refresh`: 30 req / 60s.
- Bloqueo de cuenta tras 10 fallos consecutivos durante 15 min.

## HTTPS y cabeceras

- TLS terminado en ALB / Nginx en producción. En dev, HTTP local.
- Helmet activo en todas las respuestas: HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy.
- CORS estricto: solo orígenes en `CORS_ORIGINS`.

## Auditoría

- Tabla `audit_logs` append-only.
- Decorator `@Audit({ action, resource })` + `AuditInterceptor` registra automáticamente.
- Acciones obligatorias:
  - Login/logout admin
  - Bloqueo/desbloqueo de tarjeta
  - Recarga manual
  - Reembolso
  - Suspensión de usuario
  - Borrado RGPD
  - Cambios de permisos

## RGPD

- Consentimiento expreso al registro (`acceptedTermsAt`, `acceptedPrivacyAt`).
- Soft-delete: `DELETE /users/me` marca `deletedAt`, anonimiza email/phone/DNI/pushToken, revoca sesiones.
- Retención mínima por contabilidad: 7 años para transacciones. Datos personales se anonimizan tras N días configurables (worker fase 2).
- Pseudonimización en logs: pino redacta `password`, `passwordHash`, `refreshToken`, cookies, Authorization.
- Derecho de portabilidad: endpoint `GET /users/me/export` (fase 2) devolverá JSON con todos los datos del usuario.

## Webhooks

- `/api/v1/payments/webhook` requiere firma HMAC válida (`STRIPE_WEBHOOK_SECRET`).
- Body crudo preservado en `req.rawBody` mediante `verify` del bodyParser.
- Idempotencia: si la transacción ya está COMPLETED, el webhook duplicado se ignora silenciosamente.

## 2FA TOTP (admins)

Activación:
1. `POST /v1/admin/2fa/setup` → devuelve `{ otpauthUrl, qrDataUrl, secret }`. Mostrar el `qrDataUrl` (data URL PNG) al admin para que lo escanee con Google Authenticator / Authy / 1Password.
2. `POST /v1/admin/2fa/enable { code }` → verifica el código y persiste `totpEnabled=true`.
3. A partir del siguiente login, `AdminLoginDto.totp` es obligatorio.

Desactivación: `POST /v1/admin/2fa/disable { code }` (requiere código válido).

Anti-replay: `TotpService.verifyForLogin` rechaza el mismo código si llega en < 30s desde su última aceptación.

**Backup codes (Fase 4.1):** al enable se generan 10 códigos `XXXX-XXXX`
plaintext mostrados UNA VEZ. sha256 en BD. Cada código de un solo uso.
Regenerables vía `/admin/2fa/backup-codes/regenerate`.

**Cifrado at-rest del totpSecret (Fase 4.1):** AES-256-GCM con AAD `totp-secret-v1`.
El plaintext sólo vive en memoria al verificar — la columna `admins.totpSecretEnc`
es ciphertext.

## Verificación de email + recuperación de contraseña

- Token: 32 bytes base64url, **plaintext solo viaja por email**.
- En BD se persiste `sha256(plaintext)` con índice UNIQUE — el plaintext nunca queda almacenado.
- Un solo uso: `consumedAt` se marca al consumir.
- Reset de password: revoca todas las sesiones activas del usuario.
- `password/forgot` siempre devuelve 204 (no revela si el email existe — anti-enumeration).
- TTL configurable: `EMAIL_VERIFICATION_TTL` (24h default), `PASSWORD_RESET_TTL` (1h default).

## HIBP password breach check (Fase 4.1)

Al register y al reset de contraseña, comprobamos el password contra la API
de Have I Been Pwned (Pwned Passwords) usando **k-anonymity**: enviamos solo
los primeros 5 chars del SHA-1; comparamos sufijo localmente. El password
**nunca sale en claro**.

- Passwords vistas en > 100 000 breaches → BLOQUEADAS.
- Errores de red → fallback permisivo + log warning.

## Login notification (Fase 4.1)

`LoginSecurityService.checkNewLogin` compara la IP entrante (prefijo /24 IPv4
o /48 IPv6) con las IPs que el usuario ya usó. Si no aparece, envía email
"Nuevo inicio de sesión detectado" con fecha + IP + user-agent.

- Fire-and-forget: un fallo no bloquea el login.
- No envía email en primer login (verify-email ya cubre ese caso).
- No depende de geo-IP externa (decisión consciente — coste y FP en NAT móvil).

## Cert pinning móvil (Fase 4.1)

Las apps Flutter (mobile + validator) usan Dio con `HttpClientAdapter` que
valida sha256 del cert del servidor contra una lista de pins embebidos
en build (`--dart-define=CERT_PINS=pin1,pin2`).

- Lista de pins → soporta rotación sin downtime.
- Desactivable en dev (`--dart-define=DISABLE_CERT_PIN=true`).

## Roadmap de seguridad

- [x] **2FA TOTP completo para admins** (otplib + anti-replay)
- [x] **Verificación email + reset contraseña** sin enumeration
- [x] **Cifrado en reposo del `totpSecret`** (AES-256-GCM con AAD)
- [x] **Backup codes 2FA** (10 unidades, sha256 en BD)
- [x] **HIBP password breach check** (k-anonymity)
- [x] **Login notification** por email ante IP nueva
- [x] **Endpoint export RGPD** (Art. 20)
- [x] **Cert pinning móvil** con lista rotable
- [x] **Dependabot** semanal multi-ecosystem
- [ ] Worker de anonimización RGPD post-retención (4 años contables)
- [ ] KMS / Vault dedicado para `VIRTUAL_CARD_ENCRYPTION_KEY`
- [ ] Auditoría externa OWASP ASVS L2 antes de producción
- [ ] WAF (AWS WAF o Cloudflare) ante el ALB
- [ ] Detección de anomalías de viajes con ML

# DPIA — Evaluación de Impacto de Protección de Datos (RGPD)

> **Estado**: PLANTILLA. Debe completarse y firmarse antes de tratar datos
> reales de ciudadanos. Trasladarse a la DPO del Ayuntamiento para revisión
> formal.

## 1. Responsable y proveedor

| Concepto | Valor |
|---|---|
| Responsable del tratamiento | Ayuntamiento de El Puerto de Santa María |
| Encargado del tratamiento | [tu empresa SL] — proveedor tecnológico |
| Delegado Protección Datos | [a designar por el Ayto.] |
| Fecha DPIA | [fecha de firma] |
| Versión | 1.0 |

## 2. Naturaleza del tratamiento

**Finalidad**: prestación del servicio municipal de transporte urbano mediante
tarjeta NFC y app móvil, incluyendo cobro de viajes, gestión de bonos, soporte
al usuario y contabilidad.

**Base jurídica** (Art. 6 RGPD):
- Ejecución de contrato (Art. 6.1.b) — el usuario contrata el servicio al registrarse.
- Cumplimiento de obligación legal (Art. 6.1.c) — conservación contable 4 años (LGT 66/68), seguridad social.
- Misión de interés público (Art. 6.1.e) — servicio municipal de transporte.

## 3. Datos tratados

| Categoría | Campos | Sensibilidad | Retención |
|---|---|---|---|
| Identificativos | Email, nombre, apellidos, DNI (opcional), teléfono | Estándar | Vida cuenta + 4 años contables |
| Auth | passwordHash (argon2id), refresh tokens, OAuth identity | Crítica | Hasta logout / 30 días |
| Financieros | Movimientos saldo, recargas, transacciones | Confidencial | 4 años (LGT) |
| Localización | Lat/lng de boarding/alighting (opcional) | **Datos sensibles** | 12 meses, luego anonimizados |
| Comportamiento viajes | Líneas usadas, frecuencia | Estándar (anonimizable) | 12 meses identificable, después agregado |
| Incidencias | Texto libre de soporte | Variable | 3 años |
| Audit logs | IPs, user-agents, acciones admin | Estándar | 7 años (auditoría) |
| 2FA admins | TOTP secrets | Crítica | Vida cuenta admin |

## 4. Flujos de datos

```
[App móvil / Validador] → HTTPS TLS 1.3 → [ALB AWS] → [ECS Fargate VPC privada]
                                                            ↓
                                                  [RDS Postgres cifrado at-rest]
                                                  [Redis cifrado at-rest+transit]
                                                  [Secrets Manager + KMS]
                                                  [CloudWatch Logs cifrados]
```

Sin tránsito fuera de la UE (eu-west-1 Irlanda).

## 5. Análisis de riesgos

| Riesgo | Probabilidad | Impacto | Mitigación implementada |
|---|---|---|---|
| Robo de credenciales (credential stuffing) | Media | Alto | argon2id, lockout 10 fallos, rate limit |
| XSS en admin → robo de token | Baja | Alto | CSP estricto, helmet, sin innerHTML |
| Robo físico de validador | Media | Bajo | Token de servicio rotable, sin datos personales en el chip |
| Filtración por error de admin | Media | Alto | Auditoría completa, RBAC granular, 2FA admin |
| Ataque DDoS | Media | Medio | Rate limit + CloudFront + AWS Shield (futuro WAF) |
| Compromiso de Stripe webhook | Baja | Alto | Firma HMAC verificada, body crudo |
| Acceso indebido al panel admin | Baja | Crítico | 2FA TOTP + RBAC + audit logs |
| Pérdida de copia de seguridad RDS | Baja | Alto | Backups automáticos + snapshots manuales + cross-region replication (pendiente) |
| Empleado interno consulta datos sin justificación | Media | Alto | Audit log de toda acción admin + revisión periódica |

## 6. Medidas técnicas (Art. 32 RGPD)

### Cifrado

- **In transit**: TLS 1.3 obligatorio en ALB y CloudFront. HSTS preload.
- **At rest**: RDS + ElastiCache + S3 + CloudWatch Logs con AES-256 (KMS).
- **Tokens HCE/QR**: AES-256-GCM con AAD, clave en KMS rotativa.

### Pseudonimización

- Passwords nunca en claro. argon2id con cost 64 MiB.
- Tokens en logs redactados (`pino` con redaction de `password`, `Authorization`, `cookie`, `X-Validator-Token`).
- DNI tratado solo si el usuario lo proporciona; no expuesto en respuestas API.

### Control de acceso

- JWT corta vida + refresh con rotación + detección de reuso.
- RBAC granular: `SUPER_ADMIN`, `ADMIN`, `OPERATOR`, `SUPPORT`, `VIEWER`.
- 2FA TOTP obligatorio para `SUPER_ADMIN` y `ADMIN` (configurable; recomendado obligatorio).
- IAM AWS least-privilege: ECS execution role solo lee el Secret específico.

### Auditoría

- Tabla append-only `audit_logs` con todas las acciones sensibles.
- Decorator `@Audit({ action, resource })` aplicado automáticamente.
- CloudTrail AWS activo para acciones de infra.

### Borrado RGPD (Art. 17)

- Endpoint `DELETE /users/me` realiza soft-delete + anonimización inmediata:
  - `email` → `deleted-<id>@deleted.local`
  - `phone`, `dni`, `pushToken` → null
  - `passwordHash` → null
  - `status` → `DELETED`
- Datos contables (transacciones, viajes) conservados por obligación legal.
- Tras 4 años, worker programado anonimiza los registros financieros (DNI, nombre) manteniendo agregados.

### Portabilidad (Art. 20)

- TODO: endpoint `GET /users/me/export` que devuelve ZIP con CSVs de
  todos los datos del usuario (cuenta, tarjetas, transacciones, viajes,
  recargas, incidencias). Pendiente fase 4.1.

## 7. Subencargados

| Subencargado | Servicio | Ubicación | DPA firmado |
|---|---|---|---|
| AWS EMEA SARL | Hosting (cómputo, BD, CDN) | eu-west-1 Irlanda | DPA estándar AWS |
| Stripe Payments Europe Ltd. | Pasarela de pago | Irlanda + transferencia a EE.UU. con cláusulas tipo | DPA Stripe |
| Sentry (Functional Software, Inc.) | Error tracking | EE.UU. con SCC | DPA Sentry |
| Apple Inc. | Sign in with Apple | EE.UU. con SCC | Términos Apple Dev |
| Google Ireland Ltd. | Google Sign-In, Google Pay | EU + EE.UU. con SCC | Términos Google |

## 8. Derechos del interesado

Implementados o documentados:

| Derecho | Estado | Vía |
|---|---|---|
| Acceso (Art. 15) | ✅ App → Perfil → Mis datos |  |
| Rectificación (Art. 16) | ✅ App → Perfil → Editar |  |
| Borrado (Art. 17) | ✅ App → Perfil → Eliminar cuenta |  |
| Limitación (Art. 18) | ⏳ Pendiente endpoint admin |  |
| Portabilidad (Art. 20) | ⏳ Pendiente endpoint export ZIP |  |
| Oposición (Art. 21) | ⏳ Documentar política |  |
| No ser objeto de decisión automatizada (Art. 22) | ✅ No tomamos decisiones puramente automatizadas; `fraudScore` solo marca para revisión manual |  |

## 9. Consentimientos

- **Términos y privacidad**: aceptación obligatoria al registro (campos
  `acceptedTermsAt`, `acceptedPrivacyAt` en BD).
- **Cookies**: solo técnicas y de sesión, no requieren consentimiento granular.
- **Comunicaciones comerciales**: NO se envían por defecto. Si en el futuro
  hay newsletter, añadir opt-in explícito.
- **Localización**: opt-in en cada uso de `/trips/board` con geo (la app pide
  permiso runtime). El backend acepta `lat`/`lng` como opcionales — sin ellos
  el trip se registra igual, solo sin coordenadas.

## 10. Notificación de brechas

Procedimiento (Art. 33 RGPD):
1. Detección → Slack alert + email DPO en < 1h.
2. Evaluación de riesgo en < 24h por equipo seguridad + DPO.
3. Si riesgo para los derechos: notificación AEPD en < 72h.
4. Si riesgo alto: notificación a interesados sin demora indebida.
5. Registro interno de la brecha (Art. 33.5).

## 11. Periodo de revisión

Esta DPIA debe revisarse:
- Anualmente.
- Tras cualquier cambio significativo (nueva integración, nueva categoría de datos, nuevo subencargado).
- Tras cualquier brecha de seguridad.

## 12. Firmas

| Cargo | Nombre | Fecha | Firma |
|---|---|---|---|
| Responsable Ayto. | | | |
| DPO Ayto. | | | |
| CTO encargado | | | |
| Auditor externo (opcional) | | | |

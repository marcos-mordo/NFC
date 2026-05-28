import { SetMetadata } from '@nestjs/common';
import type { AuditAction } from '@prisma/client';

export interface AuditMetadata {
  action: AuditAction;
  resource: string;
  /** Extrae el resourceId del request si aplica. */
  resourceIdFrom?: 'params.id' | 'body.id' | 'response.id';
}

export const AUDIT_KEY = 'audit';

/**
 * Marca un handler para ser auditado automáticamente por `AuditInterceptor`.
 *
 * Uso:
 *   @Audit({ action: 'CARD_BLOCK', resource: 'card', resourceIdFrom: 'params.id' })
 *   @Post(':id/block')
 *   block(@Param('id') id: string) { ... }
 */
export const Audit = (meta: AuditMetadata) => SetMetadata(AUDIT_KEY, meta);

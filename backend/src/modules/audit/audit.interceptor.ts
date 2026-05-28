import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import type { Request } from 'express';
import { AuditService } from './audit.service';
import { AUDIT_KEY, AuditMetadata } from './decorators/audit.decorator';
import type { AuthenticatedActor } from '../auth/types/jwt-payload.type';

/**
 * Interceptor que aplica `@Audit({...})` automáticamente: si el handler
 * completa sin error, registra una fila en `audit_logs`. En error, no audita
 * (para evitar ruido — el error ya queda en logs estructurados).
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.get<AuditMetadata | undefined>(AUDIT_KEY, ctx.getHandler());
    if (!meta) return next.handle();

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthenticatedActor }>();
    const actor = req.user;
    const actorType: 'admin' | 'user' | 'system' = actor?.kind ?? 'system';

    return next.handle().pipe(
      tap((response: unknown) => {
        const resourceId = this.extractId(meta.resourceIdFrom, req, response);
        void this.audit.log({
          actorType,
          actorId: actor?.id,
          adminId: actor?.kind === 'admin' ? actor.id : undefined,
          action: meta.action,
          resource: meta.resource,
          resourceId,
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
        });
      }),
    );
  }

  private extractId(
    from: AuditMetadata['resourceIdFrom'],
    req: Request,
    response: unknown,
  ): string | undefined {
    if (!from) return undefined;
    if (from === 'params.id') return (req.params as Record<string, string>).id;
    if (from === 'body.id') return (req.body as { id?: string }).id;
    if (from === 'response.id') return (response as { id?: string })?.id;
    return undefined;
  }
}

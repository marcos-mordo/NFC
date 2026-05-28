import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { CryptoService } from '@/shared/crypto/crypto.service';

/**
 * Guard que autentica un Validator (terminal físico del bus) mediante token
 * de servicio en cabecera `X-Validator-Token`.
 *
 * Diferencias con el JWT de usuario:
 *  - **No es JWT**: token opaco de 32 bytes random. La autenticación es por
 *    `sha256(token) == validators.serviceTokenHash` (comparación segura).
 *  - **No caduca**: el operador rota explícitamente el token vía panel admin.
 *  - **Largo TTL**: pensado para terminales fijos sin login interactivo.
 *
 * Tras autenticar, inyecta el `Validator` en `req.validator` para que los
 * handlers lo usen sin repetir queries.
 */
@Injectable()
export class ValidatorAuthGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { validator?: unknown }>();
    const raw = (req.headers['x-validator-token'] as string | undefined)?.trim();
    if (!raw) throw new UnauthorizedException('Falta X-Validator-Token');

    const hash = this.crypto.sha256(raw);
    const validator = await this.prisma.validator.findUnique({
      where: { serviceTokenHash: hash },
      include: { line: true, vehicle: true },
    });
    if (!validator) throw new UnauthorizedException('Token de validador inválido');
    if (validator.status === 'DECOMMISSIONED') {
      throw new UnauthorizedException('Validador dado de baja');
    }

    // Update last seen async — no esperamos para no penalizar latencia
    this.prisma.validator
      .update({
        where: { id: validator.id },
        data: {
          lastSeenAt: new Date(),
          lastSeenIp: req.ip,
          status: validator.status === 'OFFLINE' ? 'ONLINE' : validator.status,
        },
      })
      .catch(() => {});

    req.validator = validator;
    return true;
  }
}

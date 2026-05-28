import { Injectable } from '@nestjs/common';
import { Readable } from 'stream';
import { PrismaService } from '@/shared/prisma/prisma.service';

/**
 * Generación de CSV en streaming para exports administrativos.
 *
 * Por qué streaming:
 *  - Los exports pueden ser grandes (>100k filas) y no caben en memoria.
 *  - `Readable.from(asyncIterable)` permite paginar la BD sin cargar todo.
 *  - El controller hace `pipe(res)` y la respuesta empieza a fluir inmediatamente.
 *
 * Formato CSV:
 *  - UTF-8 con BOM para que Excel respete los acentos al abrir.
 *  - Comillas dobles en todos los campos para evitar problemas con `;` y saltos.
 *  - Separador `;` (estándar español en Excel/LibreOffice).
 */
@Injectable()
export class ExportsService {
  private static readonly SEP = ';';
  private static readonly BOM = '﻿';
  private static readonly PAGE_SIZE = 500;

  constructor(private readonly prisma: PrismaService) {}

  usersCsv(): Readable {
    const headers = ['id', 'email', 'firstName', 'lastName', 'status', 'authProvider', 'createdAt'];
    return this.streamPaginated(headers, async (skip, take) => {
      const rows = await this.prisma.user.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          status: true,
          authProvider: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
        skip,
        take,
      });
      return rows.map((r) => [r.id, r.email, r.firstName, r.lastName, r.status, r.authProvider, r.createdAt.toISOString()]);
    });
  }

  cardsCsv(): Readable {
    const headers = ['id', 'type', 'status', 'uid', 'serialNumber', 'chipType', 'userId', 'userEmail', 'balanceCents', 'createdAt'];
    return this.streamPaginated(headers, async (skip, take) => {
      const rows = await this.prisma.card.findMany({
        include: {
          user: { select: { email: true } },
          balance: { select: { amountCents: true } },
        },
        orderBy: { createdAt: 'asc' },
        skip,
        take,
      });
      return rows.map((c) => [
        c.id,
        c.type,
        c.status,
        c.uid ?? '',
        c.serialNumber ?? '',
        c.chipType ?? '',
        c.userId ?? '',
        c.user?.email ?? '',
        c.balance?.amountCents ?? 0,
        c.createdAt.toISOString(),
      ]);
    });
  }

  transactionsCsv(filters: { from?: Date; to?: Date; type?: string }): Readable {
    const headers = ['id', 'type', 'status', 'amountCents', 'userId', 'cardId', 'paymentMethod', 'externalRef', 'processedAt', 'createdAt'];
    return this.streamPaginated(headers, async (skip, take) => {
      const rows = await this.prisma.transaction.findMany({
        where: {
          ...(filters.from || filters.to
            ? { createdAt: { ...(filters.from && { gte: filters.from }), ...(filters.to && { lte: filters.to }) } }
            : {}),
          ...(filters.type ? { type: filters.type as never } : {}),
        },
        orderBy: { createdAt: 'asc' },
        skip,
        take,
      });
      return rows.map((t) => [
        t.id,
        t.type,
        t.status,
        t.amountCents,
        t.userId ?? '',
        t.cardId ?? '',
        t.paymentMethod ?? '',
        t.externalRef ?? '',
        t.processedAt?.toISOString() ?? '',
        t.createdAt.toISOString(),
      ]);
    });
  }

  rechargesCsv(): Readable {
    const headers = ['id', 'userId', 'cardId', 'amountCents', 'paymentMethod', 'source', 'manualByAdminId', 'createdAt'];
    return this.streamPaginated(headers, async (skip, take) => {
      const rows = await this.prisma.rechargeHistory.findMany({
        orderBy: { createdAt: 'asc' },
        skip,
        take,
      });
      return rows.map((r) => [
        r.id,
        r.userId ?? '',
        r.cardId,
        r.amountCents,
        r.paymentMethod,
        r.source,
        r.manualByAdminId ?? '',
        r.createdAt.toISOString(),
      ]);
    });
  }

  // ----------- core: streaming paginado -----------

  private streamPaginated(
    headers: string[],
    fetchPage: (skip: number, take: number) => Promise<Array<Array<string | number>>>,
  ): Readable {
    const sep = ExportsService.SEP;
    const pageSize = ExportsService.PAGE_SIZE;

    return Readable.from(
      (async function* () {
        yield ExportsService.BOM + headers.join(sep) + '\n';
        let skip = 0;
        while (true) {
          const rows = await fetchPage(skip, pageSize);
          if (rows.length === 0) break;
          for (const row of rows) {
            yield row.map((v) => escapeCsv(v)).join(sep) + '\n';
          }
          if (rows.length < pageSize) break;
          skip += pageSize;
        }
      })(),
    );
  }
}

function escapeCsv(v: string | number): string {
  if (v === null || v === undefined) return '""';
  const s = String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

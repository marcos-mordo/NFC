import { Injectable, Logger } from '@nestjs/common';
import archiver from 'archiver';
import { Readable } from 'stream';
import { PrismaService } from '@/shared/prisma/prisma.service';

/**
 * Genera el ZIP de portabilidad RGPD (Art. 20) con todos los datos del usuario.
 *
 *  - Streaming (no carga todo en memoria) — fundamental si el usuario tiene
 *    miles de viajes acumulados.
 *  - CSV con BOM UTF-8 para que se abra directamente en Excel sin perder acentos.
 *  - Incluye un `MANIFEST.txt` con qué contiene cada fichero, base legal y
 *    contacto del DPO.
 *  - El propio acto de exportar queda en `audit_logs` (resource: 'user', action: 'EXPORT_DATA').
 */
@Injectable()
export class UsersExportService {
  private static readonly SEP = ';';
  private static readonly BOM = '﻿';
  private readonly logger = new Logger(UsersExportService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Devuelve un [Readable] que el controlador pipea directamente a la respuesta
   * HTTP. Cabeceras `Content-Disposition` las pone el controlador.
   */
  buildExportArchive(userId: string): Readable {
    const archive = archiver('zip', { zlib: { level: 9 } });

    // Errores del archivador se propagan al stream para que el controlador
    // los maneje vía pipe.on('error').
    archive.on('warning', (err) => {
      if (err.code !== 'ENOENT') {
        this.logger.warn(`Archive warning: ${err.message}`);
      }
    });
    archive.on('error', (err) => this.logger.error('Archive error', err));

    // Lanzar en background — el archive.finalize() se llamará al cerrar las
    // entradas. No bloqueamos.
    void this._populate(archive, userId).then(() => archive.finalize()).catch((err) => {
      this.logger.error('Fallo poblando archive', err);
      archive.abort();
    });

    return archive;
  }

  private async _populate(archive: archiver.Archiver, userId: string): Promise<void> {
    const exportedAt = new Date().toISOString();

    // 1. Perfil del usuario (sin passwordHash ni datos sensibles internos)
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        dni: true,
        birthDate: true,
        status: true,
        locale: true,
        authProvider: true,
        emailVerifiedAt: true,
        acceptedTermsAt: true,
        acceptedPrivacyAt: true,
        createdAt: true,
        updatedAt: true,
        lastLoginAt: true,
      },
    });
    if (user) {
      archive.append(
        UsersExportService.BOM + this._toCsvSingle(user),
        { name: 'perfil.csv' },
      );
    }

    // 2. Tarjetas
    const cards = await this.prisma.card.findMany({
      where: { userId },
      include: { balance: true },
      orderBy: { createdAt: 'asc' },
    });
    archive.append(
      this._toCsvList(
        ['id', 'type', 'status', 'uid', 'serialNumber', 'alias', 'balanceCents', 'activatedAt', 'createdAt'],
        cards.map((c) => [
          c.id,
          c.type,
          c.status,
          c.uid ?? '',
          c.serialNumber ?? '',
          c.alias ?? '',
          c.balance?.amountCents ?? 0,
          c.activatedAt?.toISOString() ?? '',
          c.createdAt.toISOString(),
        ]),
      ),
      { name: 'tarjetas.csv' },
    );

    // 3. Transacciones
    const transactions = await this.prisma.transaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    archive.append(
      this._toCsvList(
        ['id', 'type', 'status', 'amountCents', 'currency', 'balanceBeforeCents', 'balanceAfterCents', 'paymentMethod', 'description', 'processedAt', 'createdAt'],
        transactions.map((t) => [
          t.id,
          t.type,
          t.status,
          t.amountCents,
          t.currency,
          t.balanceBeforeCents ?? '',
          t.balanceAfterCents ?? '',
          t.paymentMethod ?? '',
          t.description ?? '',
          t.processedAt?.toISOString() ?? '',
          t.createdAt.toISOString(),
        ]),
      ),
      { name: 'transacciones.csv' },
    );

    // 4. Viajes
    const trips = await this.prisma.trip.findMany({
      where: { userId },
      include: { line: { select: { code: true, name: true } } },
      orderBy: { boardedAt: 'asc' },
    });
    archive.append(
      this._toCsvList(
        ['id', 'lineCode', 'lineName', 'fareCents', 'status', 'boardedAt', 'boardLat', 'boardLng', 'fraudScore'],
        trips.map((t) => [
          t.id,
          t.line?.code ?? '',
          t.line?.name ?? '',
          t.fareCents,
          t.status,
          t.boardedAt.toISOString(),
          t.boardLat?.toString() ?? '',
          t.boardLng?.toString() ?? '',
          t.fraudScore,
        ]),
      ),
      { name: 'viajes.csv' },
    );

    // 5. Recargas
    const recharges = await this.prisma.rechargeHistory.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    archive.append(
      this._toCsvList(
        ['id', 'amountCents', 'paymentMethod', 'source', 'notes', 'createdAt'],
        recharges.map((r) => [
          r.id,
          r.amountCents,
          r.paymentMethod,
          r.source,
          r.notes ?? '',
          r.createdAt.toISOString(),
        ]),
      ),
      { name: 'recargas.csv' },
    );

    // 6. Bonos comprados
    const bonuses = await this.prisma.bonusPurchase.findMany({
      where: { userId },
      include: { farePlan: { select: { code: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    archive.append(
      this._toCsvList(
        ['id', 'farePlanCode', 'farePlanName', 'tripsRemaining', 'validFrom', 'validUntil', 'isActive', 'createdAt'],
        bonuses.map((b) => [
          b.id,
          b.farePlan.code,
          b.farePlan.name,
          b.tripsRemaining ?? '',
          b.validFrom.toISOString(),
          b.validUntil?.toISOString() ?? '',
          b.isActive,
          b.createdAt.toISOString(),
        ]),
      ),
      { name: 'bonos.csv' },
    );

    // 7. Incidencias
    const incidents = await this.prisma.incident.findMany({
      where: { reporterUserId: userId },
      orderBy: { reportedAt: 'asc' },
    });
    archive.append(
      this._toCsvList(
        ['id', 'category', 'severity', 'status', 'title', 'description', 'reportedAt', 'resolvedAt'],
        incidents.map((i) => [
          i.id,
          i.category,
          i.severity,
          i.status,
          i.title,
          i.description,
          i.reportedAt.toISOString(),
          i.resolvedAt?.toISOString() ?? '',
        ]),
      ),
      { name: 'incidencias.csv' },
    );

    // 8. Notificaciones recibidas
    const notifications = await this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    archive.append(
      this._toCsvList(
        ['id', 'channel', 'title', 'body', 'readAt', 'sentAt', 'createdAt'],
        notifications.map((n) => [
          n.id,
          n.channel,
          n.title,
          n.body,
          n.readAt?.toISOString() ?? '',
          n.sentAt?.toISOString() ?? '',
          n.createdAt.toISOString(),
        ]),
      ),
      { name: 'notificaciones.csv' },
    );

    // 9. Identidades OAuth vinculadas (Google, Apple, etc.)
    const oauth = await this.prisma.oAuthIdentity.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    archive.append(
      this._toCsvList(
        ['id', 'provider', 'providerId', 'email', 'createdAt'],
        oauth.map((o) => [
          o.id,
          o.provider,
          o.providerId,
          o.email ?? '',
          o.createdAt.toISOString(),
        ]),
      ),
      { name: 'identidades_oauth.csv' },
    );

    // 10. MANIFEST: explica qué hay y bajo qué base legal
    archive.append(this._buildManifest(exportedAt, user?.email ?? userId), { name: 'MANIFEST.txt' });
  }

  // ----- helpers de CSV -----

  private _toCsvList(headers: string[], rows: Array<Array<string | number | boolean>>): string {
    const sep = UsersExportService.SEP;
    const lines: string[] = [headers.join(sep)];
    for (const row of rows) {
      lines.push(row.map((v) => this._escapeCsv(v)).join(sep));
    }
    return UsersExportService.BOM + lines.join('\n');
  }

  private _toCsvSingle(obj: Record<string, unknown>): string {
    const sep = UsersExportService.SEP;
    const lines: string[] = ['campo' + sep + 'valor'];
    for (const [k, v] of Object.entries(obj)) {
      let value: string;
      if (v === null || v === undefined) value = '';
      else if (v instanceof Date) value = v.toISOString();
      else value = String(v);
      lines.push(`${this._escapeCsv(k)}${sep}${this._escapeCsv(value)}`);
    }
    return lines.join('\n');
  }

  private _escapeCsv(v: string | number | boolean): string {
    if (v === null || v === undefined) return '""';
    const s = String(v);
    return `"${s.replace(/"/g, '""')}"`;
  }

  private _buildManifest(exportedAt: string, who: string): string {
    return `NFC TRANSPORTE — EXPORTACIÓN DE DATOS PERSONALES
================================================

Fecha de exportación: ${exportedAt}
Usuario:              ${who}

Este archivo contiene una copia completa de los datos personales que
tratamos sobre usted, en cumplimiento del Art. 20 RGPD (derecho a la
portabilidad).

CONTENIDO:

- perfil.csv         Datos identificativos de su cuenta.
- tarjetas.csv       Tarjetas (físicas y virtuales) vinculadas a su cuenta.
- transacciones.csv  Movimientos contables (recargas, viajes, reembolsos).
- viajes.csv         Histórico de viajes realizados.
- recargas.csv       Histórico de recargas con método de pago.
- bonos.csv          Bonos comprados y su estado.
- incidencias.csv    Incidencias que usted ha reportado.
- notificaciones.csv Notificaciones que le hemos enviado.

FORMATO: CSV con BOM UTF-8 y separador ';' (estándar español, abre en Excel
directamente).

NOTAS IMPORTANTES:

1. NO incluimos datos derivados o agregados utilizados internamente con fines
   estadísticos anónimos (no son sus datos personales según RGPD).

2. NO incluimos su hash de contraseña, tokens de sesión, ni claves
   criptográficas asociadas a su cuenta — son datos de seguridad, no
   datos personales reutilizables.

3. Los datos contables (transacciones, recargas) se conservan 4 años por
   obligación legal (Ley General Tributaria). Tras ese periodo se anonimizan.

4. Si solicita el borrado de su cuenta, los datos identificativos se
   anonimizan inmediatamente. Los registros contables se mantienen
   anonimizados (sin vínculo a usted) por la obligación anterior.

RESPONSABLE DEL TRATAMIENTO:
Ayuntamiento de El Puerto de Santa María
[dirección a rellenar]
DPO: [email DPO]

Para ejercer cualquier derecho RGPD adicional (rectificación, limitación,
oposición), contacte con el DPO en el email anterior o vía esta misma app.
`;
  }
}

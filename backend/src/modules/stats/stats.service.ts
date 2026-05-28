import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/shared/prisma/prisma.service';

/**
 * KPIs operativos para el dashboard del admin.
 *
 * Cada método encapsula una consulta agregada y se cachea en TanStack Query
 * del lado del cliente. Si el volumen sube (>1M trips/día), considerar:
 *  - Materializar vistas con cron job nocturno
 *  - Usar `Database.Pg.cursors` para streaming
 *  - Migrar a un OLAP (BigQuery/ClickHouse) para series temporales
 */
@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Snapshot de KPIs principales para el dashboard.
   * Una sola llamada para minimizar round-trips.
   */
  async overview() {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [
      activeUsers,
      totalUsers,
      activeCards,
      totalCards,
      tripsToday,
      revenueToday,
      rechargesToday,
      revenueMonth,
      openIncidents,
    ] = await Promise.all([
      this.prisma.user.count({ where: { status: 'ACTIVE', deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.card.count({ where: { status: 'ACTIVE' } }),
      this.prisma.card.count(),
      this.prisma.trip.count({ where: { boardedAt: { gte: startOfDay } } }),
      this.prisma.transaction.aggregate({
        where: { type: 'TRIP_FARE', status: 'COMPLETED', processedAt: { gte: startOfDay } },
        _sum: { amountCents: true },
      }),
      this.prisma.transaction.aggregate({
        where: { type: 'RECHARGE', status: 'COMPLETED', processedAt: { gte: startOfDay } },
        _sum: { amountCents: true },
        _count: true,
      }),
      this.prisma.transaction.aggregate({
        where: { type: 'TRIP_FARE', status: 'COMPLETED', processedAt: { gte: startOfMonth } },
        _sum: { amountCents: true },
      }),
      this.prisma.incident.count({ where: { status: { in: ['OPEN', 'IN_REVIEW'] } } }),
    ]);

    return {
      users: { active: activeUsers, total: totalUsers },
      cards: { active: activeCards, total: totalCards },
      today: {
        trips: tripsToday,
        revenueCents: revenueToday._sum.amountCents ?? 0,
        rechargesCount: rechargesToday._count ?? 0,
        rechargesAmountCents: rechargesToday._sum.amountCents ?? 0,
      },
      month: {
        revenueCents: revenueMonth._sum.amountCents ?? 0,
      },
      incidents: { open: openIncidents },
      asOf: new Date().toISOString(),
    };
  }

  /**
   * Serie temporal de viajes por hora del día actual.
   * Útil para gráficos sparkline en el dashboard.
   */
  async tripsHourlyToday() {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const rows = await this.prisma.$queryRaw<Array<{ hour: number; count: bigint }>>`
      SELECT
        EXTRACT(HOUR FROM boarded_at)::int AS hour,
        COUNT(*) AS count
      FROM trips
      WHERE boarded_at >= ${startOfDay}
      GROUP BY hour
      ORDER BY hour ASC
    `;
    // Normalizar a 24 buckets
    const buckets = Array.from({ length: 24 }, (_, h) => ({ hour: h, count: 0 }));
    for (const r of rows) buckets[r.hour].count = Number(r.count);
    return buckets;
  }

  /**
   * Top líneas por volumen de viajes en los últimos N días.
   */
  async topLines(days = 7, limit = 10) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return this.prisma.$queryRaw<Array<{ lineCode: string; lineName: string; count: bigint }>>`
      SELECT
        l.code  AS "lineCode",
        l.name  AS "lineName",
        COUNT(t.id) AS count
      FROM trips t
      LEFT JOIN lines l ON l.id = t.line_id
      WHERE t.boarded_at >= ${since}
        AND t.line_id IS NOT NULL
      GROUP BY l.id, l.code, l.name
      ORDER BY count DESC
      LIMIT ${limit}
    `.then((rs) => rs.map((r) => ({ ...r, count: Number(r.count) })));
  }
}

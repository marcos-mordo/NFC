import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatEuros } from '@/lib/utils';

interface Overview {
  users: { active: number; total: number };
  cards: { active: number; total: number };
  today: { trips: number; revenueCents: number; rechargesCount: number; rechargesAmountCents: number };
  month: { revenueCents: number };
  incidents: { open: number };
  asOf: string;
}

interface HealthCheck {
  status: string;
  checks: Record<string, { ok: boolean; latencyMs?: number }>;
}

interface HourBucket {
  hour: number;
  count: number;
}

export function DashboardPage() {
  const { data: overview } = useQuery<Overview>({
    queryKey: ['stats', 'overview'],
    queryFn: () => api.get('/admin/stats/overview').then((r) => r.data),
    refetchInterval: 30_000,
  });

  const { data: hourly } = useQuery<HourBucket[]>({
    queryKey: ['stats', 'trips-hourly'],
    queryFn: () => api.get('/admin/stats/trips-hourly-today').then((r) => r.data),
    refetchInterval: 60_000,
  });

  const { data: health } = useQuery<HealthCheck>({
    queryKey: ['health', 'ready'],
    queryFn: () => api.get('/health/ready').then((r) => r.data),
    refetchInterval: 10_000,
  });

  return (
    <div className="p-8 space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Dashboard</h2>
        <p className="text-sm text-muted-foreground">
          Snapshot operativo {overview && `· ${new Date(overview.asOf).toLocaleTimeString('es-ES')}`}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Usuarios activos"
          value={overview ? overview.users.active.toLocaleString('es-ES') : '—'}
          hint={overview && `de ${overview.users.total} totales`}
        />
        <KpiCard
          title="Tarjetas activas"
          value={overview ? overview.cards.active.toLocaleString('es-ES') : '—'}
          hint={overview && `de ${overview.cards.total} emitidas`}
        />
        <KpiCard
          title="Viajes hoy"
          value={overview ? overview.today.trips.toLocaleString('es-ES') : '—'}
          hint={overview && `Recaudación: ${formatEuros(overview.today.revenueCents)}`}
        />
        <KpiCard
          title="Recargas hoy"
          value={overview ? overview.today.rechargesCount.toLocaleString('es-ES') : '—'}
          hint={overview && formatEuros(overview.today.rechargesAmountCents)}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recaudación mensual</CardTitle>
            <CardDescription>Acumulado del mes en curso (viajes)</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-semibold">
              {overview ? formatEuros(overview.month.revenueCents) : '—'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Viajes por hora · hoy</CardTitle>
            <CardDescription>Sparkline 0–23h</CardDescription>
          </CardHeader>
          <CardContent>
            <HourlySparkline buckets={hourly ?? []} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Estado del sistema</CardTitle>
          <CardDescription>Health check del backend cada 10s</CardDescription>
        </CardHeader>
        <CardContent>
          {!health && <p className="text-sm text-muted-foreground">Cargando…</p>}
          {health && (
            <ul className="space-y-2 text-sm">
              {Object.entries(health.checks).map(([k, v]) => (
                <li key={k} className="flex items-center justify-between">
                  <span className="font-mono">{k}</span>
                  <span className={v.ok ? 'text-green-600' : 'text-destructive'}>
                    {v.ok ? `OK${v.latencyMs ? ` (${v.latencyMs}ms)` : ''}` : 'FAIL'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function KpiCard({ title, value, hint }: { title: string; value: string; hint?: string | null }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
      </CardHeader>
      {hint && (
        <CardContent>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </CardContent>
      )}
    </Card>
  );
}

function HourlySparkline({ buckets }: { buckets: HourBucket[] }) {
  if (buckets.length === 0) return <p className="text-sm text-muted-foreground">Cargando…</p>;
  const max = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <div className="flex items-end gap-1 h-32">
      {buckets.map((b) => (
        <div
          key={b.hour}
          className="flex-1 bg-primary/80 rounded-sm hover:bg-primary transition-colors"
          style={{ height: `${(b.count / max) * 100}%` }}
          title={`${String(b.hour).padStart(2, '0')}:00 · ${b.count} viajes`}
        />
      ))}
    </div>
  );
}

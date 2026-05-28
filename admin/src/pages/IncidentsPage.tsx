import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface IncidentRow {
  id: string;
  category: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED' | 'REJECTED';
  title: string;
  reportedAt: string;
  resolvedAt: string | null;
  reporterUser?: { email: string; firstName: string; lastName: string };
}

export function IncidentsPage() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<string>('');
  const [q, setQ] = useState('');

  const { data } = useQuery<{ items: IncidentRow[]; total: number }>({
    queryKey: ['admin', 'incidents', { status, q }],
    queryFn: () =>
      api.get('/admin/incidents', { params: { status, q, pageSize: 50 } }).then((r) => r.data),
  });

  const resolve = useMutation({
    mutationFn: ({ id, status, notes }: { id: string; status: string; notes?: string }) =>
      api.patch(`/admin/incidents/${id}`, { status, resolutionNotes: notes }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'incidents'] }),
  });

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-2xl font-semibold">Incidencias</h2>
          <p className="text-sm text-muted-foreground">{data?.total ?? 0} reportadas</p>
        </div>
        <div className="flex gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Todos los estados</option>
            <option value="OPEN">Abiertas</option>
            <option value="IN_REVIEW">En revisión</option>
            <option value="RESOLVED">Resueltas</option>
            <option value="CLOSED">Cerradas</option>
            <option value="REJECTED">Rechazadas</option>
          </select>
          <Input
            placeholder="Buscar título / descripción…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="max-w-xs"
          />
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Listado</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-6 py-3">Título</th>
                <th className="px-6 py-3">Categoría</th>
                <th className="px-6 py-3">Severidad</th>
                <th className="px-6 py-3">Estado</th>
                <th className="px-6 py-3">Reportada por</th>
                <th className="px-6 py-3">Fecha</th>
                <th className="px-6 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {data?.items?.map((i) => (
                <tr key={i.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="px-6 py-3 max-w-xs truncate" title={i.title}>{i.title}</td>
                  <td className="px-6 py-3">{i.category}</td>
                  <td className="px-6 py-3"><SeverityBadge value={i.severity} /></td>
                  <td className="px-6 py-3"><StatusBadge value={i.status} /></td>
                  <td className="px-6 py-3 text-xs">
                    {i.reporterUser ? `${i.reporterUser.firstName} ${i.reporterUser.lastName}` : '—'}
                    <div className="text-muted-foreground">{i.reporterUser?.email}</div>
                  </td>
                  <td className="px-6 py-3 text-muted-foreground">
                    {new Date(i.reportedAt).toLocaleString('es-ES')}
                  </td>
                  <td className="px-6 py-3 space-x-2">
                    {i.status === 'OPEN' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => resolve.mutate({ id: i.id, status: 'IN_REVIEW' })}
                      >
                        Tomar
                      </Button>
                    )}
                    {(i.status === 'OPEN' || i.status === 'IN_REVIEW') && (
                      <Button
                        size="sm"
                        onClick={() => {
                          const notes = prompt('Notas de resolución (opcional):');
                          resolve.mutate({ id: i.id, status: 'RESOLVED', notes: notes ?? undefined });
                        }}
                      >
                        Resolver
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {data?.items.length === 0 && (
                <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Sin incidencias</td></tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function SeverityBadge({ value }: { value: string }) {
  const color =
    value === 'CRITICAL' ? 'bg-destructive/20 text-destructive'
    : value === 'HIGH' ? 'bg-orange-500/20 text-orange-700 dark:text-orange-400'
    : value === 'MEDIUM' ? 'bg-amber-500/20 text-amber-700 dark:text-amber-400'
    : 'bg-muted text-muted-foreground';
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${color}`}>{value}</span>;
}

function StatusBadge({ value }: { value: string }) {
  const color =
    value === 'RESOLVED' ? 'bg-green-500/15 text-green-700 dark:text-green-400'
    : value === 'OPEN' ? 'bg-blue-500/15 text-blue-700 dark:text-blue-400'
    : value === 'IN_REVIEW' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
    : value === 'REJECTED' ? 'bg-destructive/15 text-destructive'
    : 'bg-muted text-muted-foreground';
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${color}`}>{value}</span>;
}

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface AuditRow {
  id: string;
  actorType: string;
  actorId: string | null;
  action: string;
  resource: string;
  resourceId: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export function AuditLogPage() {
  const [action, setAction] = useState('');
  const [resource, setResource] = useState('');

  const { data, isLoading } = useQuery<{ items: AuditRow[]; total: number }>({
    queryKey: ['admin', 'audit', { action, resource }],
    queryFn: () =>
      api.get('/admin/audit', { params: { action, resource, pageSize: 100 } }).then((r) => r.data),
  });

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">Auditoría</h2>
          <p className="text-sm text-muted-foreground">{data?.total ?? 0} eventos registrados</p>
        </div>
        <div className="flex gap-2">
          <Input
            placeholder="action (ej REFUND)"
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="max-w-xs"
          />
          <Input
            placeholder="resource (ej card)"
            value={resource}
            onChange={(e) => setResource(e.target.value)}
            className="max-w-xs"
          />
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Eventos</CardTitle></CardHeader>
        <CardContent className="p-0">
          {isLoading && <p className="p-6 text-sm text-muted-foreground">Cargando…</p>}
          {data && (
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-6 py-3">Fecha</th>
                  <th className="px-6 py-3">Actor</th>
                  <th className="px-6 py-3">Acción</th>
                  <th className="px-6 py-3">Recurso</th>
                  <th className="px-6 py-3">IP</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.id} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="px-6 py-3 font-mono text-xs">
                      {new Date(row.createdAt).toLocaleString('es-ES')}
                    </td>
                    <td className="px-6 py-3">
                      <span className="text-xs uppercase">{row.actorType}</span>
                      {row.actorId && <div className="text-muted-foreground font-mono text-xs">{row.actorId.slice(0, 8)}</div>}
                    </td>
                    <td className="px-6 py-3"><span className="font-medium">{row.action}</span></td>
                    <td className="px-6 py-3">
                      {row.resource}
                      {row.resourceId && <span className="text-muted-foreground"> · {row.resourceId.slice(0, 8)}</span>}
                    </td>
                    <td className="px-6 py-3 font-mono text-xs">{row.ipAddress ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

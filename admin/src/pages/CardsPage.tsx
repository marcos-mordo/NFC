import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatEuros } from '@/lib/utils';

interface CardRow {
  id: string;
  uid: string | null;
  type: string;
  status: string;
  alias: string | null;
  user: { id: string; email: string } | null;
  balance: { amountCents: number } | null;
  createdAt: string;
}

export function CardsPage() {
  const [q, setQ] = useState('');
  const qc = useQueryClient();

  const { data } = useQuery<{ items: CardRow[]; total: number }>({
    queryKey: ['admin', 'cards', { q }],
    queryFn: () => api.get('/admin/cards', { params: { q, pageSize: 50 } }).then((r) => r.data),
  });

  const blockMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/admin/cards/${id}/block`, { reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'cards'] }),
  });

  const unblockMutation = useMutation({
    mutationFn: (id: string) => api.post(`/admin/cards/${id}/unblock`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'cards'] }),
  });

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Tarjetas</h2>
          <p className="text-sm text-muted-foreground">{data?.total ?? 0} tarjetas registradas</p>
        </div>
        <Input
          placeholder="UID, serial o alias…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="max-w-xs"
        />
      </div>

      <Card>
        <CardHeader><CardTitle>Listado</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-6 py-3">UID / Alias</th>
                <th className="px-6 py-3">Tipo</th>
                <th className="px-6 py-3">Estado</th>
                <th className="px-6 py-3">Usuario</th>
                <th className="px-6 py-3">Saldo</th>
                <th className="px-6 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {data?.items?.map((c) => (
                <tr key={c.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="px-6 py-3 font-mono text-xs">
                    {c.uid ?? '—'}
                    {c.alias && <div className="text-muted-foreground">{c.alias}</div>}
                  </td>
                  <td className="px-6 py-3">{c.type}</td>
                  <td className="px-6 py-3">{c.status}</td>
                  <td className="px-6 py-3">{c.user?.email ?? '—'}</td>
                  <td className="px-6 py-3">{c.balance ? formatEuros(c.balance.amountCents) : '—'}</td>
                  <td className="px-6 py-3">
                    {c.status === 'BLOCKED' ? (
                      <Button size="sm" variant="outline" onClick={() => unblockMutation.mutate(c.id)}>
                        Desbloquear
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          const reason = prompt('Motivo del bloqueo:');
                          if (reason) blockMutation.mutate({ id: c.id, reason });
                        }}
                      >
                        Bloquear
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

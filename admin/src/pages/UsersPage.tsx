import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface UserRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  createdAt: string;
}

interface PageResult {
  items: UserRow[];
  total: number;
  page: number;
  pageSize: number;
}

export function UsersPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const { data, isLoading } = useQuery<PageResult>({
    queryKey: ['admin', 'users', { q, page }],
    queryFn: () => api.get('/admin/users', { params: { q, page, pageSize } }).then((r) => r.data),
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Usuarios</h2>
          <p className="text-sm text-muted-foreground">{data?.total ?? 0} usuarios registrados</p>
        </div>
        <Input
          placeholder="Buscar por email, nombre…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Listado</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading && <p className="p-6 text-sm text-muted-foreground">Cargando…</p>}
          {data && (
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-6 py-3">Email</th>
                  <th className="px-6 py-3">Nombre</th>
                  <th className="px-6 py-3">Estado</th>
                  <th className="px-6 py-3">Alta</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b last:border-0 hover:bg-muted/40 cursor-pointer"
                    onClick={() => navigate({ to: '/users/$id', params: { id: u.id } })}
                  >
                    <td className="px-6 py-3 font-mono">{u.email}</td>
                    <td className="px-6 py-3">{u.firstName} {u.lastName}</td>
                    <td className="px-6 py-3"><StatusBadge status={u.status} /></td>
                    <td className="px-6 py-3 text-muted-foreground">
                      {new Date(u.createdAt).toLocaleDateString('es-ES')}
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">Sin resultados</td></tr>
                )}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Página {page} de {totalPages}</p>
        <div className="flex gap-2">
          <Button variant="outline" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            Anterior
          </Button>
          <Button variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Siguiente
          </Button>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const color =
    status === 'ACTIVE' ? 'bg-green-500/15 text-green-700 dark:text-green-400'
    : status === 'SUSPENDED' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
    : status === 'DELETED' ? 'bg-destructive/15 text-destructive'
    : 'bg-muted text-muted-foreground';
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${color}`}>{status}</span>;
}

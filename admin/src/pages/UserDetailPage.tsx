import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from '@tanstack/react-router';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatEuros } from '@/lib/utils';

interface UserDetail {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  status: string;
  authProvider: string;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

interface CardRow {
  id: string;
  uid: string | null;
  type: string;
  status: string;
  alias: string | null;
  balance: { amountCents: number } | null;
}

interface TripRow {
  id: string;
  fareCents: number;
  status: string;
  isTransfer: boolean;
  boardedAt: string;
  line?: { code: string; name: string } | null;
}

interface TransactionRow {
  id: string;
  type: string;
  status: string;
  amountCents: number;
  description: string | null;
  createdAt: string;
}

export function UserDetailPage() {
  const { id } = useParams({ from: '/users/$id' });
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: user, isLoading } = useQuery<UserDetail>({
    queryKey: ['admin', 'users', id],
    queryFn: () => api.get(`/admin/users/${id}`).then((r) => r.data),
  });

  const { data: cards } = useQuery<CardRow[]>({
    queryKey: ['admin', 'users', id, 'cards'],
    queryFn: () => api.get(`/admin/users/${id}/cards`).then((r) => r.data).catch(() => []),
  });

  const { data: trips } = useQuery<TripRow[]>({
    queryKey: ['admin', 'users', id, 'trips'],
    queryFn: () => api.get(`/admin/users/${id}/trips`).then((r) => r.data).catch(() => []),
  });

  const { data: transactions } = useQuery<TransactionRow[]>({
    queryKey: ['admin', 'users', id, 'transactions'],
    queryFn: () => api.get(`/admin/users/${id}/transactions`).then((r) => r.data).catch(() => []),
  });

  const suspend = useMutation({
    mutationFn: () => api.post(`/admin/users/${id}/suspend`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'users', id] }),
  });
  const unsuspend = useMutation({
    mutationFn: () => api.post(`/admin/users/${id}/unsuspend`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'users', id] }),
  });

  if (isLoading) return <div className="p-8">Cargando…</div>;
  if (!user) return <div className="p-8">Usuario no encontrado</div>;

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Button variant="outline" size="sm" onClick={() => navigate({ to: '/users' })}>
            ← Volver
          </Button>
          <h2 className="text-2xl font-semibold mt-2">{user.firstName} {user.lastName}</h2>
          <p className="text-sm text-muted-foreground font-mono">{user.email}</p>
        </div>
        <div className="space-x-2">
          {user.status === 'ACTIVE' && (
            <Button variant="destructive" onClick={() => suspend.mutate()}>Suspender</Button>
          )}
          {user.status === 'SUSPENDED' && (
            <Button onClick={() => unsuspend.mutate()}>Reactivar</Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Estado</CardDescription>
            <CardTitle className="text-xl">{user.status}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Email verificado</CardDescription>
            <CardTitle className="text-xl">{user.emailVerifiedAt ? 'Sí' : 'No'}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Última conexión</CardDescription>
            <CardTitle className="text-base">
              {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString('es-ES') : '—'}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Tarjetas</CardTitle></CardHeader>
        <CardContent>
          {cards?.length ? (
            <ul className="space-y-2">
              {cards.map((c) => (
                <li key={c.id} className="flex justify-between text-sm border-b pb-2">
                  <span className="font-mono">{c.uid ?? '—'} · {c.alias ?? c.type}</span>
                  <span>{c.balance ? formatEuros(c.balance.amountCents) : '0,00 €'} · {c.status}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Sin tarjetas</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Últimos viajes</CardTitle></CardHeader>
        <CardContent>
          {trips?.length ? (
            <ul className="space-y-2">
              {trips.slice(0, 20).map((t) => (
                <li key={t.id} className="flex justify-between text-sm border-b pb-2">
                  <span>
                    {t.line?.code ?? '—'} · {new Date(t.boardedAt).toLocaleString('es-ES')}
                    {t.isTransfer && <span className="ml-2 text-xs bg-amber-500/15 px-1 rounded">Transbordo</span>}
                  </span>
                  <span>{formatEuros(t.fareCents)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Sin viajes</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Últimas transacciones</CardTitle></CardHeader>
        <CardContent>
          {transactions?.length ? (
            <ul className="space-y-2">
              {transactions.slice(0, 20).map((tx) => (
                <li key={tx.id} className="flex justify-between text-sm border-b pb-2">
                  <span>{tx.type} · {tx.description ?? ''}</span>
                  <span className={tx.type === 'RECHARGE' ? 'text-green-600' : 'text-destructive'}>
                    {tx.type === 'RECHARGE' ? '+' : '−'}{formatEuros(tx.amountCents)} · {tx.status}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Sin transacciones</p>}
        </CardContent>
      </Card>
    </div>
  );
}

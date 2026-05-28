import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Alert {
  id: string;
  type: string;
  severity: string;
  title: string;
  body: string;
  lineIds: string[];
  activeFrom: string;
  activeUntil: string | null;
}

export function ServiceAlertsPage() {
  const qc = useQueryClient();
  const [draft, setDraft] = useState({
    type: 'GENERAL',
    severity: 'WARNING',
    title: '',
    body: '',
    activeFromDate: new Date().toISOString().slice(0, 16),
    activeUntilDate: '',
  });

  const { data: alerts } = useQuery<Alert[]>({
    queryKey: ['admin', 'service-alerts'],
    queryFn: () => api.get('/admin/service-alerts').then((r) => r.data),
  });

  const create = useMutation({
    mutationFn: () =>
      api.post('/admin/service-alerts', {
        type: draft.type,
        severity: draft.severity,
        title: draft.title,
        body: draft.body,
        activeFrom: new Date(draft.activeFromDate).toISOString(),
        activeUntil: draft.activeUntilDate ? new Date(draft.activeUntilDate).toISOString() : undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'service-alerts'] });
      setDraft({ ...draft, title: '', body: '' });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/service-alerts/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'service-alerts'] }),
  });

  return (
    <div className="p-8 space-y-6 max-w-5xl">
      <div>
        <h2 className="text-2xl font-semibold">Avisos operativos</h2>
        <p className="text-sm text-muted-foreground">
          Mensajes que se muestran en la app del usuario (huelga, desvío, retraso).
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>Nuevo aviso</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div>
            <Label>Tipo</Label>
            <select
              value={draft.type}
              onChange={(e) => setDraft({ ...draft, type: e.target.value })}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm mt-1"
            >
              <option value="STRIKE">Huelga</option>
              <option value="DELAY">Retraso</option>
              <option value="ROUTE_CHANGE">Desvío</option>
              <option value="STOP_CLOSED">Parada cerrada</option>
              <option value="MAINTENANCE">Mantenimiento</option>
              <option value="GENERAL">General</option>
            </select>
          </div>
          <div>
            <Label>Severidad</Label>
            <select
              value={draft.severity}
              onChange={(e) => setDraft({ ...draft, severity: e.target.value })}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm mt-1"
            >
              <option value="INFO">Info</option>
              <option value="WARNING">Aviso</option>
              <option value="CRITICAL">Crítico</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <Label>Título</Label>
            <Input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="Huelga 24h jueves"
            />
          </div>
          <div className="md:col-span-2">
            <Label>Descripción</Label>
            <textarea
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              className="w-full min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
              placeholder="Servicio reducido entre 10:00 y 14:00…"
            />
          </div>
          <div>
            <Label>Activo desde</Label>
            <Input
              type="datetime-local"
              value={draft.activeFromDate}
              onChange={(e) => setDraft({ ...draft, activeFromDate: e.target.value })}
            />
          </div>
          <div>
            <Label>Activo hasta (opcional)</Label>
            <Input
              type="datetime-local"
              value={draft.activeUntilDate}
              onChange={(e) => setDraft({ ...draft, activeUntilDate: e.target.value })}
            />
          </div>
          <div className="md:col-span-2">
            <Button
              onClick={() => create.mutate()}
              disabled={!draft.title || !draft.body || create.isPending}
            >
              {create.isPending ? 'Publicando…' : 'Publicar aviso'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Avisos existentes</CardTitle></CardHeader>
        <CardContent>
          {alerts?.length ? (
            <ul className="space-y-3">
              {alerts.map((a) => {
                const now = new Date();
                const active = new Date(a.activeFrom) <= now && (!a.activeUntil || new Date(a.activeUntil) >= now);
                return (
                  <li key={a.id} className="border rounded-md p-3 flex justify-between items-start">
                    <div>
                      <div className="font-semibold">
                        {a.title}
                        <span className={`ml-2 text-xs px-2 py-0.5 rounded ${active ? 'bg-green-500/20 text-green-700' : 'bg-muted text-muted-foreground'}`}>
                          {active ? 'ACTIVO' : 'INACTIVO'}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {a.type} · {a.severity} · {new Date(a.activeFrom).toLocaleString('es-ES')}
                        {a.activeUntil && ` → ${new Date(a.activeUntil).toLocaleString('es-ES')}`}
                      </div>
                      <p className="text-sm mt-2">{a.body}</p>
                    </div>
                    <Button variant="destructive" size="sm" onClick={() => remove.mutate(a.id)}>Borrar</Button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No hay avisos</p>}
        </CardContent>
      </Card>
    </div>
  );
}

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatEuros } from '@/lib/utils';

/**
 * Página para hacer recargas manuales desde el admin (oficina, cortesía).
 * En fase 2 se ampliará con: historial paginado, filtros por canal, export CSV.
 */
export function RechargesPage() {
  const qc = useQueryClient();
  const [cardId, setCardId] = useState('');
  const [amountEuros, setAmountEuros] = useState('');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      api
        .post('/admin/recharges/manual', {
          cardId,
          amountCents: Math.round(parseFloat(amountEuros.replace(',', '.')) * 100),
          notes,
        })
        .then((r) => r.data),
    onSuccess: (data) => {
      setFeedback({
        kind: 'ok',
        msg: `Recarga aplicada. Nuevo saldo: ${formatEuros(data.newBalanceCents)}`,
      });
      setAmountEuros('');
      setNotes('');
      qc.invalidateQueries({ queryKey: ['admin', 'cards'] });
    },
    onError: (err: any) => {
      setFeedback({ kind: 'err', msg: err?.response?.data?.message ?? 'Error en la recarga' });
    },
  });

  return (
    <div className="p-8 space-y-6 max-w-2xl">
      <div>
        <h2 className="text-2xl font-semibold">Recarga manual</h2>
        <p className="text-sm text-muted-foreground">
          Operación contable registrada en auditoría. El saldo se aplica inmediatamente.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Nueva recarga</CardTitle>
          <CardDescription>Indica la tarjeta, importe y motivo</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="cardId">Card ID (UUID)</Label>
            <Input id="cardId" value={cardId} onChange={(e) => setCardId(e.target.value)} placeholder="00000000-0000-…" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="amount">Importe (€)</Label>
            <Input id="amount" inputMode="decimal" value={amountEuros} onChange={(e) => setAmountEuros(e.target.value)} placeholder="5,00" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="notes">Motivo</Label>
            <Input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Cortesía por incidencia validador L2" />
          </div>
          {feedback && (
            <div
              className={
                feedback.kind === 'ok'
                  ? 'p-2 rounded bg-green-500/10 text-green-700 text-sm'
                  : 'p-2 rounded bg-destructive/10 text-destructive text-sm'
              }
            >
              {feedback.msg}
            </div>
          )}
          <Button onClick={() => mutation.mutate()} disabled={!cardId || !amountEuros || mutation.isPending}>
            {mutation.isPending ? 'Aplicando…' : 'Aplicar recarga'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

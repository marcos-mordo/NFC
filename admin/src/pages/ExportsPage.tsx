import { Download } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * Exports CSV. Como la API devuelve streaming, abrimos en una pestaña nueva
 * pasando el token vía query — el navegador inicia la descarga.
 *
 * (Alternativa más segura: endpoint que firme un URL temporal corto. Fase 2.)
 */
const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

function ExportButton({ label, endpoint, description }: { label: string; endpoint: string; description: string }) {
  const token = useAuthStore((s) => s.accessToken);
  const onClick = async () => {
    const res = await fetch(`${baseURL}${endpoint}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      alert(`Error ${res.status}: ${await res.text()}`);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = endpoint.split('/').pop() ?? 'export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-4 w-4" /> {label}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={onClick}>Descargar CSV</Button>
      </CardContent>
    </Card>
  );
}

export function ExportsPage() {
  return (
    <div className="p-8 space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Exports</h2>
        <p className="text-sm text-muted-foreground">
          Generación CSV de datos operativos. Toda exportación queda en auditoría.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <ExportButton
          label="Usuarios"
          endpoint="/admin/exports/users.csv"
          description="Listado completo de usuarios no eliminados"
        />
        <ExportButton
          label="Tarjetas"
          endpoint="/admin/exports/cards.csv"
          description="Tarjetas físicas y virtuales con saldo"
        />
        <ExportButton
          label="Transacciones"
          endpoint="/admin/exports/transactions.csv"
          description="Movimientos contables (filtrable por fecha en API)"
        />
        <ExportButton
          label="Recargas"
          endpoint="/admin/exports/recharges.csv"
          description="Histórico de recargas (todas las fuentes)"
        />
      </div>
    </div>
  );
}

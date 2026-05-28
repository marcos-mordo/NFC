import { Link, Outlet, useNavigate } from '@tanstack/react-router';
import { LayoutDashboard, Users, CreditCard, Wallet, LogOut, Moon, Sun, AlertTriangle, Download, Megaphone, ScrollText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth.store';
import { cn } from '@/lib/utils';

/**
 * Layout principal del panel: sidebar fijo + topbar + outlet.
 * Soporta dark mode toggle persistido en localStorage.
 */
export function AppLayout() {
  const admin = useAuthStore((s) => s.admin);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  const onLogout = () => {
    logout();
    navigate({ to: '/login' });
  };

  return (
    <div className="flex min-h-screen">
      <aside className="w-64 border-r bg-card flex flex-col">
        <div className="p-6 border-b">
          <h1 className="text-lg font-semibold">NFC Transporte</h1>
          <p className="text-xs text-muted-foreground">Panel administrativo</p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          <NavItem to="/" icon={LayoutDashboard}>Dashboard</NavItem>
          <NavItem to="/users" icon={Users}>Usuarios</NavItem>
          <NavItem to="/cards" icon={CreditCard}>Tarjetas</NavItem>
          <NavItem to="/recharges" icon={Wallet}>Recargas</NavItem>
          <NavItem to="/incidents" icon={AlertTriangle}>Incidencias</NavItem>
          <NavItem to="/alerts" icon={Megaphone}>Avisos servicio</NavItem>
          <NavItem to="/audit" icon={ScrollText}>Auditoría</NavItem>
          <NavItem to="/exports" icon={Download}>Exports</NavItem>
        </nav>
        <div className="p-3 border-t space-y-2">
          <div className="px-2 py-1 text-xs text-muted-foreground truncate">{admin?.email}</div>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={() => setDark(!dark)} title="Tema">
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button variant="outline" className="flex-1" onClick={onLogout}>
              <LogOut className="h-4 w-4" /> Salir
            </Button>
          </div>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}

function NavItem({ to, icon: Icon, children }: { to: string; icon: typeof Users; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className={cn(
        'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
        'hover:bg-accent hover:text-accent-foreground',
      )}
      activeProps={{ className: 'bg-accent text-accent-foreground' }}
    >
      <Icon className="h-4 w-4" />
      {children}
    </Link>
  );
}

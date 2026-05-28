import { createRootRouteWithContext, createRoute, redirect, Outlet } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth.store';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { UsersPage } from '@/pages/UsersPage';
import { UserDetailPage } from '@/pages/UserDetailPage';
import { CardsPage } from '@/pages/CardsPage';
import { RechargesPage } from '@/pages/RechargesPage';
import { IncidentsPage } from '@/pages/IncidentsPage';
import { ExportsPage } from '@/pages/ExportsPage';
import { AuditLogPage } from '@/pages/AuditLogPage';
import { ServiceAlertsPage } from '@/pages/ServiceAlertsPage';
import { AppLayout } from '@/components/layout/AppLayout';

export const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: () => <Outlet />,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
});

const protectedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'protected',
  beforeLoad: () => {
    const token = useAuthStore.getState().accessToken;
    if (!token) throw redirect({ to: '/login' });
  },
  component: AppLayout,
});

const dashboardRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/',
  component: DashboardPage,
});
const usersRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/users',
  component: UsersPage,
});
const userDetailRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/users/$id',
  component: UserDetailPage,
});
const cardsRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/cards',
  component: CardsPage,
});
const rechargesRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/recharges',
  component: RechargesPage,
});
const incidentsRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/incidents',
  component: IncidentsPage,
});
const alertsRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/alerts',
  component: ServiceAlertsPage,
});
const auditRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/audit',
  component: AuditLogPage,
});
const exportsRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/exports',
  component: ExportsPage,
});

export const routeTree = rootRoute.addChildren([
  loginRoute,
  protectedRoute.addChildren([
    dashboardRoute,
    usersRoute,
    userDetailRoute,
    cardsRoute,
    rechargesRoute,
    incidentsRoute,
    alertsRoute,
    auditRoute,
    exportsRoute,
  ]),
]);

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Store global de auth del admin.
 *
 * Persistido en localStorage para sobrevivir refresh de página. Como es un
 * panel admin, el riesgo XSS es bajo (solo accesible por usuarios admin), pero
 * se mantienen scopes mínimos. En producción se recomienda mover a httpOnly cookies
 * (requiere endpoint setter en el backend — fase 2).
 */
export interface AdminInfo {
  id: string;
  email: string;
  role: string;
  permissions: string[];
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  admin: AdminInfo | null;
  setSession: (data: { accessToken: string; refreshToken: string; admin: AdminInfo }) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      admin: null,
      setSession: ({ accessToken, refreshToken, admin }) =>
        set({ accessToken, refreshToken, admin }),
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      logout: () => set({ accessToken: null, refreshToken: null, admin: null }),
    }),
    { name: 'nfc-admin-auth' },
  ),
);

import axios, { AxiosError, type AxiosInstance } from 'axios';
import { useAuthStore } from '@/stores/auth.store';

/**
 * Cliente HTTP centralizado.
 *
 *  - Inyecta `Authorization: Bearer` con el access token del store.
 *  - Auto-refresh: si recibe 401 con `error: 'TokenExpiredError'`, intenta una
 *    vez rotar el refresh. Si tampoco va, hace logout limpio.
 *  - Maneja la envoltura `{ success, data, ... }` del backend devolviendo `data`.
 */
const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

export const api: AxiosInstance = axios.create({
  baseURL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((cfg) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    cfg.headers.Authorization = `Bearer ${token}`;
  }
  return cfg;
});

let refreshInFlight: Promise<string | null> | null = null;

api.interceptors.response.use(
  (res) => {
    // Desenvolver `{ success, data, meta }` para el resto de la app
    if (res.data && typeof res.data === 'object' && 'success' in res.data && 'data' in res.data) {
      res.data = (res.data as { data: unknown }).data;
    }
    return res;
  },
  async (error: AxiosError) => {
    const original = error.config as (typeof error.config & { _retry?: boolean }) | undefined;
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes('/auth/')
    ) {
      original._retry = true;
      try {
        refreshInFlight ??= refreshAccessToken();
        const newToken = await refreshInFlight;
        refreshInFlight = null;
        if (newToken) {
          original.headers!.Authorization = `Bearer ${newToken}`;
          return api(original);
        }
      } catch {
        useAuthStore.getState().logout();
      }
    }
    return Promise.reject(error);
  },
);

async function refreshAccessToken(): Promise<string | null> {
  const refresh = useAuthStore.getState().refreshToken;
  if (!refresh) return null;
  try {
    const res = await axios.post(`${baseURL}/auth/refresh`, { refreshToken: refresh });
    const payload = res.data?.data ?? res.data;
    useAuthStore.getState().setTokens(payload.accessToken, payload.refreshToken);
    return payload.accessToken as string;
  } catch {
    useAuthStore.getState().logout();
    return null;
  }
}

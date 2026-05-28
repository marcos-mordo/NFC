/**
 * Smoke test — verificación de salud post-deploy.
 *
 * Comprueba que los endpoints públicos críticos responden 200 y que
 * los protegidos rechazan correctamente las peticiones sin auth.
 *
 * Uso:
 *   BASE_URL=https://api-staging.nfc-elpuerto.com k6 run smoke.js
 *
 * Salida esperada: 0 checks fallados, < 1s end-to-end por petición.
 */
import http from 'k6/http';
import { check, group } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  vus: 1,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<1500'],
    checks: ['rate==1.0'],
  },
};

export default function () {
  group('health', () => {
    const live = http.get(`${BASE}/api/v1/health`);
    check(live, { 'live 200': (r) => r.status === 200 });

    const ready = http.get(`${BASE}/api/v1/health/ready`);
    check(ready, {
      'ready 200': (r) => r.status === 200,
      'postgres ok': (r) => r.json('data.checks.postgres.ok') === true,
      'redis ok': (r) => r.json('data.checks.redis.ok') === true,
    });
  });

  group('public', () => {
    const lines = http.get(`${BASE}/api/v1/lines`);
    check(lines, {
      'lines 200': (r) => r.status === 200,
      'lines is array': (r) => Array.isArray(r.json('data')),
    });
  });

  group('auth required', () => {
    const me = http.get(`${BASE}/api/v1/auth/me`);
    check(me, { 'me sin token = 401': (r) => r.status === 401 });
  });
}

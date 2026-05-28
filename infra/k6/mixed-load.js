/**
 * Mixed load — simula el tráfico real esperado en hora punta.
 *
 * Distribución estimada (basada en uso de transporte urbano típico):
 *   - 70% boarding (validadores)
 *   - 10% lookup saldo (usuario abre la app)
 *   - 10% trips/mine (usuario consulta histórico)
 *   - 5% recargas
 *   - 5% misc (lines, balances, etc.)
 *
 * Uso:
 *   BASE_URL=https://api-staging.nfc-elpuerto.com \
 *   VALIDATOR_TOKEN=xxx \
 *   USER_ACCESS_TOKEN=yyy \
 *   USER_CARD_ID=uuid \
 *   k6 run mixed-load.js
 */
import http from 'k6/http';
import { check, group } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:3000';
const VAL_TOKEN = __ENV.VALIDATOR_TOKEN || '';
const USER_TOKEN = __ENV.USER_ACCESS_TOKEN || '';
const CARD_ID = __ENV.USER_CARD_ID || '';

export const options = {
  scenarios: {
    realistic: {
      executor: 'constant-arrival-rate',
      rate: 500, // 500 req/s sostenido
      timeUnit: '1s',
      duration: '3m',
      preAllocatedVUs: 200,
      maxVUs: 500,
    },
  },
  thresholds: {
    'http_req_duration{name:board}': ['p(95)<800'],
    'http_req_duration{name:balance}': ['p(95)<500'],
    'http_req_duration{name:trips}': ['p(95)<600'],
    'http_req_failed': ['rate<0.01'],
  },
};

function rnd() { return Math.random(); }
function randomUid() {
  let s = '04';
  for (let i = 0; i < 6; i++) {
    s += Math.floor(Math.random() * 256).toString(16).padStart(2, '0').toUpperCase();
  }
  return s;
}

export default function () {
  const r = rnd();

  if (r < 0.7 && VAL_TOKEN) {
    group('board', () => {
      const res = http.post(
        `${BASE}/api/v1/validators/board`,
        JSON.stringify({ uid: randomUid() }),
        {
          headers: { 'Content-Type': 'application/json', 'X-Validator-Token': VAL_TOKEN },
          tags: { name: 'board' },
        },
      );
      check(res, { 'no 5xx': (r) => r.status < 500 });
    });
  } else if (r < 0.8 && USER_TOKEN && CARD_ID) {
    group('balance', () => {
      const res = http.get(`${BASE}/api/v1/balances/cards/${CARD_ID}`, {
        headers: { Authorization: `Bearer ${USER_TOKEN}` },
        tags: { name: 'balance' },
      });
      check(res, { '200': (r) => r.status === 200 });
    });
  } else if (r < 0.9 && USER_TOKEN) {
    group('trips', () => {
      const res = http.get(`${BASE}/api/v1/trips/mine?limit=50`, {
        headers: { Authorization: `Bearer ${USER_TOKEN}` },
        tags: { name: 'trips' },
      });
      check(res, { '200': (r) => r.status === 200 });
    });
  } else if (r < 0.95) {
    group('public', () => {
      const res = http.get(`${BASE}/api/v1/lines`, { tags: { name: 'lines' } });
      check(res, { '200': (r) => r.status === 200 });
    });
  } else if (USER_TOKEN) {
    group('notifications', () => {
      const res = http.get(`${BASE}/api/v1/notifications/unread-count`, {
        headers: { Authorization: `Bearer ${USER_TOKEN}` },
        tags: { name: 'notifications' },
      });
      check(res, { '200': (r) => r.status === 200 });
    });
  }
}

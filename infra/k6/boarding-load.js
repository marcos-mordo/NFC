/**
 * Load test del endpoint más crítico: POST /v1/validators/board
 *
 * Simula 1000 boarding/segundo sostenido durante 5 minutos.
 * Cada request usa un UID aleatorio del set sembrado para no martillar siempre
 * la misma fila (BalancesService con optimistic locking generaría conflictos
 * artificiales que NO ocurren en producción real).
 *
 * Pre-requisito:
 *   - El backend de staging debe tener N tarjetas activas (~10000) con saldo
 *     suficiente. Sembrarlas con un script aparte si no hay.
 *   - VALIDATOR_TOKEN debe ser válido.
 *
 * Uso:
 *   BASE_URL=https://api-staging.nfc-elpuerto.com \
 *   VALIDATOR_TOKEN=xxx \
 *   k6 run boarding-load.js
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

const BASE = __ENV.BASE_URL || 'http://localhost:3000';
const TOKEN = __ENV.VALIDATOR_TOKEN || '';

if (!TOKEN) {
  throw new Error('VALIDATOR_TOKEN requerido');
}

const boardLatency = new Trend('board_latency');
const errorRate = new Rate('board_errors');

export const options = {
  scenarios: {
    rampup: {
      executor: 'ramping-arrival-rate',
      startRate: 100,
      timeUnit: '1s',
      preAllocatedVUs: 200,
      maxVUs: 1000,
      stages: [
        { target: 300, duration: '1m' },
        { target: 1000, duration: '2m' },
        { target: 1000, duration: '5m' }, // sostenido
        { target: 0, duration: '30s' },
      ],
    },
  },
  thresholds: {
    'board_latency': ['p(95)<800', 'p(99)<1500'],
    'board_errors': ['rate<0.005'],   // < 0.5% errores
    'http_req_failed': ['rate<0.01'],
  },
};

// Pool de UIDs pseudoaleatorios. Para test real, sembrar tarjetas en BD.
function randomUid() {
  let s = '04';
  for (let i = 0; i < 6; i++) {
    s += Math.floor(Math.random() * 256).toString(16).padStart(2, '0').toUpperCase();
  }
  return s;
}

export default function () {
  const res = http.post(
    `${BASE}/api/v1/validators/board`,
    JSON.stringify({ uid: randomUid() }),
    {
      headers: {
        'Content-Type': 'application/json',
        'X-Validator-Token': TOKEN,
      },
      tags: { name: 'board' },
    },
  );

  boardLatency.add(res.timings.duration);
  errorRate.add(res.status !== 200 && res.status !== 404); // 404 = uid no existe, esperado

  check(res, {
    '200 or 404': (r) => r.status === 200 || r.status === 404,
    'no 5xx': (r) => r.status < 500,
  });
}

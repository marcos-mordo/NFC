# Pruebas de carga — k6

Scripts para validar capacidad del backend antes de producción.

## Instalación

```bash
# macOS
brew install k6
# Linux
sudo apt install k6
# Docker (sin instalar nada)
docker run --rm -i grafana/k6 run - <script.js
```

## Targets de SLO

| Endpoint | p95 latencia | TPS objetivo | Notas |
|---|---|---|---|
| `POST /validators/board` | < 800 ms | **1000 TPS** | Pico hora punta toda la flota |
| `POST /auth/login` | < 600 ms | 50 TPS | Bcrypt es lento por diseño |
| `POST /recharges` | < 1000 ms | 200 TPS | Incluye crear intent en Stripe |
| `GET /cards/mine` | < 300 ms | 500 TPS | Cacheable, hit Postgres |
| `GET /trips/mine` | < 400 ms | 200 TPS |  |
| `GET /lines` | < 200 ms | 1000 TPS | Público, cache CDN futuro |

## Ejecutar

```bash
# Smoke (1 usuario, 30s) — sanidad post-deploy
BASE_URL=https://api-staging.nfc-elpuerto.com k6 run smoke.js

# Carga de boarding (1000 TPS por 5 min)
BASE_URL=https://api-staging.nfc-elpuerto.com \
VALIDATOR_TOKEN=xxx \
k6 run boarding-load.js

# Mixto (simula tráfico real con mezcla de endpoints)
BASE_URL=https://api-staging.nfc-elpuerto.com \
USER_TOKEN=xxx \
k6 run mixed-load.js
```

## Output

Sin flags adicionales, k6 escribe métricas a stdout. Para producción real, hacer streaming a InfluxDB + Grafana:

```bash
k6 run --out influxdb=http://localhost:8086/k6 boarding-load.js
```

## Política de validación

Antes de cualquier release a producción:
1. Smoke test en staging — pasa.
2. Carga sostenida 5 min al 80% del target sin errores > 0.1%.
3. Spike 2x del target durante 30s — el autoscaling debe asumir.
4. Soak 30 min al 50% del target — sin memory leaks.

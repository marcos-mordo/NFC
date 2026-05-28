# Observabilidad

## Stack

| Capa | Herramienta | Notas |
|---|---|---|
| Logs estructurados | **pino** + CloudWatch Logs | nivel `info` en prod, `debug` en dev |
| Trazas distribuidas | **OpenTelemetry** auto-instrumentation | Exporta a OTLP HTTP collector |
| Métricas | **CloudWatch Container Insights** | ECS nativo, sin instrumentación extra |
| Errores | **Sentry** | `@sentry/nestjs` con SentryGlobalFilter + breadcrumbs sanitizados |
| Trazas de negocio | **OTel custom spans** | Pendiente añadir spans en `RechargesService`, `TripsService` |
| Profiling | **@sentry/profiling-node** | Sample rate 0.05-0.1 en prod |

## Identificación de requests

Cada request HTTP recibe:
- `x-request-id` (en cabecera response).
- `traceId` (OTel cuando OTLP_ENDPOINT está activo).
- Ambos propagados a logs vía `pino.customProps`.

## Queries útiles en CloudWatch Logs Insights

```
# Top 10 endpoints más lentos en la última hora
fields @timestamp, req.method, req.url, responseTime
| filter @logStream like /backend/
| filter responseTime > 0
| stats avg(responseTime), max(responseTime), count() by req.url
| sort by avg(responseTime) desc
| limit 10
```

```
# Buscar todas las acciones de un usuario
fields @timestamp, message, userId, req.url
| filter actorId = "<uuid>"
| sort @timestamp desc
```

```
# Errores 5xx en la última hora
fields @timestamp, statusCode, msg, req.url, requestId
| filter statusCode >= 500
| sort @timestamp desc
```

## Trazas custom — patrón recomendado

Cuando se quiera medir el span de una operación de negocio:

```ts
import { trace } from '@opentelemetry/api';

const tracer = trace.getTracer('nfc-backend');

async function recharge() {
  return tracer.startActiveSpan('recharge.create', async (span) => {
    try {
      span.setAttribute('user.id', userId);
      span.setAttribute('amount.cents', amount);
      const result = await doWork();
      span.setStatus({ code: 1 });
      return result;
    } catch (err) {
      span.recordException(err as Error);
      span.setStatus({ code: 2, message: (err as Error).message });
      throw err;
    } finally {
      span.end();
    }
  });
}
```

Pendiente: añadir spans custom a los flujos críticos (recarga, board, refund).

## Métricas operativas a vigilar

| Métrica | Fuente | Umbral alerta |
|---|---|---|
| ECS CPU avg | Container Insights | > 70% sostenido 5 min |
| ECS Memory avg | Container Insights | > 80% |
| RDS CPU | RDS metrics | > 80% |
| RDS connections | RDS metrics | > 80% de `max_connections` |
| RDS storage free | RDS metrics | < 10 GB |
| Redis CPU | ElastiCache metrics | > 70% |
| Redis evictions | ElastiCache metrics | > 0/min |
| ALB 5xx rate | ALB metrics | > 1% |
| ALB target health | ALB metrics | unhealthy > 0 |
| Latencia p95 board | Custom (log) | > 1500 ms |
| Errores Sentry nuevos | Sentry | > 50 events/h |

## Dashboards a crear

1. **Operacional** — para guardia 24/7
   - Health endpoints en verde/rojo
   - Latencias p50/p95/p99 por endpoint crítico
   - Errores 5xx por minuto
   - Tasks ECS running vs desired
   - Boards/min (proxy de uso)

2. **Negocio** — para el Ayuntamiento
   - Viajes totales hoy / semana / mes
   - Recaudación €
   - Usuarios activos diarios
   - Tarjetas físicas vs virtuales (split)
   - Top líneas por uso

3. **Seguridad** — para el DPO
   - Logins fallidos / lockouts
   - Refresh token reuse detections (cuenta comprometida)
   - Acciones admin sensibles (block card, refund, export)
   - Accesos al panel admin desde IPs nuevas

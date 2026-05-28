/**
 * Bootstrap de telemetría — carga antes que NestFactory.
 *
 * IMPORTANTE: este archivo se importa en `main.ts` ANTES de cualquier otro
 * import del proyecto. Tanto Sentry como OpenTelemetry necesitan instalar
 * sus instrumentations a nivel de módulo (monkey-patching de http, pg, etc.)
 * para capturar todas las trazas.
 *
 * Comportamiento:
 *   - Si `SENTRY_DSN` está definido → captura errores + perfiling.
 *   - Si `OTEL_EXPORTER_OTLP_ENDPOINT` está definido → envía trazas por OTLP HTTP.
 *   - Sin estas variables, el archivo es no-op (dev mode).
 *
 * Por qué no usar el módulo `nestjs-pino` para esto: Sentry y OTel deben
 * inicializarse al boot del proceso, no como providers Nest. El binding al
 * Nest application lo hace `SentryModule.forRoot()` en AppModule.
 */
import * as Sentry from '@sentry/nestjs';
import { nodeProfilingIntegration } from '@sentry/profiling-node';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from '@opentelemetry/semantic-conventions';

const sentryDsn = process.env.SENTRY_DSN;
const otelEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
const serviceName = process.env.OTEL_SERVICE_NAME ?? 'nfc-backend';
const appVersion = process.env.APP_VERSION ?? 'dev';
const env = process.env.NODE_ENV ?? 'development';

// ---- Sentry ----
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    environment: env,
    release: appVersion,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
    profilesSampleRate: Number(process.env.SENTRY_PROFILES_SAMPLE_RATE ?? 0.1),
    integrations: [nodeProfilingIntegration()],
    // No enviar PII por defecto; lo activamos por evento si necesario.
    sendDefaultPii: false,
    beforeSend: (event) => {
      // Sanear cabeceras Authorization si por error vienen en breadcrumbs
      if (event.request?.headers) {
        const h = event.request.headers as Record<string, unknown>;
        if (h.authorization) h.authorization = '[REDACTED]';
        if (h.cookie) h.cookie = '[REDACTED]';
        if (h['x-validator-token']) h['x-validator-token'] = '[REDACTED]';
      }
      return event;
    },
  });
  // eslint-disable-next-line no-console
  console.log(`[telemetry] Sentry inicializado (env=${env}, release=${appVersion})`);
}

// ---- OpenTelemetry ----
if (otelEndpoint) {
  const sdk = new NodeSDK({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: serviceName,
      [ATTR_SERVICE_VERSION]: appVersion,
      'deployment.environment': env,
    }),
    traceExporter: new OTLPTraceExporter({ url: `${otelEndpoint}/v1/traces` }),
    instrumentations: [
      getNodeAutoInstrumentations({
        // Pino ya hace su propio logging estructurado; evitamos doble emisión.
        '@opentelemetry/instrumentation-pino': { enabled: false },
        // FS genera demasiado ruido sin valor; lo deshabilitamos.
        '@opentelemetry/instrumentation-fs': { enabled: false },
      }),
    ],
  });
  sdk.start();
  // eslint-disable-next-line no-console
  console.log(`[telemetry] OpenTelemetry exportando a ${otelEndpoint}`);

  // Cierre limpio
  const shutdown = async () => {
    try {
      await sdk.shutdown();
    } catch {
      // ignore
    }
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

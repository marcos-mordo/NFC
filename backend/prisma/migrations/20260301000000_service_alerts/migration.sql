-- Avisos operativos del Ayuntamiento al ciudadano.

CREATE TYPE "ServiceAlertType" AS ENUM (
  'STRIKE','DELAY','ROUTE_CHANGE','STOP_CLOSED','MAINTENANCE','GENERAL'
);
CREATE TYPE "ServiceAlertSeverity" AS ENUM ('INFO','WARNING','CRITICAL');

CREATE TABLE "service_alerts" (
  "id"               UUID                  NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "type"             "ServiceAlertType"    NOT NULL,
  "severity"         "ServiceAlertSeverity" NOT NULL DEFAULT 'WARNING',
  "title"            VARCHAR(200)          NOT NULL,
  "body"             TEXT                  NOT NULL,
  "lineIds"          TEXT[]                NOT NULL DEFAULT ARRAY[]::TEXT[],
  "activeFrom"       TIMESTAMP(3)          NOT NULL,
  "activeUntil"      TIMESTAMP(3),
  "createdByAdminId" UUID,
  "createdAt"        TIMESTAMP(3)          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3)          NOT NULL
);
CREATE INDEX "service_alerts_active_range_idx" ON "service_alerts"("activeFrom","activeUntil");
CREATE INDEX "service_alerts_type_idx"         ON "service_alerts"("type");

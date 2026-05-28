-- ===========================================================================
-- Migration: init
-- Crea el esquema completo del proyecto NFC Transporte.
--
-- Generado a partir de prisma/schema.prisma para garantizar que
-- `prisma migrate deploy` funciona desde cero sin necesidad de
-- `prisma migrate dev` en local.
-- ===========================================================================

-- ====== ENUMS ======

CREATE TYPE "UserStatus" AS ENUM ('ACTIVE','SUSPENDED','PENDING_VERIFICATION','DELETED');
CREATE TYPE "AuthProvider" AS ENUM ('LOCAL','GOOGLE','APPLE');
CREATE TYPE "AdminRole" AS ENUM ('SUPER_ADMIN','ADMIN','OPERATOR','VIEWER','SUPPORT');
CREATE TYPE "CardType" AS ENUM ('PHYSICAL_NFC','VIRTUAL_HCE','VIRTUAL_QR');
CREATE TYPE "CardStatus" AS ENUM ('ACTIVE','BLOCKED','LOST','EXPIRED','PENDING_ACTIVATION');
CREATE TYPE "ChipType" AS ENUM ('MIFARE_CLASSIC','MIFARE_DESFIRE','MIFARE_ULTRALIGHT','NTAG_213','NTAG_215','NTAG_216','CALYPSO','UNKNOWN');
CREATE TYPE "TransactionType" AS ENUM ('RECHARGE','TRIP_FARE','BONUS_PURCHASE','REFUND','ADJUSTMENT_CREDIT','ADJUSTMENT_DEBIT','TRANSFER_IN','TRANSFER_OUT');
CREATE TYPE "TransactionStatus" AS ENUM ('PENDING','PROCESSING','COMPLETED','FAILED','REVERSED','CANCELLED');
CREATE TYPE "PaymentMethod" AS ENUM ('CARD_STRIPE','GOOGLE_PAY','APPLE_PAY','CASH_OPERATOR','BANK_TRANSFER','CONCESIONARIO_GATEWAY');
CREATE TYPE "TripStatus" AS ENUM ('IN_PROGRESS','COMPLETED','CANCELLED','FRAUD_FLAGGED');
CREATE TYPE "ValidatorStatus" AS ENUM ('ONLINE','OFFLINE','MAINTENANCE','DECOMMISSIONED');
CREATE TYPE "IncidentSeverity" AS ENUM ('LOW','MEDIUM','HIGH','CRITICAL');
CREATE TYPE "IncidentStatus" AS ENUM ('OPEN','IN_REVIEW','RESOLVED','CLOSED','REJECTED');
CREATE TYPE "AuditAction" AS ENUM ('CREATE','UPDATE','DELETE','LOGIN','LOGOUT','FAILED_LOGIN','PERMISSION_CHANGE','CARD_BLOCK','CARD_UNBLOCK','RECHARGE_MANUAL','REFUND','EXPORT_DATA','SECURITY_EVENT','TWO_FA_ENABLED','TWO_FA_DISABLED','PASSWORD_RESET','EMAIL_VERIFIED','INCIDENT_RESOLVED');
CREATE TYPE "VerificationTokenPurpose" AS ENUM ('EMAIL_VERIFICATION','PASSWORD_RESET');

-- ====== USERS + AUTH ======

CREATE TABLE "users" (
  "id"                 UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "email"              CITEXT       NOT NULL UNIQUE,
  "emailVerifiedAt"    TIMESTAMP(3),
  "passwordHash"       TEXT,
  "authProvider"       "AuthProvider" NOT NULL DEFAULT 'LOCAL',
  "providerId"         TEXT,
  "firstName"          VARCHAR(100) NOT NULL,
  "lastName"           VARCHAR(100) NOT NULL,
  "phone"              VARCHAR(30),
  "dni"                VARCHAR(20) UNIQUE,
  "birthDate"          DATE,
  "status"             "UserStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
  "locale"             VARCHAR(10)  NOT NULL DEFAULT 'es-ES',
  "pushToken"          TEXT,
  "lastLoginAt"        TIMESTAMP(3),
  "lastLoginIp"        INET,
  "failedLoginCount"   INTEGER      NOT NULL DEFAULT 0,
  "lockedUntil"        TIMESTAMP(3),
  "acceptedTermsAt"    TIMESTAMP(3),
  "acceptedPrivacyAt"  TIMESTAMP(3),
  "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"          TIMESTAMP(3) NOT NULL,
  "deletedAt"          TIMESTAMP(3)
);
CREATE INDEX "users_status_idx"            ON "users"("status");
CREATE INDEX "users_authprov_provid_idx"   ON "users"("authProvider","providerId");
CREATE INDEX "users_deletedAt_idx"         ON "users"("deletedAt");

CREATE TABLE "oauth_identities" (
  "id"          UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "userId"      UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "provider"    "AuthProvider" NOT NULL,
  "providerId"  TEXT NOT NULL,
  "email"       CITEXT,
  "rawProfile"  JSONB,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL,
  UNIQUE ("provider","providerId")
);
CREATE INDEX "oauth_identities_user_idx" ON "oauth_identities"("userId");

CREATE TABLE "refresh_tokens" (
  "id"          UUID NOT NULL PRIMARY KEY,
  "userId"      UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "tokenHash"   TEXT NOT NULL UNIQUE,
  "deviceId"    VARCHAR(100),
  "userAgent"   TEXT,
  "ipAddress"   INET,
  "expiresAt"   TIMESTAMP(3) NOT NULL,
  "revokedAt"   TIMESTAMP(3),
  "replacedBy"  UUID,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "refresh_tokens_user_idx"    ON "refresh_tokens"("userId");
CREATE INDEX "refresh_tokens_expires_idx" ON "refresh_tokens"("expiresAt");

CREATE TABLE "verification_tokens" (
  "id"         UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "userId"     UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "purpose"    "VerificationTokenPurpose" NOT NULL,
  "tokenHash"  TEXT NOT NULL UNIQUE,
  "expiresAt"  TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "ipAddress"  INET,
  "userAgent"  TEXT,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "verification_tokens_user_purpose_idx" ON "verification_tokens"("userId","purpose");
CREATE INDEX "verification_tokens_expires_idx"      ON "verification_tokens"("expiresAt");

-- ====== ADMINS + RBAC ======

CREATE TABLE "admins" (
  "id"               UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "email"            CITEXT       NOT NULL UNIQUE,
  "passwordHash"     TEXT         NOT NULL,
  "firstName"        VARCHAR(100) NOT NULL,
  "lastName"         VARCHAR(100) NOT NULL,
  "role"             "AdminRole"  NOT NULL,
  "isActive"         BOOLEAN      NOT NULL DEFAULT true,
  "totpSecretEnc"    TEXT,
  "totpEnabled"      BOOLEAN      NOT NULL DEFAULT false,
  "lastLoginAt"      TIMESTAMP(3),
  "lastLoginIp"      INET,
  "failedLoginCount" INTEGER      NOT NULL DEFAULT 0,
  "lockedUntil"      TIMESTAMP(3),
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL,
  "deletedAt"        TIMESTAMP(3)
);
CREATE INDEX "admins_role_idx"     ON "admins"("role");
CREATE INDEX "admins_isactive_idx" ON "admins"("isActive");

CREATE TABLE "permissions" (
  "id"          UUID        NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "code"        VARCHAR(80) NOT NULL UNIQUE,
  "resource"    VARCHAR(40) NOT NULL,
  "action"      VARCHAR(40) NOT NULL,
  "description" TEXT
);
CREATE INDEX "permissions_resource_idx" ON "permissions"("resource");

CREATE TABLE "admin_permissions" (
  "adminId"      UUID NOT NULL REFERENCES "admins"("id") ON DELETE CASCADE,
  "permissionId" UUID NOT NULL REFERENCES "permissions"("id") ON DELETE CASCADE,
  "grantedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "grantedBy"    UUID,
  PRIMARY KEY ("adminId","permissionId")
);

CREATE TABLE "totp_backup_codes" (
  "id"        UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "adminId"   UUID NOT NULL REFERENCES "admins"("id") ON DELETE CASCADE,
  "codeHash"  TEXT NOT NULL UNIQUE,
  "usedAt"    TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "totp_backup_codes_admin_used_idx" ON "totp_backup_codes"("adminId","usedAt");

-- ====== CARDS + VIRTUAL + BALANCE ======

CREATE TABLE "cards" (
  "id"            UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "userId"        UUID         REFERENCES "users"("id") ON DELETE SET NULL,
  "type"          "CardType"   NOT NULL,
  "status"        "CardStatus" NOT NULL DEFAULT 'PENDING_ACTIVATION',
  "uid"           VARCHAR(40)  UNIQUE,
  "serialNumber"  VARCHAR(60)  UNIQUE,
  "chipType"      "ChipType",
  "alias"         VARCHAR(60),
  "issuedAt"      TIMESTAMP(3),
  "expiresAt"     TIMESTAMP(3),
  "activatedAt"   TIMESTAMP(3),
  "blockedAt"     TIMESTAMP(3),
  "blockReason"   TEXT,
  "lastUsedAt"    TIMESTAMP(3),
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL
);
CREATE INDEX "cards_user_idx"   ON "cards"("userId");
CREATE INDEX "cards_status_idx" ON "cards"("status");
CREATE INDEX "cards_type_idx"   ON "cards"("type");

CREATE TABLE "virtual_cards" (
  "id"                UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "userId"            UUID         NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "cardId"            UUID         NOT NULL UNIQUE REFERENCES "cards"("id") ON DELETE CASCADE,
  "tokenizedId"       VARCHAR(80)  NOT NULL UNIQUE,
  "encryptionKeyId"   VARCHAR(60)  NOT NULL,
  "currentTokenHash"  VARCHAR(128),
  "tokenIssuedAt"     TIMESTAMP(3),
  "tokenExpiresAt"    TIMESTAMP(3),
  "rotationCount"     INTEGER      NOT NULL DEFAULT 0,
  "deviceFingerprint" VARCHAR(120),
  "platform"          VARCHAR(20),
  "isActive"          BOOLEAN      NOT NULL DEFAULT true,
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"         TIMESTAMP(3) NOT NULL
);
CREATE INDEX "virtual_cards_user_idx"    ON "virtual_cards"("userId");
CREATE INDEX "virtual_cards_expires_idx" ON "virtual_cards"("tokenExpiresAt");

CREATE TABLE "balances" (
  "id"             UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "cardId"         UUID         NOT NULL UNIQUE REFERENCES "cards"("id") ON DELETE CASCADE,
  "amountCents"    INTEGER      NOT NULL DEFAULT 0,
  "currency"       VARCHAR(3)   NOT NULL DEFAULT 'EUR',
  "version"        INTEGER      NOT NULL DEFAULT 0,
  "lastMovementAt" TIMESTAMP(3),
  "updatedAt"      TIMESTAMP(3) NOT NULL
);

-- ====== FARE PLANS ======

CREATE TABLE "fare_plans" (
  "id"             UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "code"           VARCHAR(40)  NOT NULL UNIQUE,
  "name"           VARCHAR(120) NOT NULL,
  "description"    TEXT,
  "priceCents"     INTEGER      NOT NULL,
  "currency"       VARCHAR(3)   NOT NULL DEFAULT 'EUR',
  "tripsIncluded"  INTEGER,
  "validityDays"   INTEGER,
  "isActive"       BOOLEAN      NOT NULL DEFAULT true,
  "appliesToLines" TEXT[]       NOT NULL DEFAULT ARRAY[]::TEXT[],
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL
);

CREATE TABLE "bonus_purchases" (
  "id"             UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "userId"         UUID         NOT NULL,
  "cardId"         UUID         NOT NULL,
  "farePlanId"     UUID         NOT NULL REFERENCES "fare_plans"("id"),
  "transactionId"  UUID,
  "tripsRemaining" INTEGER,
  "validFrom"      TIMESTAMP(3) NOT NULL,
  "validUntil"     TIMESTAMP(3),
  "isActive"       BOOLEAN      NOT NULL DEFAULT true,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "bonus_purchases_user_idx"        ON "bonus_purchases"("userId");
CREATE INDEX "bonus_purchases_card_idx"        ON "bonus_purchases"("cardId");
CREATE INDEX "bonus_purchases_active_until_idx" ON "bonus_purchases"("isActive","validUntil");

-- ====== NETWORK + FLEET ======

CREATE TABLE "vehicles" (
  "id"            UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "fleetNumber"   VARCHAR(40)  NOT NULL UNIQUE,
  "plate"         VARCHAR(20)  NOT NULL UNIQUE,
  "model"         VARCHAR(80),
  "capacity"      INTEGER,
  "isActive"      BOOLEAN      NOT NULL DEFAULT true,
  "lastLat"       DECIMAL(10,7),
  "lastLng"       DECIMAL(10,7),
  "lastReportAt"  TIMESTAMP(3),
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL
);
CREATE INDEX "vehicles_active_idx" ON "vehicles"("isActive");

CREATE TABLE "lines" (
  "id"          UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "code"        VARCHAR(20)  NOT NULL UNIQUE,
  "name"        VARCHAR(120) NOT NULL,
  "color"       VARCHAR(7),
  "isActive"    BOOLEAN      NOT NULL DEFAULT true,
  "description" TEXT,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL
);

CREATE TABLE "routes" (
  "id"        UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "lineId"    UUID         NOT NULL REFERENCES "lines"("id") ON DELETE CASCADE,
  "direction" VARCHAR(10)  NOT NULL,
  "name"      VARCHAR(120) NOT NULL,
  "polyline"  TEXT,
  "isActive"  BOOLEAN      NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "routes_line_idx" ON "routes"("lineId");

CREATE TABLE "stops" (
  "id"        UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "routeId"   UUID         NOT NULL REFERENCES "routes"("id") ON DELETE CASCADE,
  "code"      VARCHAR(20),
  "name"      VARCHAR(120) NOT NULL,
  "lat"       DECIMAL(10,7) NOT NULL,
  "lng"       DECIMAL(10,7) NOT NULL,
  "sequence"  INTEGER      NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("routeId","sequence")
);
CREATE INDEX "stops_lat_lng_idx" ON "stops"("lat","lng");

CREATE TABLE "validators" (
  "id"                   UUID            NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "serialNumber"         VARCHAR(60)     NOT NULL UNIQUE,
  "vehicleId"            UUID            REFERENCES "vehicles"("id") ON DELETE SET NULL,
  "lineId"               UUID            REFERENCES "lines"("id") ON DELETE SET NULL,
  "firmwareVersion"      VARCHAR(40),
  "status"               "ValidatorStatus" NOT NULL DEFAULT 'OFFLINE',
  "serviceTokenHash"     TEXT            UNIQUE,
  "serviceTokenIssuedAt" TIMESTAMP(3),
  "lastSeenAt"           TIMESTAMP(3),
  "lastSeenIp"           INET,
  "lastSyncedAt"         TIMESTAMP(3),
  "installedAt"          TIMESTAMP(3),
  "createdAt"            TIMESTAMP(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"            TIMESTAMP(3)    NOT NULL
);
CREATE INDEX "validators_status_idx" ON "validators"("status");
CREATE INDEX "validators_vehicle_idx" ON "validators"("vehicleId");
CREATE INDEX "validators_line_idx"    ON "validators"("lineId");
CREATE INDEX "validators_token_idx"   ON "validators"("serviceTokenHash");

-- ====== TRIPS + TRANSACTIONS + RECHARGES ======

CREATE TABLE "trips" (
  "id"           UUID         NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "userId"       UUID         REFERENCES "users"("id") ON DELETE SET NULL,
  "cardId"       UUID         NOT NULL REFERENCES "cards"("id"),
  "vehicleId"    UUID         REFERENCES "vehicles"("id"),
  "validatorId"  UUID         REFERENCES "validators"("id"),
  "lineId"       UUID         REFERENCES "lines"("id"),
  "routeId"      UUID         REFERENCES "routes"("id"),
  "fareCents"    INTEGER      NOT NULL DEFAULT 0,
  "status"       "TripStatus" NOT NULL DEFAULT 'IN_PROGRESS',
  "boardedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "alightedAt"   TIMESTAMP(3),
  "boardLat"     DECIMAL(10,7),
  "boardLng"     DECIMAL(10,7),
  "alightLat"    DECIMAL(10,7),
  "alightLng"    DECIMAL(10,7),
  "fraudScore"   INTEGER      NOT NULL DEFAULT 0,
  "fraudReasons" TEXT[]       NOT NULL DEFAULT ARRAY[]::TEXT[],
  "metadata"     JSONB,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "trips_user_boarded_idx"  ON "trips"("userId","boardedAt");
CREATE INDEX "trips_card_boarded_idx"  ON "trips"("cardId","boardedAt");
CREATE INDEX "trips_status_idx"        ON "trips"("status");
CREATE INDEX "trips_fraud_idx"         ON "trips"("fraudScore");

CREATE TABLE "transactions" (
  "id"                 UUID                NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "userId"             UUID                REFERENCES "users"("id") ON DELETE SET NULL,
  "cardId"             UUID                REFERENCES "cards"("id") ON DELETE SET NULL,
  "tripId"             UUID                UNIQUE REFERENCES "trips"("id"),
  "type"               "TransactionType"   NOT NULL,
  "status"             "TransactionStatus" NOT NULL DEFAULT 'PENDING',
  "amountCents"        INTEGER             NOT NULL,
  "currency"           VARCHAR(3)          NOT NULL DEFAULT 'EUR',
  "balanceBeforeCents" INTEGER,
  "balanceAfterCents"  INTEGER,
  "paymentMethod"      "PaymentMethod",
  "externalRef"        VARCHAR(120),
  "idempotencyKey"     VARCHAR(80)         UNIQUE,
  "description"        TEXT,
  "failureReason"      TEXT,
  "metadata"           JSONB,
  "processedAt"        TIMESTAMP(3),
  "createdAt"          TIMESTAMP(3)        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"          TIMESTAMP(3)        NOT NULL
);
CREATE INDEX "transactions_user_created_idx"  ON "transactions"("userId","createdAt");
CREATE INDEX "transactions_card_created_idx"  ON "transactions"("cardId","createdAt");
CREATE INDEX "transactions_status_idx"        ON "transactions"("status");
CREATE INDEX "transactions_type_idx"          ON "transactions"("type");
CREATE INDEX "transactions_externalref_idx"   ON "transactions"("externalRef");

CREATE TABLE "recharge_history" (
  "id"               UUID            NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "userId"           UUID            REFERENCES "users"("id") ON DELETE SET NULL,
  "cardId"           UUID            NOT NULL REFERENCES "cards"("id"),
  "transactionId"    UUID,
  "amountCents"      INTEGER         NOT NULL,
  "currency"         VARCHAR(3)      NOT NULL DEFAULT 'EUR',
  "paymentMethod"    "PaymentMethod" NOT NULL,
  "source"           VARCHAR(40)     NOT NULL,
  "manualByAdminId"  UUID            REFERENCES "admins"("id"),
  "notes"            TEXT,
  "createdAt"        TIMESTAMP(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "recharge_history_card_created_idx" ON "recharge_history"("cardId","createdAt");
CREATE INDEX "recharge_history_user_created_idx" ON "recharge_history"("userId","createdAt");

-- ====== INCIDENTS + NOTIFICATIONS + AUDIT ======

CREATE TABLE "incidents" (
  "id"              UUID               NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "reporterUserId"  UUID               REFERENCES "users"("id") ON DELETE SET NULL,
  "resolverAdminId" UUID               REFERENCES "admins"("id") ON DELETE SET NULL,
  "cardId"          UUID,
  "tripId"          UUID,
  "category"        VARCHAR(60)        NOT NULL,
  "severity"        "IncidentSeverity" NOT NULL DEFAULT 'LOW',
  "status"          "IncidentStatus"   NOT NULL DEFAULT 'OPEN',
  "title"           VARCHAR(200)       NOT NULL,
  "description"     TEXT               NOT NULL,
  "resolutionNotes" TEXT,
  "metadata"        JSONB,
  "reportedAt"      TIMESTAMP(3)       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt"      TIMESTAMP(3),
  "closedAt"        TIMESTAMP(3),
  "updatedAt"       TIMESTAMP(3)       NOT NULL
);
CREATE INDEX "incidents_status_sev_idx" ON "incidents"("status","severity");
CREATE INDEX "incidents_category_idx"   ON "incidents"("category");
CREATE INDEX "incidents_reported_idx"   ON "incidents"("reportedAt");

CREATE TABLE "notifications" (
  "id"            UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "userId"        UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "channel"       VARCHAR(20)  NOT NULL,
  "title"         VARCHAR(200) NOT NULL,
  "body"          TEXT NOT NULL,
  "data"          JSONB,
  "readAt"        TIMESTAMP(3),
  "sentAt"        TIMESTAMP(3),
  "failureReason" TEXT,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "notifications_user_created_idx" ON "notifications"("userId","createdAt");
CREATE INDEX "notifications_user_read_idx"    ON "notifications"("userId","readAt");

CREATE TABLE "audit_logs" (
  "id"         UUID          NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  "adminId"    UUID          REFERENCES "admins"("id") ON DELETE SET NULL,
  "actorType"  VARCHAR(20)   NOT NULL,
  "actorId"    UUID,
  "action"     "AuditAction" NOT NULL,
  "resource"   VARCHAR(60)   NOT NULL,
  "resourceId" VARCHAR(60),
  "ipAddress"  INET,
  "userAgent"  TEXT,
  "diff"       JSONB,
  "metadata"   JSONB,
  "createdAt"  TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "audit_logs_actor_idx"     ON "audit_logs"("actorType","actorId");
CREATE INDEX "audit_logs_action_idx"    ON "audit_logs"("action");
CREATE INDEX "audit_logs_resource_idx"  ON "audit_logs"("resource","resourceId");
CREATE INDEX "audit_logs_created_idx"   ON "audit_logs"("createdAt");

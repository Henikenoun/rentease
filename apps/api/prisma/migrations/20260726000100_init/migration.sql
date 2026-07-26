CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE "UserRole" AS ENUM ('MANAGER', 'TENANT');
CREATE TYPE "PropertyStatus" AS ENUM ('AVAILABLE', 'OCCUPIED', 'MAINTENANCE', 'ARCHIVED');
CREATE TYPE "PropertyMediaKind" AS ENUM ('IMAGE', 'DOCUMENT');
CREATE TYPE "LeaseStatus" AS ENUM ('DRAFT', 'ACTIVE', 'NOTICE', 'ENDED', 'CANCELLED', 'ARCHIVED');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');
CREATE TYPE "PaymentMethod" AS ENUM ('BANK_TRANSFER', 'CARD', 'CASH', 'OTHER');
CREATE TYPE "ClaimPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'EMERGENCY');
CREATE TYPE "ClaimStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING_TENANT', 'RESOLVED', 'CLOSED');
CREATE TYPE "AiStatus" AS ENUM ('NOT_REQUESTED', 'QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

CREATE TABLE "organizations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "slug" VARCHAR(80) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "locale" VARCHAR(16) NOT NULL DEFAULT 'fr-TN',
  "currency" CHAR(3) NOT NULL DEFAULT 'TND',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "organizations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "organizations_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$')
);

CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "email" VARCHAR(254) NOT NULL,
  "password_hash" TEXT NOT NULL,
  "first_name" VARCHAR(80) NOT NULL,
  "last_name" VARCHAR(80) NOT NULL,
  "role" "UserRole" NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "users_email_normalized_check" CHECK ("email" = lower("email"))
);

CREATE TABLE "properties" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "reference" VARCHAR(40) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "address_line_1" VARCHAR(200) NOT NULL,
  "address_line_2" VARCHAR(200),
  "city" VARCHAR(100) NOT NULL,
  "postal_code" VARCHAR(20),
  "country_code" CHAR(2) NOT NULL DEFAULT 'TN',
  "status" "PropertyStatus" NOT NULL DEFAULT 'AVAILABLE',
  "monthly_rent" DECIMAL(12,2) NOT NULL,
  "currency" CHAR(3) NOT NULL DEFAULT 'TND',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "properties_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "properties_monthly_rent_check" CHECK ("monthly_rent" >= 0),
  CONSTRAINT "properties_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$'),
  CONSTRAINT "properties_country_code_check" CHECK ("country_code" ~ '^[A-Z]{2}$')
);

CREATE TABLE "leases" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "property_id" UUID NOT NULL,
  "tenant_id" UUID NOT NULL,
  "status" "LeaseStatus" NOT NULL DEFAULT 'DRAFT',
  "starts_at" DATE NOT NULL,
  "ends_at" DATE,
  "monthly_rent" DECIMAL(12,2) NOT NULL,
  "deposit_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "currency" CHAR(3) NOT NULL DEFAULT 'TND',
  "notice_at" DATE,
  "ended_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "leases_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "leases_dates_check" CHECK ("ends_at" IS NULL OR "ends_at" >= "starts_at"),
  CONSTRAINT "leases_monthly_rent_check" CHECK ("monthly_rent" >= 0),
  CONSTRAINT "leases_deposit_amount_check" CHECK ("deposit_amount" >= 0),
  CONSTRAINT "leases_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$')
);

CREATE TABLE "property_media" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "property_id" UUID NOT NULL,
  "kind" "PropertyMediaKind" NOT NULL,
  "storage_key" VARCHAR(500) NOT NULL,
  "original_name" VARCHAR(255) NOT NULL,
  "mime_type" VARCHAR(127) NOT NULL,
  "size_bytes" INTEGER NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "property_media_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_media_size_bytes_check" CHECK ("size_bytes" >= 0 AND "size_bytes" <= 52428800),
  CONSTRAINT "property_media_sort_order_check" CHECK ("sort_order" >= 0)
);

CREATE TABLE "payments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "lease_id" UUID NOT NULL,
  "idempotency_key" VARCHAR(100) NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "method" "PaymentMethod",
  "reference" VARCHAR(120),
  "due_at" DATE NOT NULL,
  "paid_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payments_amount_check" CHECK ("amount" > 0),
  CONSTRAINT "payments_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$'),
  CONSTRAINT "payments_paid_at_check" CHECK ("status" <> 'PAID' OR "paid_at" IS NOT NULL)
);

CREATE TABLE "claims" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "lease_id" UUID NOT NULL,
  "tenant_id" UUID NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "description" TEXT NOT NULL,
  "category" VARCHAR(80),
  "priority" "ClaimPriority" NOT NULL DEFAULT 'MEDIUM',
  "status" "ClaimStatus" NOT NULL DEFAULT 'OPEN',
  "ai_status" "AiStatus" NOT NULL DEFAULT 'NOT_REQUESTED',
  "ai_request_version" INTEGER NOT NULL DEFAULT 0,
  "ai_processing_job_id" VARCHAR(160),
  "ai_processing_started_at" TIMESTAMP(3),
  "ai_provider" VARCHAR(80),
  "ai_category" VARCHAR(80),
  "ai_summary" TEXT,
  "ai_suggested_priority" "ClaimPriority",
  "ai_suggested_reply" TEXT,
  "ai_missing_information" JSONB,
  "ai_requires_emergency_action" BOOLEAN,
  "ai_review_decision" VARCHAR(20),
  "ai_reviewed_at" TIMESTAMP(3),
  "ai_confidence" DECIMAL(4,3),
  "attachments" JSONB,
  "resolved_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "claims_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "claims_ai_confidence_check" CHECK ("ai_confidence" IS NULL OR ("ai_confidence" >= 0 AND "ai_confidence" <= 1))
);

CREATE TABLE "refresh_sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "token_hash" TEXT NOT NULL,
  "family_id" UUID NOT NULL,
  "parent_session_id" UUID,
  "user_agent" VARCHAR(500),
  "ip_address" VARCHAR(64),
  "expires_at" TIMESTAMP(3) NOT NULL,
  "revoked_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "refresh_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "audit_logs" (
  "id" BIGSERIAL NOT NULL,
  "organization_id" UUID NOT NULL,
  "actor_user_id" UUID,
  "action" VARCHAR(100) NOT NULL,
  "entity_type" VARCHAR(80) NOT NULL,
  "entity_id" VARCHAR(100),
  "metadata" JSONB,
  "ip_address" VARCHAR(64),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");
CREATE UNIQUE INDEX "users_organization_id_email_key" ON "users"("organization_id", "email");
CREATE INDEX "users_organization_id_role_idx" ON "users"("organization_id", "role");
CREATE UNIQUE INDEX "properties_organization_id_reference_key" ON "properties"("organization_id", "reference");
CREATE INDEX "properties_organization_id_status_idx" ON "properties"("organization_id", "status");
CREATE UNIQUE INDEX "property_media_organization_id_storage_key_key" ON "property_media"("organization_id", "storage_key");
CREATE INDEX "property_media_organization_id_property_id_sort_order_idx" ON "property_media"("organization_id", "property_id", "sort_order");
CREATE INDEX "leases_organization_id_status_idx" ON "leases"("organization_id", "status");
CREATE INDEX "leases_organization_id_tenant_id_status_idx" ON "leases"("organization_id", "tenant_id", "status");
CREATE INDEX "leases_organization_id_property_id_idx" ON "leases"("organization_id", "property_id");
CREATE UNIQUE INDEX "leases_one_live_per_property" ON "leases"("property_id")
  WHERE "status" IN ('ACTIVE', 'NOTICE');
CREATE UNIQUE INDEX "payments_organization_id_idempotency_key_key" ON "payments"("organization_id", "idempotency_key");
CREATE INDEX "payments_organization_id_lease_id_due_at_idx" ON "payments"("organization_id", "lease_id", "due_at");
CREATE INDEX "payments_organization_id_status_due_at_idx" ON "payments"("organization_id", "status", "due_at");
CREATE INDEX "claims_organization_id_status_priority_idx" ON "claims"("organization_id", "status", "priority");
CREATE INDEX "claims_organization_id_tenant_id_created_at_idx" ON "claims"("organization_id", "tenant_id", "created_at");
CREATE INDEX "refresh_sessions_organization_id_user_id_family_id_idx" ON "refresh_sessions"("organization_id", "user_id", "family_id");
CREATE INDEX "refresh_sessions_expires_at_idx" ON "refresh_sessions"("expires_at");
CREATE INDEX "audit_logs_organization_id_created_at_idx" ON "audit_logs"("organization_id", "created_at");
CREATE INDEX "audit_logs_organization_id_entity_type_entity_id_idx" ON "audit_logs"("organization_id", "entity_type", "entity_id");

ALTER TABLE "users"
  ADD CONSTRAINT "users_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "properties"
  ADD CONSTRAINT "properties_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "leases"
  ADD CONSTRAINT "leases_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "leases_property_id_fkey"
  FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "leases_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "property_media"
  ADD CONSTRAINT "property_media_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "property_media_property_id_fkey"
  FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "payments_lease_id_fkey"
  FOREIGN KEY ("lease_id") REFERENCES "leases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "claims"
  ADD CONSTRAINT "claims_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "claims_lease_id_fkey"
  FOREIGN KEY ("lease_id") REFERENCES "leases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "claims_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refresh_sessions"
  ADD CONSTRAINT "refresh_sessions_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "refresh_sessions_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "audit_logs"
  ADD CONSTRAINT "audit_logs_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "audit_logs_actor_user_id_fkey"
  FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Defence in depth: referenced business records must belong to the same tenant.
ALTER TABLE "users" ADD CONSTRAINT "users_id_organization_id_key" UNIQUE ("id", "organization_id");
ALTER TABLE "properties" ADD CONSTRAINT "properties_id_organization_id_key" UNIQUE ("id", "organization_id");
ALTER TABLE "leases" ADD CONSTRAINT "leases_id_organization_id_key" UNIQUE ("id", "organization_id");
ALTER TABLE "leases"
  ADD CONSTRAINT "leases_property_organization_fkey"
    FOREIGN KEY ("property_id", "organization_id") REFERENCES "properties"("id", "organization_id") ON DELETE RESTRICT,
  ADD CONSTRAINT "leases_tenant_organization_fkey"
    FOREIGN KEY ("tenant_id", "organization_id") REFERENCES "users"("id", "organization_id") ON DELETE RESTRICT;
ALTER TABLE "property_media"
  ADD CONSTRAINT "property_media_property_organization_fkey"
    FOREIGN KEY ("property_id", "organization_id") REFERENCES "properties"("id", "organization_id") ON DELETE CASCADE;
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_lease_organization_fkey"
    FOREIGN KEY ("lease_id", "organization_id") REFERENCES "leases"("id", "organization_id") ON DELETE RESTRICT;
ALTER TABLE "claims"
  ADD CONSTRAINT "claims_lease_organization_fkey"
    FOREIGN KEY ("lease_id", "organization_id") REFERENCES "leases"("id", "organization_id") ON DELETE RESTRICT,
  ADD CONSTRAINT "claims_tenant_organization_fkey"
    FOREIGN KEY ("tenant_id", "organization_id") REFERENCES "users"("id", "organization_id") ON DELETE RESTRICT;

CREATE FUNCTION prevent_audit_log_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit logs are append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_logs_append_only"
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

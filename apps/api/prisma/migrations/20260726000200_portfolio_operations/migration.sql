-- Additive production-oriented expansion. Existing property and claim rows stay valid.
CREATE TYPE "BuildingStatus" AS ENUM ('ACTIVE', 'ARCHIVED');
CREATE TYPE "UnitType" AS ENUM ('APARTMENT', 'HOUSE', 'OFFICE', 'RETAIL', 'PARKING', 'STORAGE', 'OTHER');
CREATE TYPE "StoredFileStatus" AS ENUM ('PENDING', 'READY', 'REJECTED', 'DELETED');
CREATE TYPE "LeaseDocumentKind" AS ENUM ('LEASE_CONTRACT', 'INVENTORY', 'NOTICE', 'RECEIPT', 'OTHER');
CREATE TYPE "LeaseDocumentStatus" AS ENUM ('DRAFT', 'GENERATING', 'READY', 'SIGNING', 'SIGNED', 'VOID', 'FAILED');
CREATE TYPE "SignatureRequestStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'DECLINED', 'EXPIRED', 'CANCELLED', 'FAILED');
CREATE TYPE "SignatureParticipantStatus" AS ENUM ('PENDING', 'SIGNED', 'DECLINED');
CREATE TYPE "ClaimEventType" AS ENUM ('CREATED', 'MESSAGE', 'STATUS_CHANGED', 'PRIORITY_CHANGED', 'ASSIGNED', 'ATTACHMENT_ADDED', 'AI_REVIEWED');
CREATE TYPE "ClaimEventVisibility" AS ENUM ('TENANT', 'INTERNAL');
CREATE TYPE "ChatConversationStatus" AS ENUM ('OPEN', 'CLOSED');
CREATE TYPE "ChatMessageRole" AS ENUM ('USER', 'ASSISTANT');
CREATE TYPE "ChatMessageStatus" AS ENUM ('QUEUED', 'COMPLETED', 'FAILED');

CREATE TABLE "buildings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "reference" VARCHAR(40) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "address_line_1" VARCHAR(200) NOT NULL,
  "address_line_2" VARCHAR(200),
  "city" VARCHAR(100) NOT NULL,
  "postal_code" VARCHAR(20),
  "country_code" CHAR(2) NOT NULL DEFAULT 'TN',
  "status" "BuildingStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "buildings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "buildings_country_code_check" CHECK ("country_code" ~ '^[A-Z]{2}$')
);

CREATE TABLE "floors" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "building_id" UUID NOT NULL,
  "level" INTEGER NOT NULL,
  "label" VARCHAR(80) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "floors_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "floors_level_check" CHECK ("level" BETWEEN -20 AND 250)
);

ALTER TABLE "properties"
  ADD COLUMN "building_id" UUID,
  ADD COLUMN "floor_id" UUID,
  ADD COLUMN "unit_number" VARCHAR(40),
  ADD COLUMN "unit_type" "UnitType" NOT NULL DEFAULT 'APARTMENT',
  ADD COLUMN "surface_m2" DECIMAL(10,2),
  ADD CONSTRAINT "properties_surface_m2_check"
    CHECK ("surface_m2" IS NULL OR "surface_m2" >= 0),
  ADD CONSTRAINT "properties_floor_requires_building_check"
    CHECK ("floor_id" IS NULL OR "building_id" IS NOT NULL);

CREATE TABLE "stored_files" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "created_by_user_id" UUID NOT NULL,
  "bucket" VARCHAR(100) NOT NULL,
  "object_key" VARCHAR(500) NOT NULL,
  "original_name" VARCHAR(255) NOT NULL,
  "declared_mime_type" VARCHAR(127) NOT NULL,
  "detected_mime_type" VARCHAR(127) NOT NULL,
  "size_bytes" INTEGER NOT NULL,
  "sha256" CHAR(64) NOT NULL,
  "status" "StoredFileStatus" NOT NULL DEFAULT 'PENDING',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ready_at" TIMESTAMP(3),
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "stored_files_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "stored_files_size_check" CHECK ("size_bytes" >= 0),
  CONSTRAINT "stored_files_sha256_check" CHECK ("sha256" ~ '^[a-f0-9]{64}$')
);

ALTER TABLE "property_media" ADD COLUMN "file_id" UUID;

ALTER TABLE "claims"
  ADD COLUMN "assigned_to_id" UUID,
  ADD COLUMN "first_responded_at" TIMESTAMP(3),
  ADD COLUMN "response_due_at" TIMESTAMP(3),
  ADD COLUMN "resolution_due_at" TIMESTAMP(3),
  ADD COLUMN "last_activity_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "closed_at" TIMESTAMP(3),
  ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT "claims_revision_check" CHECK ("revision" >= 0);

CREATE TABLE "claim_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "claim_id" UUID NOT NULL,
  "actor_user_id" UUID,
  "type" "ClaimEventType" NOT NULL,
  "visibility" "ClaimEventVisibility" NOT NULL DEFAULT 'TENANT',
  "message" TEXT,
  "metadata" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "claim_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "claim_attachments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "claim_id" UUID NOT NULL,
  "file_id" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "claim_attachments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lease_documents" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "lease_id" UUID NOT NULL,
  "created_by_user_id" UUID NOT NULL,
  "source_file_id" UUID,
  "signed_file_id" UUID,
  "kind" "LeaseDocumentKind" NOT NULL,
  "title" VARCHAR(180) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "template_version" VARCHAR(40),
  "status" "LeaseDocumentStatus" NOT NULL DEFAULT 'DRAFT',
  "rendered_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "lease_documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lease_documents_version_check" CHECK ("version" > 0)
);

CREATE TABLE "signature_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "document_id" UUID NOT NULL,
  "provider" VARCHAR(40) NOT NULL DEFAULT 'internal',
  "external_request_id" VARCHAR(160),
  "document_hash" CHAR(64) NOT NULL,
  "status" "SignatureRequestStatus" NOT NULL DEFAULT 'PENDING',
  "expires_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "signature_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "signature_requests_hash_check"
    CHECK ("document_hash" ~ '^[a-f0-9]{64}$')
);

CREATE TABLE "signature_participants" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "request_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "role" "UserRole" NOT NULL,
  "status" "SignatureParticipantStatus" NOT NULL DEFAULT 'PENDING',
  "signed_at" TIMESTAMP(3),
  "evidence" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "signature_participants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "chat_conversations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "lease_id" UUID,
  "claim_id" UUID,
  "title" VARCHAR(160),
  "status" "ChatConversationStatus" NOT NULL DEFAULT 'OPEN',
  "handoff_requested_at" TIMESTAMP(3),
  "handoff_resolved_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "chat_conversations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chat_conversations_one_context_check"
    CHECK (num_nonnulls("lease_id", "claim_id") <= 1),
  CONSTRAINT "chat_conversations_handoff_claim_check"
    CHECK ("handoff_requested_at" IS NULL OR "claim_id" IS NOT NULL),
  CONSTRAINT "chat_conversations_handoff_order_check"
    CHECK (
      "handoff_resolved_at" IS NULL
      OR (
        "handoff_requested_at" IS NOT NULL
        AND "handoff_resolved_at" >= "handoff_requested_at"
      )
    )
);

CREATE TABLE "chat_messages" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "conversation_id" UUID NOT NULL,
  "author_user_id" UUID,
  "client_request_id" VARCHAR(100),
  "role" "ChatMessageRole" NOT NULL,
  "status" "ChatMessageStatus" NOT NULL DEFAULT 'COMPLETED',
  "content" TEXT NOT NULL,
  "model" VARCHAR(100),
  "prompt_version" VARCHAR(40),
  "citations" JSONB,
  "error_code" VARCHAR(80),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "buildings_organization_id_reference_key"
  ON "buildings"("organization_id", "reference");
CREATE UNIQUE INDEX "buildings_id_organization_id_key"
  ON "buildings"("id", "organization_id");
CREATE INDEX "buildings_organization_id_status_idx"
  ON "buildings"("organization_id", "status");
CREATE UNIQUE INDEX "floors_organization_id_building_id_level_key"
  ON "floors"("organization_id", "building_id", "level");
CREATE UNIQUE INDEX "floors_id_organization_id_key"
  ON "floors"("id", "organization_id");
CREATE UNIQUE INDEX "floors_id_building_id_organization_id_key"
  ON "floors"("id", "building_id", "organization_id");
CREATE INDEX "floors_organization_id_building_id_idx"
  ON "floors"("organization_id", "building_id");
CREATE INDEX "properties_organization_id_building_id_floor_id_idx"
  ON "properties"("organization_id", "building_id", "floor_id");
CREATE UNIQUE INDEX "stored_files_organization_id_object_key_key"
  ON "stored_files"("organization_id", "object_key");
CREATE UNIQUE INDEX "stored_files_id_organization_id_key"
  ON "stored_files"("id", "organization_id");
CREATE INDEX "stored_files_organization_id_status_created_at_idx"
  ON "stored_files"("organization_id", "status", "created_at");
CREATE INDEX "claims_organization_id_assigned_to_id_status_idx"
  ON "claims"("organization_id", "assigned_to_id", "status");
CREATE UNIQUE INDEX "claims_id_organization_id_key"
  ON "claims"("id", "organization_id");
CREATE INDEX "claims_organization_id_response_due_at_resolution_due_at_idx"
  ON "claims"("organization_id", "response_due_at", "resolution_due_at");
CREATE INDEX "claim_events_organization_id_claim_id_created_at_idx"
  ON "claim_events"("organization_id", "claim_id", "created_at");
CREATE UNIQUE INDEX "claim_attachments_organization_id_claim_id_file_id_key"
  ON "claim_attachments"("organization_id", "claim_id", "file_id");
CREATE INDEX "claim_attachments_organization_id_claim_id_idx"
  ON "claim_attachments"("organization_id", "claim_id");
CREATE UNIQUE INDEX "lease_documents_organization_id_lease_id_kind_version_key"
  ON "lease_documents"("organization_id", "lease_id", "kind", "version");
CREATE UNIQUE INDEX "lease_documents_id_organization_id_key"
  ON "lease_documents"("id", "organization_id");
CREATE INDEX "lease_documents_organization_id_lease_id_status_idx"
  ON "lease_documents"("organization_id", "lease_id", "status");
CREATE UNIQUE INDEX "signature_requests_organization_id_provider_external_request_id_key"
  ON "signature_requests"("organization_id", "provider", "external_request_id");
CREATE UNIQUE INDEX "signature_requests_one_active_per_document_key"
  ON "signature_requests"("organization_id", "document_id")
  WHERE "status" IN ('PENDING', 'IN_PROGRESS');
CREATE UNIQUE INDEX "signature_requests_id_organization_id_key"
  ON "signature_requests"("id", "organization_id");
CREATE INDEX "signature_requests_organization_id_document_id_status_idx"
  ON "signature_requests"("organization_id", "document_id", "status");
CREATE UNIQUE INDEX "signature_participants_organization_id_request_id_user_id_key"
  ON "signature_participants"("organization_id", "request_id", "user_id");
CREATE INDEX "signature_participants_organization_id_user_id_status_idx"
  ON "signature_participants"("organization_id", "user_id", "status");
CREATE UNIQUE INDEX "chat_conversations_id_organization_id_key"
  ON "chat_conversations"("id", "organization_id");
CREATE INDEX "chat_conversations_organization_id_user_id_updated_at_idx"
  ON "chat_conversations"("organization_id", "user_id", "updated_at");
CREATE UNIQUE INDEX "chat_messages_organization_id_conversation_id_client_request_id_key"
  ON "chat_messages"("organization_id", "conversation_id", "client_request_id");
CREATE INDEX "chat_messages_organization_id_conversation_id_created_at_idx"
  ON "chat_messages"("organization_id", "conversation_id", "created_at");

ALTER TABLE "buildings"
  ADD CONSTRAINT "buildings_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "floors"
  ADD CONSTRAINT "floors_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "floors_building_id_fkey"
    FOREIGN KEY ("building_id") REFERENCES "buildings"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "floors_building_organization_fkey"
    FOREIGN KEY ("building_id", "organization_id")
    REFERENCES "buildings"("id", "organization_id") ON DELETE CASCADE;
ALTER TABLE "properties"
  ADD CONSTRAINT "properties_building_id_fkey"
    FOREIGN KEY ("building_id") REFERENCES "buildings"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "properties_floor_id_fkey"
    FOREIGN KEY ("floor_id") REFERENCES "floors"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "properties_building_organization_fkey"
    FOREIGN KEY ("building_id", "organization_id")
    REFERENCES "buildings"("id", "organization_id") ON DELETE RESTRICT,
  ADD CONSTRAINT "properties_floor_building_organization_fkey"
    FOREIGN KEY ("floor_id", "building_id", "organization_id")
    REFERENCES "floors"("id", "building_id", "organization_id")
    ON DELETE RESTRICT;
ALTER TABLE "stored_files"
  ADD CONSTRAINT "stored_files_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "stored_files_created_by_user_id_fkey"
    FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stored_files_creator_organization_fkey"
    FOREIGN KEY ("created_by_user_id", "organization_id")
    REFERENCES "users"("id", "organization_id") ON DELETE RESTRICT;
ALTER TABLE "property_media"
  ADD CONSTRAINT "property_media_file_id_fkey"
  FOREIGN KEY ("file_id") REFERENCES "stored_files"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "claims"
  ADD CONSTRAINT "claims_assigned_to_id_fkey"
  FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "claim_events"
  ADD CONSTRAINT "claim_events_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "claim_events_claim_id_fkey"
    FOREIGN KEY ("claim_id") REFERENCES "claims"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "claim_events_actor_user_id_fkey"
    FOREIGN KEY ("actor_user_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "claim_events_claim_organization_fkey"
    FOREIGN KEY ("claim_id", "organization_id")
    REFERENCES "claims"("id", "organization_id") ON DELETE CASCADE;
ALTER TABLE "claim_attachments"
  ADD CONSTRAINT "claim_attachments_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "claim_attachments_claim_id_fkey"
    FOREIGN KEY ("claim_id") REFERENCES "claims"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "claim_attachments_file_id_fkey"
    FOREIGN KEY ("file_id") REFERENCES "stored_files"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "claim_attachments_claim_organization_fkey"
    FOREIGN KEY ("claim_id", "organization_id")
    REFERENCES "claims"("id", "organization_id") ON DELETE CASCADE,
  ADD CONSTRAINT "claim_attachments_file_organization_fkey"
    FOREIGN KEY ("file_id", "organization_id")
    REFERENCES "stored_files"("id", "organization_id") ON DELETE RESTRICT;
ALTER TABLE "lease_documents"
  ADD CONSTRAINT "lease_documents_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "lease_documents_lease_id_fkey"
    FOREIGN KEY ("lease_id") REFERENCES "leases"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "lease_documents_created_by_user_id_fkey"
    FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "lease_documents_source_file_id_fkey"
    FOREIGN KEY ("source_file_id") REFERENCES "stored_files"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "lease_documents_signed_file_id_fkey"
    FOREIGN KEY ("signed_file_id") REFERENCES "stored_files"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "lease_documents_lease_organization_fkey"
    FOREIGN KEY ("lease_id", "organization_id")
    REFERENCES "leases"("id", "organization_id") ON DELETE RESTRICT,
  ADD CONSTRAINT "lease_documents_creator_organization_fkey"
    FOREIGN KEY ("created_by_user_id", "organization_id")
    REFERENCES "users"("id", "organization_id") ON DELETE RESTRICT,
  ADD CONSTRAINT "lease_documents_source_file_organization_fkey"
    FOREIGN KEY ("source_file_id", "organization_id")
    REFERENCES "stored_files"("id", "organization_id") ON DELETE RESTRICT,
  ADD CONSTRAINT "lease_documents_signed_file_organization_fkey"
    FOREIGN KEY ("signed_file_id", "organization_id")
    REFERENCES "stored_files"("id", "organization_id") ON DELETE RESTRICT;
ALTER TABLE "signature_requests"
  ADD CONSTRAINT "signature_requests_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "signature_requests_document_id_fkey"
    FOREIGN KEY ("document_id") REFERENCES "lease_documents"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "signature_requests_document_organization_fkey"
    FOREIGN KEY ("document_id", "organization_id")
    REFERENCES "lease_documents"("id", "organization_id") ON DELETE RESTRICT;
ALTER TABLE "signature_participants"
  ADD CONSTRAINT "signature_participants_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "signature_participants_request_id_fkey"
    FOREIGN KEY ("request_id") REFERENCES "signature_requests"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "signature_participants_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "signature_participants_request_organization_fkey"
    FOREIGN KEY ("request_id", "organization_id")
    REFERENCES "signature_requests"("id", "organization_id") ON DELETE CASCADE,
  ADD CONSTRAINT "signature_participants_user_organization_fkey"
    FOREIGN KEY ("user_id", "organization_id")
    REFERENCES "users"("id", "organization_id") ON DELETE RESTRICT;
ALTER TABLE "chat_conversations"
  ADD CONSTRAINT "chat_conversations_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "chat_conversations_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "chat_conversations_lease_id_fkey"
    FOREIGN KEY ("lease_id") REFERENCES "leases"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "chat_conversations_claim_id_fkey"
    FOREIGN KEY ("claim_id") REFERENCES "claims"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "chat_conversations_user_organization_fkey"
    FOREIGN KEY ("user_id", "organization_id")
    REFERENCES "users"("id", "organization_id") ON DELETE CASCADE,
  ADD CONSTRAINT "chat_conversations_lease_organization_fkey"
    FOREIGN KEY ("lease_id", "organization_id")
    REFERENCES "leases"("id", "organization_id") ON DELETE RESTRICT,
  ADD CONSTRAINT "chat_conversations_claim_organization_fkey"
    FOREIGN KEY ("claim_id", "organization_id")
    REFERENCES "claims"("id", "organization_id") ON DELETE RESTRICT;
ALTER TABLE "chat_messages"
  ADD CONSTRAINT "chat_messages_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "chat_messages_conversation_id_fkey"
    FOREIGN KEY ("conversation_id") REFERENCES "chat_conversations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "chat_messages_author_user_id_fkey"
    FOREIGN KEY ("author_user_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "chat_messages_conversation_organization_fkey"
    FOREIGN KEY ("conversation_id", "organization_id")
    REFERENCES "chat_conversations"("id", "organization_id") ON DELETE CASCADE;

-- BES-01 à BES-07 : indexation, alertes, retenue à la source, attributs du
-- bien, renouvellement et résiliation.

-- BES-07 : une résiliation anticipée se distingue d'une fin de terme.
ALTER TYPE "LeaseStatus" ADD VALUE IF NOT EXISTS 'TERMINATED';

CREATE TYPE "DepositSettlement" AS ENUM ('RESTITUTED', 'WITHHELD', 'PARTIAL');
CREATE TYPE "WithholdingBase" AS ENUM ('TTC', 'NONE');
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'EMAIL', 'SMS');
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- BES-03 : les taux sont des données modifiables, jamais du code.
CREATE TABLE "tax_withholding_rates" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "code" VARCHAR(24) NOT NULL,
    "label" VARCHAR(200) NOT NULL,
    "rate_percent" DECIMAL(6,3) NOT NULL,
    "base" "WithholdingBase" NOT NULL DEFAULT 'TTC',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "tax_withholding_rates_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tax_withholding_rates_organization_id_code_key"
    ON "tax_withholding_rates"("organization_id", "code");
CREATE UNIQUE INDEX "tax_withholding_rates_id_organization_id_key"
    ON "tax_withholding_rates"("id", "organization_id");
CREATE INDEX "tax_withholding_rates_organization_id_is_active_idx"
    ON "tax_withholding_rates"("organization_id", "is_active");

ALTER TABLE "tax_withholding_rates"
    ADD CONSTRAINT "tax_withholding_rates_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- BES-04 : catalogue d'équipements par organisation.
CREATE TABLE "amenity_options" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "amenity_options_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "amenity_options_organization_id_code_key"
    ON "amenity_options"("organization_id", "code");
CREATE INDEX "amenity_options_organization_id_is_active_sort_order_idx"
    ON "amenity_options"("organization_id", "is_active", "sort_order");

ALTER TABLE "amenity_options"
    ADD CONSTRAINT "amenity_options_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "property_amenities" (
    "property_id" UUID NOT NULL,
    "amenity_id" UUID NOT NULL,
    CONSTRAINT "property_amenities_pkey" PRIMARY KEY ("property_id", "amenity_id")
);

ALTER TABLE "property_amenities"
    ADD CONSTRAINT "property_amenities_property_id_fkey"
    FOREIGN KEY ("property_id") REFERENCES "properties"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "property_amenities"
    ADD CONSTRAINT "property_amenities_amenity_id_fkey"
    FOREIGN KEY ("amenity_id") REFERENCES "amenity_options"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- BES-01 : chaque révision annuelle est conservée.
CREATE TABLE "lease_rent_revisions" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "lease_id" UUID NOT NULL,
    "contract_year" INTEGER NOT NULL,
    "previous_rent" DECIMAL(12,2) NOT NULL,
    "new_rent" DECIMAL(12,2) NOT NULL,
    "rate_percent" DECIMAL(6,3) NOT NULL,
    "effective_at" DATE NOT NULL,
    "applied_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lease_rent_revisions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "lease_rent_revisions_lease_id_contract_year_key"
    ON "lease_rent_revisions"("lease_id", "contract_year");
CREATE INDEX "lease_rent_revisions_organization_id_effective_at_idx"
    ON "lease_rent_revisions"("organization_id", "effective_at");

ALTER TABLE "lease_rent_revisions"
    ADD CONSTRAINT "lease_rent_revisions_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lease_rent_revisions"
    ADD CONSTRAINT "lease_rent_revisions_lease_id_fkey"
    FOREIGN KEY ("lease_id") REFERENCES "leases"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- BES-02 : journal d'envoi des alertes d'augmentation.
CREATE TABLE "rent_increase_notifications" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "revision_id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "channel" "NotificationChannel" NOT NULL,
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "lead_days" INTEGER NOT NULL,
    "scheduled_for" DATE NOT NULL,
    "sent_at" TIMESTAMP(3),
    "failure_reason" VARCHAR(300),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "rent_increase_notifications_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "rent_increase_notifications_revision_recipient_channel_key"
    ON "rent_increase_notifications"("revision_id", "recipient_id", "channel");
CREATE INDEX "rent_increase_notifications_org_status_scheduled_idx"
    ON "rent_increase_notifications"("organization_id", "status", "scheduled_for");

ALTER TABLE "rent_increase_notifications"
    ADD CONSTRAINT "rent_increase_notifications_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rent_increase_notifications"
    ADD CONSTRAINT "rent_increase_notifications_revision_id_fkey"
    FOREIGN KEY ("revision_id") REFERENCES "lease_rent_revisions"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rent_increase_notifications"
    ADD CONSTRAINT "rent_increase_notifications_recipient_id_fkey"
    FOREIGN KEY ("recipient_id") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- BES-04 : attributs du bien.
ALTER TABLE "properties"
    ADD COLUMN "is_furnished" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "notes" TEXT;

-- BES-01, BES-03, BES-04, BES-06, BES-07 : colonnes du bail.
ALTER TABLE "leases"
    ADD COLUMN "base_rent" DECIMAL(12,2),
    ADD COLUMN "indexation_rate_percent" DECIMAL(6,3) NOT NULL DEFAULT 5,
    ADD COLUMN "indexation_starts_at" DATE,
    ADD COLUMN "last_indexed_at" DATE,
    ADD COLUMN "withholding_rate_id" UUID,
    ADD COLUMN "deposit_months" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN "renewed_from_lease_id" UUID,
    ADD COLUMN "termination_reason" VARCHAR(300),
    ADD COLUMN "termination_effective_at" DATE,
    ADD COLUMN "notice_period_days" INTEGER,
    ADD COLUMN "deposit_settlement" "DepositSettlement",
    ADD COLUMN "deposit_withheld" DECIMAL(12,2);

-- Les baux existants n'ont pas encore été indexés : leur loyer courant est
-- aussi leur loyer de base. La colonne devient obligatoire une fois remplie.
UPDATE "leases" SET "base_rent" = "monthly_rent" WHERE "base_rent" IS NULL;
ALTER TABLE "leases" ALTER COLUMN "base_rent" SET NOT NULL;

ALTER TABLE "leases"
    ADD CONSTRAINT "leases_withholding_rate_id_fkey"
    FOREIGN KEY ("withholding_rate_id") REFERENCES "tax_withholding_rates"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "leases"
    ADD CONSTRAINT "leases_renewed_from_lease_id_fkey"
    FOREIGN KEY ("renewed_from_lease_id") REFERENCES "leases"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

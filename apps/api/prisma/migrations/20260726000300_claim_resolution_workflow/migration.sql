ALTER TYPE "ClaimEventType" ADD VALUE IF NOT EXISTS 'RESOLUTION_PROPOSED';
ALTER TYPE "ClaimEventType" ADD VALUE IF NOT EXISTS 'RESOLUTION_CONFIRMED';
ALTER TYPE "ClaimEventType" ADD VALUE IF NOT EXISTS 'REOPENED';
ALTER TYPE "ClaimEventType" ADD VALUE IF NOT EXISTS 'RATED';
ALTER TYPE "ClaimEventType" ADD VALUE IF NOT EXISTS 'APPOINTMENT_SCHEDULED';

ALTER TABLE "claims"
  ADD COLUMN "resolution_summary" TEXT,
  ADD COLUMN "resolution_confirmed_at" TIMESTAMP(3),
  ADD COLUMN "satisfaction_rating" INTEGER,
  ADD COLUMN "scheduled_at" TIMESTAMP(3),
  ADD CONSTRAINT "claims_satisfaction_rating_check"
    CHECK (
      "satisfaction_rating" IS NULL
      OR "satisfaction_rating" BETWEEN 1 AND 5
    );

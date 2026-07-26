-- Prevent two active signing workflows from being opened for the same document.
-- IF NOT EXISTS keeps this migration safe for environments that already received
-- the equivalent index while the portfolio migration was being stabilized.
CREATE UNIQUE INDEX IF NOT EXISTS "signature_requests_one_active_per_document_key"
  ON "signature_requests"("organization_id", "document_id")
  WHERE "status" IN ('PENDING', 'IN_PROGRESS');

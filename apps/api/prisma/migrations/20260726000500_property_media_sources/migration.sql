ALTER TABLE "property_media"
  ADD COLUMN "external_url" VARCHAR(2048),
  ADD COLUMN "alt_text" VARCHAR(255),
  ADD COLUMN "credit_name" VARCHAR(160),
  ADD COLUMN "credit_url" VARCHAR(2048);

CREATE INDEX "property_media_organization_id_property_id_kind_sort_order_idx"
  ON "property_media"("organization_id", "property_id", "kind", "sort_order");

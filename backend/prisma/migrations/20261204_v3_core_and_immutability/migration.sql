-- Wizr v3 Core Baseline Migration & `ingested_at` Immutability Trigger (Idempotent)

-- 1. Ensure immutable `ingested_at` backfill from `created_at` where missing
UPDATE "mentions"
SET "ingested_at" = "created_at"
WHERE "ingested_at" IS NULL;

-- 2. Database-level trigger preventing `ingested_at` overwrite on reimport/update
CREATE OR REPLACE FUNCTION protect_mentions_ingested_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.ingested_at := OLD.ingested_at;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_protect_mentions_ingested_at ON "mentions";
CREATE TRIGGER trg_protect_mentions_ingested_at
BEFORE UPDATE ON "mentions"
FOR EACH ROW
EXECUTE FUNCTION protect_mentions_ingested_at();

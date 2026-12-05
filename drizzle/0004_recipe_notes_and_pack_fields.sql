ALTER TABLE "ingredients" ADD COLUMN IF NOT EXISTS "pack_amount" double precision DEFAULT 0 NOT NULL;
ALTER TABLE "ingredients" ADD COLUMN IF NOT EXISTS "pack_price" double precision DEFAULT 0 NOT NULL;
ALTER TABLE "recipes" ADD COLUMN IF NOT EXISTS "notes" text DEFAULT '' NOT NULL;

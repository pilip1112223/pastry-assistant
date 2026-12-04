ALTER TABLE "recipes" ADD COLUMN IF NOT EXISTS "category" text DEFAULT 'cake' NOT NULL;
CREATE INDEX IF NOT EXISTS "recipes_user_id_category_idx" ON "recipes" USING btree ("user_id", "category");

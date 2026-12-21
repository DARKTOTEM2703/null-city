ALTER TABLE app_users
  ADD COLUMN IF NOT EXISTS alpha_slot smallint;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'app_users_alpha_slot_check'
      AND conrelid = 'app_users'::regclass
  ) THEN
    ALTER TABLE app_users
      ADD CONSTRAINT app_users_alpha_slot_check
      CHECK (alpha_slot IS NULL OR alpha_slot IN (1, 2));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS app_users_alpha_slot_unique
  ON app_users(alpha_slot)
  WHERE alpha_slot IS NOT NULL;

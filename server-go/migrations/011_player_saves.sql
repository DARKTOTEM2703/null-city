CREATE TABLE IF NOT EXISTS player_saves (
  player_id text PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
  rev integer NOT NULL DEFAULT 1 CHECK (rev > 0),
  save jsonb NOT NULL CHECK (jsonb_typeof(save) = 'object' AND octet_length(save::text) <= 8192),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nullcity_app') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO nullcity_app';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE ON player_saves TO nullcity_app';
  END IF;
END $$;

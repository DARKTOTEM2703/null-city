CREATE TABLE IF NOT EXISTS player_story_checkpoints (
  player_id text PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
  checkpoint text NOT NULL CHECK (checkpoint IN ('wake','nova','mystery','generator','puzzle','lesson','practice','reward','social')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nullcity_app') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO nullcity_app';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE ON player_story_checkpoints TO nullcity_app';
  END IF;
END $$;

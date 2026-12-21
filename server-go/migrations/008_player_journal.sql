CREATE TABLE IF NOT EXISTS player_preferences (
  player_id text PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (octet_length(preferences::text) <= 8192)
);

CREATE TABLE IF NOT EXISTS notebook_entries (
  id bigserial PRIMARY KEY,
  owner_id text NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  room_id text REFERENCES game_rooms(id) ON DELETE CASCADE,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','shared')),
  category text NOT NULL CHECK (category IN ('note','code','error','question','glossary','english','review','interview','evidence')),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  tags jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(tags)='array'),
  concept text NOT NULL DEFAULT '' CHECK (length(concept) <= 100),
  district smallint CHECK (district BETWEEN 1 AND 20),
  level smallint CHECK (level BETWEEN 1 AND 6),
  language text NOT NULL DEFAULT 'text',
  body text NOT NULL CHECK (octet_length(body) <= 6000),
  review_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((visibility = 'private' AND room_id IS NULL) OR (visibility = 'shared' AND room_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS notebook_owner_recent_idx ON notebook_entries(owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS notebook_shared_room_recent_idx ON notebook_entries(room_id, updated_at DESC) WHERE visibility='shared';

CREATE TABLE IF NOT EXISTS notebook_practice_events (
  id bigserial PRIMARY KEY,
  player_id text NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  district smallint NOT NULL CHECK (district BETWEEN 1 AND 20),
  level smallint NOT NULL CHECK (level BETWEEN 1 AND 6),
  activity text NOT NULL CHECK (activity IN ('write','rebuild','debug','predict','transfer','explain')),
  concept text NOT NULL DEFAULT '' CHECK (length(concept) <= 100),
  hints_used smallint NOT NULL DEFAULT 0 CHECK (hints_used BETWEEN 0 AND 20),
  result text NOT NULL DEFAULT 'not-evaluated' CHECK (result = 'not-evaluated'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notebook_practice_player_recent_idx ON notebook_practice_events(player_id, created_at DESC);

-- The Cloud Run runtime role is intentionally not the migration owner. Grant
-- only the operations used by the authenticated preferences and notebook APIs.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nullcity_app') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO nullcity_app';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE ON player_preferences, notebook_entries TO nullcity_app';
    EXECUTE 'GRANT SELECT, INSERT ON notebook_practice_events TO nullcity_app';
    EXECUTE 'GRANT USAGE, SELECT ON SEQUENCE notebook_entries_id_seq, notebook_practice_events_id_seq TO nullcity_app';
  END IF;
END $$;

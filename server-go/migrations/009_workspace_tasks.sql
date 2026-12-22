CREATE TABLE IF NOT EXISTS workspace_tasks (
  id bigserial PRIMARY KEY,
  owner_id text NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  room_id text REFERENCES game_rooms(id) ON DELETE CASCADE,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','shared')),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  details text NOT NULL DEFAULT '' CHECK (octet_length(details) <= 3000),
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','doing','done')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high')),
  due_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((visibility = 'private' AND room_id IS NULL) OR (visibility = 'shared' AND room_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS workspace_tasks_owner_status_idx ON workspace_tasks(owner_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS workspace_tasks_shared_room_idx ON workspace_tasks(room_id, status, updated_at DESC) WHERE visibility='shared';

-- The runtime may manipulate tasks only through authenticated, owner-checked APIs.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nullcity_app') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO nullcity_app';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON workspace_tasks TO nullcity_app';
    EXECUTE 'GRANT USAGE, SELECT ON SEQUENCE workspace_tasks_id_seq TO nullcity_app';
  END IF;
END $$;

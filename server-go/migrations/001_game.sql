CREATE TABLE IF NOT EXISTS app_users (
  id text PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 80),
  display_name text NOT NULL CHECK (length(display_name) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS game_rooms (
  id text PRIMARY KEY CHECK (id ~ '^[A-Z0-9]{4,8}$'),
  invite_hash text NOT NULL,
  owner_id text NOT NULL REFERENCES app_users(id),
  status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS room_members (
  room_id text NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES app_users(id),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(room_id,user_id)
);
CREATE TABLE IF NOT EXISTS player_progress (
  player_id text NOT NULL REFERENCES app_users(id),
  district smallint NOT NULL CHECK(district BETWEEN 1 AND 20),
  level smallint NOT NULL CHECK(level BETWEEN 1 AND 6),
  completed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(player_id,district,level)
);
CREATE TABLE IF NOT EXISTS inventory (
  player_id text NOT NULL REFERENCES app_users(id), item_id text NOT NULL,
  quantity integer NOT NULL DEFAULT 0 CHECK(quantity >= 0), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(player_id,item_id)
);
CREATE TABLE IF NOT EXISTS matches (
  id text PRIMARY KEY REFERENCES game_rooms(id), started_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz
);

CREATE TABLE IF NOT EXISTS player_wallets (
  player_id text PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
  coins integer NOT NULL DEFAULT 0 CHECK (coins BETWEEN 0 AND 1000000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO player_wallets(player_id, coins)
SELECT id, 0 FROM app_users
ON CONFLICT (player_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS room_apartments (
  room_id text PRIMARY KEY REFERENCES game_rooms(id) ON DELETE CASCADE,
  furniture_id text NOT NULL DEFAULT 'sofa-basic' CHECK (furniture_id IN ('sofa-basic','sofa-neon')),
  lighting_id text NOT NULL DEFAULT 'lamp-warm' CHECK (lighting_id IN ('lamp-warm','lamp-cyan')),
  pet_style text NOT NULL DEFAULT 'bot-cyan' CHECK (pet_style IN ('bot-cyan','bot-rose')),
  updated_by text REFERENCES app_users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS room_apartment_unlocks (
  room_id text NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
  item_id text NOT NULL CHECK (item_id IN ('sofa-neon','lamp-cyan','bot-rose')),
  unlocked_by text NOT NULL REFERENCES app_users(id),
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(room_id, item_id)
);

CREATE TABLE IF NOT EXISTS apartment_mission_contributions (
  room_id text NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
  mission_id text NOT NULL,
  player_id text NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  contributed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(room_id, mission_id, player_id)
);

CREATE TABLE IF NOT EXISTS apartment_reward_claims (
  room_id text NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
  mission_id text NOT NULL,
  player_id text NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  coins integer NOT NULL CHECK (coins > 0),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(room_id, mission_id, player_id)
);

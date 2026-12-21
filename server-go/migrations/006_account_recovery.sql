CREATE TABLE IF NOT EXISTS user_recovery_codes (
  user_id text PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE INDEX IF NOT EXISTS user_recovery_codes_active_idx
  ON user_recovery_codes(token_hash, expires_at)
  WHERE revoked_at IS NULL;

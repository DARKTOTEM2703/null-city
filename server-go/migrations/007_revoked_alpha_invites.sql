CREATE TABLE IF NOT EXISTS revoked_alpha_invites (
  code_hash text PRIMARY KEY,
  revoked_at timestamptz NOT NULL DEFAULT now()
);

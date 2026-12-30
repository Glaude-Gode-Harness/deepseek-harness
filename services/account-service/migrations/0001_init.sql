-- AI OS account service — Agency Foundation Phase 1 (phone-only identity).
-- Applies only to the new D1 database `aios-account-service`.
-- Times are ISO-8601 UTC strings. No foreign keys are assumed enforced; application code checks references.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  phone_e164 TEXT NOT NULL UNIQUE,
  email TEXT,
  display_name TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'paid')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otp_starts (
  id TEXT PRIMARY KEY,
  phone_e164 TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('signin', 'invite')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_starts_phone ON otp_starts (phone_e164, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL DEFAULT 'agency' CHECK (type IN ('agency')),
  name TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS group_members (
  group_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'customer')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  invited_by TEXT,
  joined_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_group_members_user ON group_members (user_id);

CREATE TABLE IF NOT EXISTS group_invitations (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  inviter_user_id TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email')),
  target_phone_e164 TEXT NOT NULL,
  target_email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'customer')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'revoked', 'expired')),
  accepted_by TEXT,
  accepted_at TEXT,
  created_at TEXT NOT NULL,
  last_sent_at TEXT,
  send_count INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_group_invitations_pending
  ON group_invitations (group_id, target_phone_e164) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_group_invitations_group ON group_invitations (group_id, created_at);
CREATE INDEX IF NOT EXISTS idx_group_invitations_expires ON group_invitations (expires_at);

CREATE TABLE IF NOT EXISTS group_events (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  actor_user_id TEXT,
  event TEXT NOT NULL,
  target_user_id TEXT,
  detail TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_group_events_group ON group_events (group_id, at);

CREATE TABLE IF NOT EXISTS invitation_events (
  id TEXT PRIMARY KEY,
  invitation_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  actor_user_id TEXT,
  event TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_invitation_events_invitation ON invitation_events (invitation_id, at);

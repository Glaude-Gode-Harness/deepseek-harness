-- Policy snapshot audit table. settings/repo-rules.json remains the runtime source of truth.
-- @prov ENT-POLICY
CREATE TABLE IF NOT EXISTS repo_rule_policy (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  -- @prov FLD-POLICY-VERSION
  policy_version INTEGER NOT NULL CHECK (policy_version = 1),
  -- @prov FLD-POLICY-SHA256
  sha256 TEXT NOT NULL CHECK (length(sha256) = 64),
  -- @prov FLD-POLICY-VALIDATED-AT
  validated_at TEXT NOT NULL
);

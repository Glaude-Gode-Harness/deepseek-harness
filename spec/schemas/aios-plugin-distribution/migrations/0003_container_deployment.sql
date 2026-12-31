-- T-922 container deployment local projection (derived, rebuildable, never authoritative).
--
-- The authoritative records are the committed JSON deployment manifest
-- (docs/containers/dsh-bundle-aios-desktop.manifest.json, aios.container-deployment/1),
-- the portable deployment artifact (docs/containers/dsh-bundle-aios-desktop.container-artifact.json,
-- aios.container-deployment-artifact/1) and the live DSH storage document aios_containers.
-- These tables exist so the JSON Schemas, the fork_repo request/response contract and the
-- rollback path can be exercised on the real node:sqlite engine (test/container-schemas.test.mjs);
-- no production runtime path writes them.
--
-- @prov ENT-CONTAINER, FLD-CONTAINER-ID, FLD-CONTAINER-STATUS

CREATE TABLE IF NOT EXISTS container_deployments (
  deployment_id TEXT PRIMARY KEY,
  schema_id TEXT NOT NULL CHECK (schema_id = 'aios.container-deployment/1'),
  product_name TEXT NOT NULL,
  product_key TEXT NOT NULL,
  artifact_path TEXT NOT NULL CHECK (artifact_path LIKE 'docs/containers/%.json'),
  provider_count INTEGER NOT NULL DEFAULT 1 CHECK (provider_count >= 0),
  manifest_json TEXT NOT NULL,
  recorded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS container_deployment_artifacts (
  artifact_id TEXT PRIMARY KEY,
  deployment_id TEXT NOT NULL,
  digest TEXT NOT NULL CHECK (length(digest) = 64),
  generated_at TEXT NOT NULL,
  artifact_json TEXT NOT NULL,
  FOREIGN KEY (deployment_id) REFERENCES container_deployments(deployment_id)
);

CREATE TABLE IF NOT EXISTS container_fork_requests (
  request_id TEXT PRIMARY KEY,
  container_id TEXT NOT NULL CHECK (container_id LIKE 'cnt_%'),
  target_kind TEXT NOT NULL CHECK (target_kind IN ('repo', 'cwd', 'root', 'remote')),
  target_ref TEXT NOT NULL CHECK (length(target_ref) > 0),
  requested_branch TEXT,
  override_fields_json TEXT NOT NULL DEFAULT '[]',
  recorded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS container_fork_responses (
  response_id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  allowed INTEGER NOT NULL CHECK (allowed IN (0, 1)),
  rule_id TEXT,
  response_json TEXT NOT NULL,
  FOREIGN KEY (request_id) REFERENCES container_fork_requests(request_id)
);

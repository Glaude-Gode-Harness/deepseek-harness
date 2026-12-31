-- Local, rebuildable projection of the first-class Container store and the staged
-- MCP connection OAuth/allowedTools fields (T-866 / REP-020). Not a source of truth:
-- the DSH storage domains aios_containers (single global document) and
-- aios_watchdog_connections (single global document) are authoritative; these
-- tables are derived from those documents for inspection and never read back as
-- authority. The legacy aios_chat_container mirror is not projected.
-- @prov ENT-CONTAINER, ENT-CONTAINERS-DOC, ENT-CONNECTION-OAUTH

-- One row per aios_containers.containers[<id>] value (container-record.schema.json).
-- Nested objects are canonical JSON text; container_id is the record id.
-- @prov ENT-CONTAINER, FLD-CONTAINER-ID, FLD-CONTAINER-STATUS, FLD-CONTAINER-POLICY, FLD-CONTAINER-BINDINGS, FLD-CONTAINER-ATTACHMENTS, FLD-CONTAINER-GRANTS
CREATE TABLE IF NOT EXISTS container_records (
  container_id TEXT PRIMARY KEY,
  schema TEXT NOT NULL CHECK (schema = 'aios.container/1'),
  name TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision >= 1),
  owner TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','paused','closed')),
  mode TEXT NOT NULL CHECK (mode IN ('developer','player')),
  kind TEXT NOT NULL DEFAULT 'container' CHECK (kind IN ('container','super-container')),
  parent_id TEXT,
  key TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  resources_json TEXT NOT NULL,
  github_json TEXT NOT NULL DEFAULT '[]',
  github_validation_json TEXT NOT NULL DEFAULT '{}',
  policy_json TEXT NOT NULL,
  access_json TEXT NOT NULL,
  attachments_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_container_records_status ON container_records(status);
CREATE INDEX IF NOT EXISTS idx_container_records_owner ON container_records(owner);

-- The aios_containers single global document envelope (containers-document.schema.json).
-- The containers map is projected as rows in container_records; default_container_id
-- references a projected record when set (NULL when there is no default).
-- @prov ENT-CONTAINERS-DOC, FLD-CONTAINERS-REVISION, FLD-CONTAINER-ROLE-GRANTS
CREATE TABLE IF NOT EXISTS container_documents (
  domain TEXT PRIMARY KEY CHECK (domain = 'aios_containers'),
  version INTEGER NOT NULL CHECK (version = 1),
  revision INTEGER NOT NULL CHECK (revision >= 0),
  default_container_id TEXT,
  role_grants_json TEXT NOT NULL,
  FOREIGN KEY (default_container_id) REFERENCES container_records(container_id) ON DELETE SET NULL
);

-- One row per aios_watchdog_connections.connections[<name>] value
-- (connection-oauth.schema.json). Only references are stored: token_ref is a Vault
-- secret name and oauth_credential_key is an mcp-client/<id> key; no token value,
-- OAuth grant, client secret or Authorization header is ever stored or projected.
-- @prov ENT-CONNECTION-OAUTH, FLD-CONNECTION-OAUTH, FLD-CONNECTION-ALLOWED-TOOLS
CREATE TABLE IF NOT EXISTS connection_records (
  connection_name TEXT PRIMARY KEY,
  transport TEXT NOT NULL CHECK (transport IN ('streamable-http','stdio')),
  url TEXT NOT NULL,
  command TEXT NOT NULL,
  args_json TEXT NOT NULL,
  cwd TEXT NOT NULL,
  auth TEXT NOT NULL CHECK (auth IN ('none','token','oauth')),
  token_ref TEXT,
  oauth_credential_key TEXT,
  oauth_client_id TEXT,
  oauth_scope TEXT,
  allowed_tools_json TEXT,
  enabled INTEGER NOT NULL CHECK (enabled IN (0,1)),
  updated_at TEXT NOT NULL,
  CHECK ((auth = 'oauth' AND oauth_credential_key IS NOT NULL) OR (auth <> 'oauth' AND oauth_credential_key IS NULL AND oauth_client_id IS NULL AND oauth_scope IS NULL)),
  CHECK ((auth = 'token' AND token_ref IS NOT NULL) OR (auth <> 'token' AND token_ref IS NULL)),
  CHECK (transport = 'streamable-http' OR auth = 'none')
);
CREATE INDEX IF NOT EXISTS idx_connection_records_auth ON connection_records(auth);
CREATE INDEX IF NOT EXISTS idx_connection_records_transport ON connection_records(transport);

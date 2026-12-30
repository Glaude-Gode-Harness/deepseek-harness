-- Local, rebuildable gate/inventory cache. Not the published registry and not a source of truth.
-- @prov ENT-INVENTORY, FLD-INVENTORY-ID, FLD-INVENTORY-KIND, FLD-INVENTORY-TARGET
CREATE TABLE IF NOT EXISTS inventory_items (
  item_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  repo TEXT NOT NULL,
  path TEXT NOT NULL,
  name TEXT NOT NULL,
  version TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('bundle','plain-cordis','skill','app','harness','governance','reference','archive')),
  dsh_bundle_patch TEXT,
  engines_dsh TEXT,
  owner_plane TEXT,
  target_action TEXT NOT NULL CHECK (target_action IN ('ship','extract','adapt','hold','archive','exclude')),
  source_commit TEXT,
  notes TEXT,
  classification_status TEXT NOT NULL CHECK (classification_status IN ('classified','unclassified','blocked')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inventory_items_run ON inventory_items(run_id);
CREATE INDEX IF NOT EXISTS idx_inventory_items_kind ON inventory_items(kind);

-- @prov ENT-GATE, FLD-GATE-RESULT, FLD-GATE-DIGEST
CREATE TABLE IF NOT EXISTS gate_runs (
  run_id TEXT PRIMARY KEY,
  bundle_path TEXT NOT NULL,
  manifest_digest TEXT NOT NULL,
  registry_digest TEXT,
  result TEXT NOT NULL CHECK (result IN ('pass','fail')),
  checks_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gate_runs_bundle ON gate_runs(bundle_path);

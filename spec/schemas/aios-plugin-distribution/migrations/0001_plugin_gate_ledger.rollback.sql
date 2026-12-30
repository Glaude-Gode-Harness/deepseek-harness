-- Rollback for the local derived plugin gate ledger only.
-- @prov ENT-GATE, ENT-INVENTORY
DROP TABLE IF EXISTS gate_runs;
DROP TABLE IF EXISTS inventory_items;

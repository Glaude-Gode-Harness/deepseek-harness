# Schema derivation map

The authoritative machine-readable contracts for this slice are under `spec/schemas/aios-plugin-distribution/`.

| Contract | Entity / purpose | SQL cache table (local only) | Research entries |
|---|---|---|---|
| `bundle-manifest.schema.json` | Gate subset of a DSH bundle `package.json`: identity, version, `dsh.bundle.patch`, `engines.dsh`, files, exports | — (file contract) | `ENT-BUNDLE-MANIFEST`, `FLD-MANIFEST-NAME`, `FLD-MANIFEST-ENGINES`, `FLD-MANIFEST-BUNDLE` |
| `bundle-locale.schema.json` | Locale meta title/description/detail and packaging-detail path | — (file contract) | `ENT-BUNDLE-LOCALE`, `FLD-LOCALE-DETAIL` |
| `market-index.schema.json` | Official DSH format-1 market index, specialized with strict unknown-field rejection and no `dist-tags` | — (file contract) | `ENT-MARKET-INDEX`, `FLD-MARKET-VERSION`, `FLD-MARKET-SOURCE`, `FLD-MARKET-ENGINES` |
| `inventory-record.schema.json` | One classified inventory row (repo, path, kind, owner plane, target action) | `inventory_items` | `ENT-INVENTORY`, `FLD-INVENTORY-ID`, `FLD-INVENTORY-KIND`, `FLD-INVENTORY-TARGET` |
| `gate-run.schema.json` | One pass/fail bundle-gate or parity run with digests and checks | `gate_runs` | `ENT-GATE`, `FLD-GATE-RESULT`, `FLD-GATE-DIGEST` |

## Migration and cache

- `migrations/0001_plugin_gate_ledger.sql` creates the local derived tables `inventory_items` and `gate_runs`; the rollback drops them.
- The SQLite database is a **rebuildable local cache** (default under `.cache/aios-plugin-gate/`), not a published artifact and not a source of truth. Package manifests are canonical for bundle metadata; `registry/index.json` is the canonical published-version source and is derived from the manifests; docs/icons are checked for existence against the package.
- Research justification: `ENT-INVENTORY` and `ENT-GATE` with their field entries; SQL migration and JSON Schema `$comment`/`@prov` tags name them.

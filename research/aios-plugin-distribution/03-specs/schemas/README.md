# Schema derivation map

The authoritative machine-readable contracts for this slice are under `spec/schemas/aios-plugin-distribution/`.

| Contract | Entity / purpose | SQL cache table (local only) | Research entries |
|---|---|---|---|
| `bundle-manifest.schema.json` | Gate subset of a DSH bundle `package.json`: identity, version, `dsh.bundle.patch`, `engines.dsh`, files, exports | — (file contract) | `ENT-BUNDLE-MANIFEST`, `FLD-MANIFEST-NAME`, `FLD-MANIFEST-ENGINES`, `FLD-MANIFEST-BUNDLE` |
| `bundle-locale.schema.json` | Locale meta title/description/detail and packaging-detail path | — (file contract) | `ENT-BUNDLE-LOCALE`, `FLD-LOCALE-DETAIL` |
| `market-index.schema.json` | Official DSH format-1 market index, specialized with strict unknown-field rejection and no `dist-tags` | — (file contract) | `ENT-MARKET-INDEX`, `FLD-MARKET-VERSION`, `FLD-MARKET-SOURCE`, `FLD-MARKET-ENGINES` |
| `inventory-record.schema.json` | One classified inventory row (repo, path, kind, owner plane, target action) | `inventory_items` | `ENT-INVENTORY`, `FLD-INVENTORY-ID`, `FLD-INVENTORY-KIND`, `FLD-INVENTORY-TARGET` |
| `gate-run.schema.json` | One pass/fail bundle-gate or parity run with digests and checks | `gate_runs` | `ENT-GATE`, `FLD-GATE-RESULT`, `FLD-GATE-DIGEST` |
| `container-record.schema.json` | T-866 `aios.container/1` record: identity, owner, lifecycle status/mode, kind (`container`\|`super-container`), parentId, commit-pinned GitHub file pins (`github[]`) and `githubValidation`, key, timestamps, resources, policy, access grants, session/worker/app attachments | `container_records` | `ENT-CONTAINER`, `FLD-CONTAINER-ID`, `FLD-CONTAINER-STATUS`, `FLD-CONTAINER-POLICY`, `FLD-CONTAINER-BINDINGS`, `FLD-CONTAINER-ATTACHMENTS`, `FLD-CONTAINER-GRANTS` |
| `containers-document.schema.json` | T-866 `aios_containers` single global document: version 1, revision, containers map (references `container-record.schema.json`), defaultContainerId, roleGrants | `container_documents` (envelope) + `container_records` (map rows) | `ENT-CONTAINERS-DOC`, `FLD-CONTAINERS-REVISION`, `FLD-CONTAINER-ROLE-GRANTS` |
| `connection-oauth.schema.json` | T-866 staged Watchdog MCP connection slice: transport, auth mode, Vault token reference, OAuth `{credentialKey, clientId, scope}` and per-connection `allowedTools` | `connection_records` | `ENT-CONNECTION-OAUTH`, `FLD-CONNECTION-OAUTH`, `FLD-CONNECTION-ALLOWED-TOOLS` |

## Migration and cache

- `migrations/0001_plugin_gate_ledger.sql` creates the local derived tables `inventory_items` and `gate_runs`; the rollback drops them.
- `migrations/0002_container_store.sql` creates the local derived tables `container_records`, `container_documents` and `connection_records` for the T-866 Container and connection OAuth/allowedTools contracts; `container_records` carries `kind` (CHECK `container`|`super-container`), `parent_id`, `github_json` and `github_validation_json` alongside the other record fields. The rollback drops them (0002 rolls back first, then 0001). The authoritative stores remain the `aios_containers` and `aios_watchdog_connections` DSH storage domains; the legacy `aios_chat_container` mirror is not projected.
- The SQLite database is a **rebuildable local cache** (default under `.cache/aios-plugin-gate/`), not a published artifact and not a source of truth. Package manifests are canonical for bundle metadata; `registry/index.json` is the canonical published-version source and is derived from the manifests; docs/icons are checked for existence against the package.
- Research justification: `ENT-INVENTORY` and `ENT-GATE` with their field entries; `ENT-CONTAINER`, `ENT-CONTAINERS-DOC`, `ENT-CONNECTION-OAUTH` with the `FLD-CONTAINER-*` / `FLD-CONTAINERS-REVISION` / `FLD-CONNECTION-*` field entries; SQL migration and JSON Schema `$comment`/`@prov` tags name them. Engine proof: `research/aios-plugin-distribution/engine-proof-containers.mjs` (T-866) and `engine-proof.mjs` (gate ledger); evidence report `docs/audits/aios-container-schema-engine-proof-2026-12-30.md`.

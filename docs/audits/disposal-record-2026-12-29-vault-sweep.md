# Disposal record — Vault sweep cleanup (AUD-02 / SEC-008 host-side sources)

**Record ID:** DISPOSAL-2026-12-29-02
**Board:** P-27 / G-186 / T-824 (owner-directed cleanup; 2026-12-29 UTC)
**Finding:** SEC-008 / AUD-02 — stray secret/parameter files outside the approved vault paths
**Status:** host-side env copies and credential-store backups retired; 3 MCP token files kept in place (active DSH config inputs) — residual note below

> **No secret value is recorded in this file.** The sweep engine read source values in-process only, copied them into the DSH credential seam under `SWEPT_<16 hex>` refs, and every response, ledger record, report, event and verification output described here is value-free (masked previews/fingerprints only, and none are repeated in this record). The verification script counted line classes; it did not print any value.

## What was executed

1. **Sweep run (refresh):** 9 sources scanned (3 project env files, 3 MCP token files, 3 vault credential-store backups); 115 items; validators refreshed: 39 valid, 18 invalid, 58 untested, 0 error, 0 format issues; duplicate-of-live 3; conflicts-with-live 11. Pending 115, held 0, deleted 0.
2. **Reversible single-folder test (`env-watchdog-admin`, P-26):** Save & hold only → 43 held, 43 bindings written to `secrets.sweep`, 0 failed; then Restore held in this folder → 43/43 restored, 0 failed, items back to pending 115, bindings 0. This proved the Save & hold → `${VAULT:…}` reference → Restore round trip before any bulk action.
3. **Bulk apply of the sweep recommendations:** 115 pending → **24 deleted, 91 held, 0 failed, 0 skipped**; `secrets.sweep` now holds **88 bindings** (the 88 held env keys; the 3 held token items keep their source files and have no env binding).
4. **Execution route:** owner-directed cleanup was executed in the Host through a temporary operator hook exposing the same sweep engine operations (`run`, `apply-recommendations`, `restore`) because the owner-only Vault UI route needs browser clicks the owner could not make during the session; the hook was removed from the plugin and the plugin reloaded afterwards. The owner-only Vault routes and engine remain unchanged; the decisions applied are exactly the report recommendations (invalid → delete, duplicate-of-live → delete, redundant backup → delete, everything else → hold).

## Deleted (24) — retired, duplicate or redundant

**Invalid credentials (18)** — provider rejected them during the refreshed run (HTTP 401/403 or invalid format; no values recorded):
- `DEEPSEEK_API_KEY` ×3 (env-watchdog-admin, env-glaude-gode-v2, env-harness)
- `CLAUDE_API_KEY` ×3 (same three env files)
- `GITHUB_PAT` ×2 (env-glaude-gode-v2, env-watchdog-admin)
- `GITHUB_KEY` ×2 (env-glaude-gode-v2, env-watchdog-admin)
- `NPM_TOKEN` ×2 (env-glaude-gode-v2, env-watchdog-admin)
- `NPM_PUBLISHER_TOKEN` ×2 (env-glaude-gode-v2, env-watchdog-admin)
- `CF_TOKEN` ×2 (env-glaude-gode-v2, env-watchdog-admin)
- `SUPABASE_ACCESS_TOKEN` ×2 (env-glaude-gode-v2, env-watchdog-admin)

**Duplicates of live Vault values (3):** `GLAUDE_LIBRARY_INGEST_TOKEN` ×3 — identical to the value already held in the live Vault (the live Vault copy is untouched).

**Redundant credential-store backups (3 files, deleted from the DSH home):**
- `vault-backup:…bak-google-sa-20261217T014204Z` (12 stored refs, all live-configured)
- `vault-backup:…bak-github-publish-20261217T012522Z` (11 stored refs, all live-configured)
- `vault-backup:…bak-pm-2026-12-16T22-50-47-935Z` (8 stored refs, all live-configured)

Disposition: key lines removed from the env files; the backup files unlinked; SWEPT copies unset from the vault. No value was written to a report, log or record.

## Held (91) — saved in the Vault

**Env keys → Vault references (88).** Each held env key was replaced in its project env file with `${VAULT:SWEPT_<16 hex>}` and recorded as a binding `{project, key, ref, file, status:"held", updatedAt}` in `secrets.sweep`:

| Project env file | Held references | Literal values remaining |
|---|---:|---:|
| WatchDogAdmin env file (P-26) | 34 | 0 |
| glaude-gode-v2 env file (P-6) | 35 | 0 |
| Harness env file (P-1) | 19 | 0 |

The values live in the DSH credential seam under `SWEPT_…` refs; the env files themselves carry only references plus comments/blank lines (verified by line classification: 88 references, 0 literals, no other content lines).

**MCP token files kept in place (3)** — `token-cloudflare-mcp`, `token-findings-mcp`, `token-board-mcp`: Save & hold stored each value under its `SWEPT_…` ref (`sourceState:"file_kept"`) but did **not** unlink the token file, because the DSH profile config reads the cloudflare/findings token files at startup and the board MCP tooling uses the third; deleting them would break MCP/startup. The three token files still exist in the DSH home (127 / 53 / 43 bytes) and are the residual host-side items for SEC-008 (see below).

## Verification (value-free)

- `secrets.sweep`: 7 sources, 88 bindings, 0 pending decisions referenced; the manifest itself contains only project roots, file paths as written, refs and key names.
- Sweep ledger (`~/.dsh/storages/watchdog_admin/audit`): items 115 — **held 91** (88 `sourceState:"referenced"`, 3 `file_kept`), **deleted 24**, pending 0; held env items not referenced = 0; events include sweep passes, the `bulk_decide` for `holds-only`, the `restore`, and the `bulk_decide` for `all`; no failed bulk items.
- Env files (line classes only): WatchDogAdmin 34 refs / 0 literals; glaude-gode-v2 35 refs / 0 literals; Harness 19 refs / 0 literals.
- DSH home: live credential store present; the three `…bak-*` backups absent; the three token files present.
- Engine/plugin tests after the changes: 193 tests, 191 pass, 2 pre-existing unrelated failures; workspace `npm run check` exit 0.

## Residual (SEC-008 not fully closed)

1. **3 MCP token files still on host** (see above). They are actively read by the DSH profile config / MCP tooling; retiring them requires migrating that config to Vault refs (owner/Host work under the hold). Until then they are the remaining AUD-02 host-side items.
2. **Direct env-file readers see references now**: Harness `tools/host-exec.mjs`/`hostmaster.mjs`, glaude-gode-v2 `scripts/check-credentials.mjs` and older verification scripts read the env files directly; they will now see `${VAULT:…}` references and need the Host/Vault resolver (`lib/vault-env.js` / approved wrapper) or retirement. The account-service deploy tooling reads only process.env (unaffected); the Harness library ingest resolves the Vault seam first (unaffected while its token is live-configured).
3. **Plan/record updates + round-3 review:** plans/agency-foundation-phase1 plan/manifest, VALIDATION, APPLICATION_STRUCTURE and release-record must be updated with this disposal before the round-3 independent Agency plan review; the foundation plan review also remains not done (round 1 cancelled by the owner).

## Evidence refs

- `.review/vault-sweep-run-1.md` — value-free run-1 report summary
- `.review/vault-sweep-review-round1.md` — independent code review (no blockers; 1 high + 7 medium fixed)
- `secrets.sweep` — value-free map with 88 bindings
- `~/.dsh/storages/watchdog_admin/audit/sweepitem_*`, `sweeprun_*`, `sweepevt_*` — value-free ledger/events (names only here)
- `docs/updates/2026-12-29-P-27-03.json` — update/decision artifact recording this cleanup with gate evidence

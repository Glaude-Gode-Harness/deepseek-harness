# Vault sweep — live run 1 (value-free record)

**Task:** P-27 / G-186 / T-824. **Run ID:** `swr_20261229T105057278Z_b01a` (owner-initiated from the live Vault UI).
**Started:** 2026-12-29T10:50:57.278Z · **Finished:** 2026-12-29T10:51:06.173Z.
**Manifest:** `secrets.sweep` (sha256 at run `737b8b7f82eed6b9…`; after run, lead added the empty `ignore` block → `d5e9ee174a6e56e2…`, `bindings: []`).
**No secret value is recorded here.** Only names, masked previews are omitted, statuses, counts and recommendations.

## Totals

- Sources scanned: **9**, missing: 0. `referenceLines: 0`, `malformedAssignments: 0`.
- Items found: **115** — new 115, ingested 112 (the 3 vault-backup items are metadata-only), validated 112.
- Status: **pending 115**, held 0, deleted 0.
- Validation: valid **22**, invalid **5**, untested **85**, error **3**, format 0.
- Recommendations: **delete 11**, **hold 104**.
- Live Vault: duplicate-of-live **3**, conflicts-with-live **11**.

## Items by source

| Source | Items | Delete rec | Hold rec | Notes |
|---|---:|---:|---:|---|
| env-watchdog-admin (P-26) | 43 | 3 | 40 | project env file, 43 keys |
| env-glaude-gode-v2 (P-6) | 44 | 3 | 41 | project env file, 44 keys |
| env-harness (P-1) | 22 | 2 | 20 | project env file, 22 keys |
| token-cloudflare-mcp | 1 | 0 | 1 | `CLOUDFLARE_MCP_TOKEN` — valid (Cloudflare token verify 200) |
| token-findings-mcp | 1 | 0 | 1 | `FINDINGS_MCP_TOKEN` — untested |
| token-board-mcp | 1 | 0 | 1 | `BOARD_MCP_TOKEN` — untested |
| vault-backup: github-publish backup | 1 | 1 | 0 | 11 refs, all live-configured → redundant |
| vault-backup: google-sa backup | 1 | 1 | 0 | 12 refs, all live-configured → redundant |
| vault-backup: pm backup | 1 | 1 | 0 | 8 refs, all live-configured → redundant |

The three env files carry largely the same key set (each key is duplicated across project folders), which is why one logical key can appear up to three times.

## Recommended Delete (11)

| Key / item | Copies | Why |
|---|---:|---|
| `DEEPSEEK_API_KEY` | 3 | provider rejected (401); live Vault holds a different value |
| `GITHUB_PAT` | 2 | provider rejected (401); live Vault holds a different value |
| `GLAUDE_LIBRARY_INGEST_TOKEN` | 3 | identical to the value already held in the live Vault; stray copies |
| vault backups (3 files) | 3 | every stored ref is live-configured in the Vault; backups redundant |

## Conflicts with the live Vault (hold for owner review)

- `OPENAI_API_KEY` ×3 — valid (200) but differs from the live Vault value.
- `GOOGLE_SERVICE_ACCOUNT` ×3 — untested; differs from the live Vault value (JSON service-account key).
- `DEEPSEEK_API_KEY` ×3 — invalid (401), differs from live.
- `GITHUB_PAT` ×2 — invalid (401), differs from live.

## Valid (22) — hold recommended

- `CLOUDFLARE_API_KEY` ×3 (valid, token verify 200; note: masked suffix matches the live `CLOUDFLARE_API_TOKEN` value, but key name differs so live-compare by name did not flag it)
- `CLOUDFLARE_SUPERVISOR_API_KEY` ×3 (valid)
- `CLOUDFLARE_MCP_TOKEN` ×1 (valid)
- `GH_TOKEN` ×3 (GitHub /user 200)
- `OPENAI_API_KEY` ×3 (valid; differs from live)
- `SENDGRID_API_KEY` ×3 (valid; scopes 200)
- `TWILIO_ACCOUNT_SID` ×3 + `TWILIO_AUTH_TOKEN` ×3 (valid; paired check 200)

## Error (3) — hold, and mis-probed

- `CLOUDFLARE_TUNNEL_TOKEN` ×3 — the first run matched it as a Cloudflare API token and probed `/user/tokens/verify` → HTTP 400. A tunnel token is not an API token; the follow-up classifier marks it `untested` and holds it. (Re-run refreshes pending items.)

## Untested (85) — hold

Includes keys with no known endpoint/URL (MCP/local tokens, R2 access keys, Google service-account JSON, DB connection strings/passwords, access client id/secret, app secrets) and about 20 non-secret parameters/IDs (URLs, sender address, from-number, messaging/verify service SIDs, webhook public key, GitHub app id, Supabase project URL). Follow-up validators add Claude, Gemini, Grok, npm, Supabase access token, GitHub variants and `CLOUDFLARE_API_KEY2`; tunnel tokens stop erroring. That requires a re-run to refresh pending items.

## Caveats found in live use (fixed / to fix before bulk)

1. **Token files are active config inputs.** The DSH profile config reads `cloudflare-mcp.token` and `findings-mcp.token` at startup (`readFileSync` in `!!js`), and `board-mcp.token` is used by MCP tooling. Unlinking them on Save & hold would break MCP/startup. Fix (implemented, pending Host reload): token `Save & hold` keeps the token file (`sourceState: file_kept`, only holds a SWEPT copy); only explicit `Delete` unlinks it.
2. **Env files have direct readers.** `C:/Apps/Harness/tools/host-exec.mjs` and `hostmaster.mjs` read the Harness env file; `C:/Apps/glaude-gode-v2/scripts/check-credentials.mjs` reads the glaude-gode-v2 env file; many historical verification scripts read the glaude-gode-v2 env file; the Harness library ingest resolves the Vault first (seam-first) so it is unaffected while `GLAUDE_LIBRARY_INGEST_TOKEN` is live-configured. Once env files hold `${VAULT:…}` references, direct readers will see references instead of values and must go through the Host/Vault resolver (`lib/vault-env.js` / approved wrapper) or be retired. The account-service deploy tooling reads only process.env and is unaffected.
3. **Reversibility**: Save & hold on env files is reversible via the new `restore` action (writes the literal back from the SWEPT ref, unsets the ref, removes the binding). Delete is not reversible.
4. **Ignore / `.gitignore` hygiene**: `ignore.sources` / `ignore.keys` (globs) in `secrets.sweep` skip sources/keys on future scans and bulk apply; workspace, Harness and glaude-gode-v2 `.gitignore` now cover `*.sweep-*.tmp`, rewritten env files, token files and credential backups.

## Next

Owner: refresh/restart to load the folder-scope + Restore UI; Run sweep again (refresh with the new validators); single-folder reversible test (`env-watchdog-admin`: Save & hold only → verify → Restore held in this folder); then bulk apply (delete recommended + save & hold) after the owner confirms. Then value-free disposal record + SEC-008 plan/docs updates + round-3 review.

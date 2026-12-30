# Vault sweep — build contract (owner: lead, 2026-12-29 UTC)

Board: P-27 / G-186 / T-824. Owner direction (verbatim):
> "this is where the vault sweeps these keys and puts them in a store of swept secrets, it can test if they are valid if it has the related URL and it can delete the secrets that are retired and hold the ones that are not and generate a report where it asks the user if they should be deleted or save and you can record these by project or uncategorized. The goal is to clean up the system and provide value. This does that."

This file is the single source of truth for the three parallel workstreams. Do not change it; if something is
ambiguous or impossible, report the gap in your return instead of inventing a different contract.

## 0. What the feature does (two phases)

1. **Sweep (ingest + validate)** — button **Run sweep**. The Host plugin scans the configured stray secret
   sources (outside the repo), copies each candidate value into the **swept-secret store** (DSH credential
   seam refs named `SWEPT_<16 hex>`; values never leave the Host), validates each candidate where a provider
   or related URL is known, compares metadata with the live Vault, and writes a value-free ledger. Source
   files are NOT modified during the sweep.
2. **Report + owner decision** — the Vault UI shows the report: per item, key name, masked value, source,
   validation result, recommendation (Delete / Hold), a **project or Uncategorized** selector, and two
   buttons: **Delete** and **Save & hold**. Decisions are recorded one item at a time.
   - **Save & hold**: keep the swept copy in the vault (`SWEPT_…`), status `held`, tag project; retire the
     stray source copy (env/token files: remove the key; file is deleted when no keys remain). A vault
     backup kept by the owner stays on disk (`held`, `sourceState: "file_kept"`).
   - **Delete**: unset the swept copy from the vault, status `deleted`, remove the stray source copy (env:
     remove key, file deleted when no keys remain; token file deleted; vault backup file deleted).
   - The live Vault (canonical refs such as `CLOUDFLARE_API_TOKEN`) is never written or removed by the sweep.
     Only `SWEPT_…` refs are written/unset.

Security invariants (hard requirements, tested):
- No secret value ever appears in a response body, report text, ledger record, audit event, log line, error
  message, or test output. Only masked previews (`cfut_Fkbe•••f74e` style) and a truncated SHA-256
  fingerprint may be stored/shown. Use the existing `secret-file-access` caution: do not put real values in
  tests or fixtures — synthetic values only.
- Request bodies never contain secret values. Routes use `requestBody: 'streaming'`, owner-only
  `connection.fetch.register` exactly like `/api/watchdog-admin/credentials` (registered from the same
  `ctx.inject(['connection'], …)` block in the plugin's `index.js`).
- The live credential store file and any non-`SWEPT_` ref are never written or removed by sweep code.
- The sweep must never read, copy or display source content into logs. Only the engine reads source values,
  in-process, to ingest/validate.

## 1. Backend (`sweep-backend` workstream)

Files (only these): `C:\Apps\WatchDogAdmin\.dsh-plugins\dsh-watchdog-admin\lib\vault-sweep.js`,
`lib\sweep-providers.js` (optional), `index.js` (route + wiring only), `test\vault-sweep.test.mjs`,
`test\vault-sweep-route.test.mjs`. Do not edit `client.js` or workspace docs.

### 1.1 Wiring

- `lib/vault-sweep.js` exports `createVaultSweep({ credentials, persistence, config, fetchImpl, now, homedir })`
  (all injectable; `now = () => new Date().toISOString()` optional), plus default constants
  `DEFAULT_SWEEP_CONFIG` / `DEFAULT_SOURCES` / `DEFAULT_PROJECTS` for inspection/tests.
- `index.js`: `import { createVaultSweep } from './lib/vault-sweep.js'`; create once per `apply`:
  `const vaultSweep = createVaultSweep({ credentials: ctx.credentials, persistence, config, fetchImpl: globalThis.fetch })`.
  Add `registerSweepRoutes(scope)` next to `registerCredentialRoutes(scope)` and call it inside the same
  `ctx.inject(['connection'], …)` block.
- Route: `path: '/api/watchdog-admin/sweep'`, `methods: ['GET', 'POST']`, `requestBody: 'streaming'`, JSON
  `cache-control: no-store`. Never log request bodies or values. Owner-only is inherited from the
  connection.fetch owner-Peer route (same as credentials/approvals).
- Persistence uses the existing `persistence.putAudit(key, value)` / `persistence.listAudit()` (domain-backed;
  keys must match `^[A-Za-z0-9_-]+$`). Proposed key prefixes: `sweepitem_<itemId>`, `sweeprun_<runId>`,
  `sweepevt_<id>`. Records carry schemas `watchdog_vault_sweep_item@1`,
  `watchdog_vault_sweep_run@1`, `watchdog_vault_sweep_event@1`.

### 1.2 Config (`config.sweep`, all optional)

```
sweep: {
  sources: [ { id, kind: 'env' | 'token' | 'vault_backup', path, project?, label? } ],
  projects: [ { id, label, roots?: [string] } ],   // the UI also always offers "uncategorized"
  timeoutMs: 5000,
  maxFileBytes: 1048576,
  validators: [ { match: '<regex>', provider?, url, method?: 'GET', auth?: 'bearer'|'x-api-key', headers?: {} } ]
}
```

Defaults when absent (define in `lib/vault-sweep.js`; expand `~/` with `homedir()`; Windows paths as written):

| id | kind | path | default project |
|---|---|---|---|
| `env-harness` | env | `C:/Apps/Harness/.secrets.env` | `P-1` |
| `env-glaude-gode-v2` | env | `C:/Apps/glaude-gode-v2/.secrets.env` | `P-6` |
| `env-watchdog-admin` | env | `C:/Apps/WatchDogAdmin/.secrets.env` | `P-26` |
| `token-cloudflare-mcp` | token | `~/.dsh/cloudflare-mcp.token` | `uncategorized` |
| `token-findings-mcp` | token | `~/.dsh/findings-mcp.token` | `uncategorized` |
| `token-board-mcp` | token | `~/.dsh/board-mcp.token` | `uncategorized` |
| `vault-backups` | vault_backup | `~/.dsh/.credentials.yaml.bak-*` | `uncategorized` |

Default projects: `P-27` "AI OS Desktop" (`C:/Apps/ai-os-desktop-2027`), `P-6` "Glaude Gode V2"
(`C:/Apps/glaude-gode-v2`), `P-26` "WatchDog Admin Cloudflare Reliability" (`C:/Apps/WatchDogAdmin`), `P-1`
"Coding Lab harness" (`C:/Apps/Harness`), plus `uncategorized` "Uncategorized". A source without an explicit
`project` gets the project whose `roots` contain its resolved path; otherwise `uncategorized`. `projects` in
responses must include `{ id: "uncategorized", label: "Uncategorized" }` plus the configured projects.

Hard source guards:
- Never accept a source whose basename is exactly `.credentials.yaml` (the live vault). `.credentials.yaml.bak-*`
  backups are allowed only via `kind: 'vault_backup'`.
- Only regular files (reject symlinks / non-files); enforce `maxFileBytes`.
- Kind `vault_backup` paths may end with `*`; expand by listing the parent directory and matching the
  filename prefix (`<prefix>*`). Each matched regular file is its own source entry. If none match, return one
  source entry with `exists: false, status: 'missing'`.
- Missing source files are reported (`exists: false, status: 'missing'`), never errors.

### 1.3 Item model (`watchdog_vault_sweep_item@1` ledger record and API view — same fields, no value)

```
itemId            "sw_<16 lowercase hex>"  (deterministic: sha256(kind + "\0" + sourceId + "\0" + keyName) for
                  env/token; sha256("vault_backup\0" + resolvedPath) for backups; truncated 16 hex)
kind              "env_key" | "token" | "vault_backup"
sourceId          string  (for backups: "vault-backup:<filename>"; source path/parent from expansion)
sourcePath        string  (resolved absolute path; display only, never written to workspace docs)
keyName           string | null   (env/token: the KEY; backup item: null)
label             string  (keyName for env/token; "Vault backup (<n> keys)" for backups)
sensitivity       "secret" | "parameter" | "backup"
masked            string | null  (maskValue(value): first 4 + "•••" + last 4 when Array.from(value).length >= 12,
                  else "••••••"; for backups null)
fingerprint       string | null  ("sha256:" + first 16 hex of sha256(value); backups null)
sweptRef          "SWEPT_<16 uppercase hex>" | null  (from itemId; backups null)
sweptCopyPresent  boolean  (fresh `credentials.describe(sweptRef).configured`; false for backups)
provider          "cloudflare" | "sendgrid" | "github" | "deepseek" | "openai" | "anthropic" | "stripe"
                  | "twilio" | "supabase" | "related-url" | "custom" | "unknown"
validationUrl     string | null  (https URL the probe used, no query/credential; null when untested)
validation        { status: "valid"|"invalid"|"untested"|"error"|"format_ok"|"format_invalid",
                    check: string, httpStatus: number|null, detail: string, checkedAt: ISO }
recommendation    "delete" | "hold"
recommendationReason string
live              { ref: string|null, configured: boolean, sameAsLive: boolean|null, conflict: boolean }
                  (only for env/token; ref = keyName when it is a valid credential ref; `configured` is true
                  only when the live store's `describe` says configured AND source is the stored vault
                  (`file` / `stored` / `vault`), not an environment fallback. For backups:
                  { ref: null, configured: false, sameAsLive: null, conflict: false } plus `entries` below.)
entries           (backups only) [{ ref: string, liveConfigured: boolean }]  — ref NAMES only, never values
project           "uncategorized" | <configured project id>
status            "pending" | "held" | "deleted"
decision          null | "delete" | "save"
sourceState       "present" | "key_removed" | "file_deleted" | "file_kept" | "key_missing" | "missing"
sweptAt           ISO
decidedAt         ISO | null
updatedAt         ISO
```

`maskValue`: use `Array.from(value)` code points; when length >= 12 show first 4 + `•••` + last 4; when
length >= 6 show first 2 + `•••` + last 2; else `••••••`. Never show the full value.

Env parsing (kind `env`): support optional leading `export `, optional whitespace around `=`, quoted values
(`"..."`, `'...'`), inline comment for unquoted values (` #...`), `\r\n` or `\n`, skip blank/comment lines and
empty values. Duplicate keys: one item per key, last non-empty value wins; on retirement remove every line for
that key. Token files: trim trailing newline; whole content is the value; `keyName` = derived constant
(for the three default token sources: `CLOUDFLARE_MCP_TOKEN`, `FINDINGS_MCP_TOKEN`, `BOARD_MCP_TOKEN`); for a
custom token source without mapping use `TOKEN_<sourceId sanitized upper>`. Token item kind is `"token"`.
Vault backup parsing: line-based, only top-level `refs:` block entries (`^  ([A-Za-z_][A-Za-z0-9_]*):` while
inside `refs:`; stop at the next non-indented key such as `records:`); never read the values; names only.

Item id stability / re-sweep semantics:
- Item id is deterministic from source identity + key name. `SWEPT_…` ref is derived from itemId.
- On `run`: for each candidate found now:
  - no ledger item → create, `credentials.set(sweptRef, value)`, validate, compare live, status `pending`.
  - ledger item `pending` → refresh value (`set`), validation, live compare; keep project; if the swept ref is
    missing, re-set it. If the source value changed, update fingerprint/masked/validation.
  - ledger item `held` and the source key is still present (a new stray copy appeared) → re-ingest, reset to
    `pending` (keep project), validate again.
  - ledger item `deleted` and the source key is still present → treat as a new stray copy: re-set SWEPT ref,
    reset to `pending`.
  - ledger item `held`/`deleted` and the source key is gone → keep as-is.
  - ledger item `held` for a vault backup that still exists → keep `held` (do not reset); refresh validation.
  - ledger item `deleted` for a vault backup that still exists → new stray backup: reset to `pending`.
- Pending ledger items whose source key/file is now missing → keep `pending`, set `sourceState: "key_missing"`
  (or `"missing"` for token/backup); `sweptCopyPresent` reflects the store. If a pending item has no swept
  copy AND no source, that is fine; decisions still allowed (`delete` unsets nothing).
- `run` writes a `watchdog_vault_sweep_run@1` record (runId `swr_<compact ISO>_<4 hex>`, startedAt, finishedAt,
  sourcesScanned, sourcesMissing, itemsFound, itemsNew, itemsRefreshed, itemsIngested, itemsValidated,
  counts) and appends at least one `watchdog_vault_sweep_event@1` event (`action: "sweep"`), value-free.
- `run` is serialized in-process; concurrent run returns 409 `{ ok:false, status:409, error:"sweep_in_progress" }`.

Validation (`lib/sweep-providers.js` preferred): `sensitivity` = `parameter` for keys matching
`/(ACCOUNT_ID|SENDER|EMAIL|_FROM$|URL|HOST|REGION|BUCKET|ZONE_ID|PUBLIC|PROJECT_ID|_NAME$)/i` (and not
containing `SECRET|TOKEN|PASSWORD|PRIVATE`), `backup` for backups, otherwise `secret`. Probe each candidate
with `fetchImpl`, `AbortController` timeout `timeoutMs`; never include response bodies or thrown messages in
the result. Typed result only: status / check / httpStatus / detail / checkedAt.

Provider detection (case-insensitive key names; first match wins):
- `CLOUDFLARE_API_TOKEN`, `CF_API_TOKEN`, `/^CLOUDFLARE.*(TOKEN|KEY)$/` excluding `TURNSTILE` → provider
  `cloudflare`, check `cloudflare_token_verify`, GET `https://api.cloudflare.com/client/v4/user/tokens/verify`
  `Authorization: Bearer <value>`; valid when HTTP 2xx and JSON `success === true` (and `result.status` is
  absent or `"active"`); 401/403 or `success === false` → invalid; other/network/timeout → error.
- `CLOUDFLARE_ACCOUNT_ID`, `/^CLOUDFLARE.*ACCOUNT_ID$/` → format check `^[0-9a-f]{32}$` → format_ok /
  format_invalid (no network; provider `cloudflare`, check `account_id_format`).
- `/^SENDGRID.*(API_KEY|KEY)$/` → `sendgrid`, check `sendgrid_scopes`, GET
  `https://api.sendgrid.com/v3/scopes`, Bearer; 2xx valid, 401/403 invalid, else error.
- `GITHUB_TOKEN`, `GITHUB_PAT`, `GITHUB_PUBLISH_TOKEN`, `GH_TOKEN`, `/^GITHUB.*(TOKEN|PAT)$/` → `github`,
  check `github_user`, GET `https://api.github.com/user`, `Authorization: Bearer`, `User-Agent: aios-vault-sweep`,
  `Accept: application/vnd.github+json`; 2xx valid, 401/403 invalid, else error.
- `/^DEEPSEEK.*(API_KEY|KEY)$/` → `deepseek`, check `deepseek_balance`, GET `https://api.deepseek.com/user/balance`,
  Bearer; 2xx valid, 401/403 invalid, else error.
- `/^OPENAI.*(API_KEY|KEY)$/` → `openai`, check `openai_models`, GET `https://api.openai.com/v1/models`, Bearer.
- `/^ANTHROPIC.*(API_KEY|KEY)$/` → `anthropic`, check `anthropic_models`, GET `https://api.anthropic.com/v1/models`,
  headers `x-api-key: <value>`, `anthropic-version: 2023-06-01`.
- `/^STRIPE.*(SECRET_KEY|API_KEY|KEY)$/` excluding `PUBLISHABLE` → `stripe`, check `stripe_balance`, GET
  `https://api.stripe.com/v1/balance`, Bearer.
- Twilio pair: `TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` in the same source. Both present → provider `twilio`,
  check `twilio_account`, GET `https://api.twilio.com/2010-04-01/Accounts/<sid>.json`, Basic auth
  `<sid>:<token>`; 2xx valid, 401/403 invalid, else error. Only one present → untested with detail
  "Twilio pair incomplete (needs TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN)", plus format checks (SID `^AC[0-9a-f]{32}$`,
  token 32 hex → format_invalid if malformed).
- Supabase: `/^SUPABASE.*(SERVICE_ROLE_KEY|ANON_KEY|API_KEY|KEY)$/` with sibling `SUPABASE_URL` → provider
  `supabase`, check `supabase_auth_settings`, GET `<url>/auth/v1/settings` header `apikey: <value>`; 2xx valid,
  401/403 invalid, else error. No URL / non-https → untested.
- Related URL: key ending `_API_KEY`, `_API_TOKEN`, `_ACCESS_TOKEN`, `_SECRET_KEY`, `_AUTH_TOKEN`, `_TOKEN`,
  `_KEY` with a non-empty prefix; look for sibling (same source) `<PREFIX>_VERIFY_URL`, `_API_URL`, `_BASE_URL`,
  `_URL`, `_ENDPOINT`, `_HOST` (for `_HOST` prefix `https://` if no scheme). If found → provider `related-url`,
  check `related_url_get`, GET that URL with `Authorization: Bearer <value>`; 2xx valid, 401/403 invalid,
  else error. URL must pass `isSafeProbeUrl` (https only, no userinfo, hostname must be a public DNS name with a
  dot, never localhost / `*.local` / `*.internal` / IP literal / metadata hosts); otherwise untested with
  detail "related URL is not a safe https URL".
- `config.sweep.validators`: `{ match, provider?, url, method: 'GET', auth: 'bearer'|'x-api-key', headers? }`;
  regex compiled defensively; only applies to secret-sensitivity keys; same 2xx/401-403/else classification.
- Non-secret parameters (sensitivity `parameter`, e.g. `SENDGRID_APPROVED_SENDER`) → untested, check `none`,
  detail "parameter, not a live credential" (provider `unknown` unless a format check applies).
- Anything else → untested, check `none`, detail "no validator for this key", provider `unknown`.

Recommendation:
- `invalid` or `format_invalid` → `delete`, reason "rejected by provider (retired credential)" / "invalid format;
  not a usable credential".
- else if `live.configured && live.sameAsLive === true` → `delete`, reason "identical to the value already held
  in Vault; stray copy can be deleted".
- else if `live.conflict === true` → `hold`, reason "differs from the value currently held in Vault; hold for
  owner review".
- else if validation.status === `valid` or `format_ok` → `hold`, reason "valid; save and hold".
- else if validation.status === `error` → `hold`, reason "could not be verified (network/provider error); hold".
- else → `hold`, reason "no validator or related URL; held unverified".
- Backups: every entry `liveConfigured` → `delete` ("backup is redundant; every stored key is in the live
  Vault"); any entry not live-configured → `hold` ("backup holds keys not found in the live Vault"); zero
  refs → `hold` ("no stored keys found; review before deleting").
- sensitivity `parameter` + untested → `hold` (owner may still delete).

API shape (GET and POST success return the same view):
```
{
  ok: true, secretsExposed: false, generatedAt,
  projects: [{ id: "uncategorized", label: "Uncategorized" }, ...],
  sources: [{ id, kind, path, label, exists, status: "swept"|"missing"|"not_scanned"|"skipped",
              project, itemCount, pendingCount, note? }],
  items: [ItemView...],           // sorted: pending first, then held, then deleted; keyName asc within group
  counts: { total, pending, held, deleted, valid, invalid, untested, error, formatOk, formatInvalid,
            duplicateOfLive, conflictsWithLive },
  lastRun: { runId, startedAt, finishedAt, ... } | null,
  reportText: string,             // value-free text report (see below)
  headline: string
}
```
`reportText` (plain text, no values) must include: generated timestamp, counts, per-source lines, then one
line per item with status, keyName/label, masked, source, provider, validation status + detail, recommendation
+ reason, project, and decision when made. Example shape (wording free):
`[PENDING] CLOUDFLARE_API_TOKEN | cfut_Fkbe•••f74e | source C:/Apps/Harness/.secrets.env | provider cloudflare | validation valid (cloudflare_token_verify, HTTP 200) | recommend HOLD (valid; save and hold) | project P-1`

POST actions:
- `{ "action": "run" }` → sweep; 200 view (or 409 `sweep_in_progress`, 500 with typed error on failure).
- `{ "action": "decide", "itemId", "decision": "delete"|"save", "project"?: "<id>" }`:
  - Validate item exists (404 `item_not_found`), decision ∈ {delete, save} (400 `invalid_decision`), project
    (if present) ∈ projects ∪ {uncategorized} (400 `invalid_project`).
  - If pending → apply; if `held` + `save` → idempotent; if `held` + `delete` → unset SWEPT ref, status
    `deleted`, source already retired (allowed: owner can delete a held secret); if `deleted` + `delete` →
    idempotent; if `deleted` + `save` → 409 `item_already_deleted`.
  - Applying `save` (pending): ensure swept copy is in the vault (re-set from source if needed, source read
    in-process), retire the source copy, keep status `held`, decision `save`, project (from arg or item),
    decidedAt. `delete` (pending): retire the source copy, unset swept ref, status `deleted`, decision
    `delete`. Backups: `save` → status `held`, sourceState `file_kept` (file untouched); `delete` → unlink
    file, `sourceState: "file_deleted"`, status `deleted`.
  - Source retirement for env: re-read file fresh; remove every line matching
    `^\s*(?:export\s+)?<KEY>\s*=`; write atomically (temp file in same dir + rename, preserve line endings);
    if the remaining text has no non-blank non-comment line → unlink the file (`file_deleted`) else
    `key_removed`. For token: unlink file (`file_deleted`); if already absent → `missing`. If the file can no
    longer be read/parsed for the key, return 500 `{ ok:false, status:500, error:"source_retire_failed" }`
    and leave item pending (no vault change). Never include file content in errors.
  - Write `watchdog_vault_sweep_event@1` (`action:"decide"`, itemId, keyName, sourceId, masked, decision,
    project, sourceState, result, secretsExposed:false, timestampUtc) and update the item ledger. Return the
    full view.
- `{ "action": "assign", "itemId", "project" }`: update project on a pending/held item (409 on deleted); 200
  view.
- Unknown action → 400 `unknown_action`. Non-JSON body → 400 `body_not_json`.
- GET must be read-only: it loads ledger items + configured sources (stat/list only, no content read of env
  files? reading is harmless but avoid parsing values on GET) + returns the view; `lastRun` from ledger.

Safety tests (synthetic only; use temp dirs and fake fetch):
1. Sweep an env fixture with a fake Cloudflare token (fake fetch returns success true), a fake SendGrid key
   (fake fetch 401), an unknown `FOO_SECRET`, and a parameter `SENDGRID_APPROVED_SENDER`: items created,
   SWEPT refs set in the credential stub, values never in the response/ledger/audit/console. Validation and
   recommendations match (valid→hold, 401→delete, untested→hold).
2. Decide delete on the invalid item: SWEPT ref unset, key line removed, file rewritten; delete last key →
   file deleted. Decide save on valid item: SWEPT ref kept, key line removed, project recorded.
3. Vault backup fixture (`version: 1`, `refs:` with two fake keys, `records:` block): parse ref names only;
   `entries[].liveConfigured` from stub describe; save keeps file + held; delete unlinks file.
4. Live comparison: key name `CLOUDFLARE_API_TOKEN` present in source and in the stub vault with same value →
   `sameAsLive:true`, recommendation delete; different value → `conflict:true`, hold.
5. Route: registered at `/api/watchdog-admin/sweep`, `requestBody:'streaming'`, GET returns view with
   `secretsExposed:false`, POST run/decide/assign work; unknown action 400; no value in any serialized
   response or audit or console capture.
6. Guard: a source path whose basename is `.credentials.yaml` is skipped/refused (never listed as a file item
   and never modified).
7. Provider probes with fake fetch: 200 → valid, 401/403 → invalid, 500/timeout → error; `isSafeProbeUrl`
   rejects http://, localhost, IP literals, userinfo; related-URL inference picks `FOO_API_KEY` + `FOO_URL`.
8. Optional: re-run idempotency (pending refreshed, held not duplicated).
Run `npm test` in the plugin dir; baseline was **135 tests, 133 pass, 2 fail** (pre-existing unrelated:
`host-adapter.test.mjs` session_resume expectation, `host-seams-live.test.mjs` Windows path separator). Your
new tests must all pass; the same 2 pre-existing failures may remain. `node --check` new files.

## 2. UI (`sweep-ui` workstream)

File: ONLY `C:\Apps\ai-os-desktop-2027\client.js` (single React `h()` bundle; no JSX, no build step). Do not
touch `index.js`, plugin files or docs.

Add a **Sweep** panel inside the existing **Watchdog → Vault** section (`renderVaultBody`, around L8178),
reusing existing classes (`aiosn-section`, `aiosn-section-title`, `aiosn-watchdog-row`, `aiosn-card-head`,
`aiosn-watchdog-rule`, `aiosn-tag`, `aiosn-project-meta`, `aiosn-primary-btn`, `aiosn-secondary-btn`,
`aiosn-note`, `aiosn-status is-error/is-success`, `aiosn-select`, `aiosn-input`). Add a few CSS rules near
the `.aiosn-watchdog-vault` styles (L4699) for layout (`.aiosn-watchdog-sweep*`), and i18n string keys near
the `watchdog.vault*` entries (L1250) following the file's existing dictionary pattern.

Behaviour:
- State: `sweepState = { status: 'idle'|'loading'|'ready'|'error', error: '', data: null, busy: false, itemBusy: '', notice: '', projectBusy: '' }`.
- `loadSweep()` → `GET /api/watchdog-admin/sweep` (same-origin, JSON, `accept: application/json`).
  `runSweep()` → `POST` `{ action: 'run' }`. `decideSweepItem(itemId, decision, project)` → `POST`
  `{ action: 'decide', itemId, decision, project }` where decision is `'delete'` | `'save'`.
  `assignSweepProject(itemId, project)` → `POST` `{ action: 'assign', itemId, project }`.
  All parse JSON, surface `payload.error` (or `HTTP n`) in the panel error line; never include a value.
- Trigger `loadSweep()` whenever the Vault section loads (`section === 'passwords'`, alongside `loadVault()`).
- Panel content (top to bottom inside `renderVaultBody`, after the credential list / requests):
  1. Heading `Vault sweep` + a short note: finds stray secret files, sweeps keys into a swept-secret store in
     the Vault, tests validity where a provider or related URL is known, then lets the owner delete or save &
     hold each key and record it by project or Uncategorized. Values are never shown.
  2. Buttons: **Run sweep** (disabled while busy; label "Running…" while busy) + **Refresh** (secondary).
  3. Status lines: error (`role=alert`), notice (`role=status`), loading note.
  4. Summary: counts as tags (e.g. `Pending 4`, `Held 2`, `Deleted 1`, `Invalid 1`, `Duplicate of live 2`),
     last run time if present.
  5. Sources: compact list (label, path in meta, status/`missing`, item/pending counts).
  6. Items: pending first, then held, then deleted (server order). Each row:
     - Title: `keyName || label`; masked value in meta; source path; provider.
     - Status tag (`Pending`/`Held`/`Deleted`); validation tag with `validation.status` and detail; a
       recommendation line: `Recommendation: Delete — <reason>` or `Hold — <reason>` (use the server
       `recommendation`/`recommendationReason`; highlight delete vs hold via tag class only if one exists,
       otherwise plain tag).
     - Project selector (`aria-label` "Project"): options from `data.projects` (`uncategorized` first, then
       configured projects). Changing it calls `assignSweepProject` for pending/held items (disabled for
       deleted). For pending items the current project is preselected.
     - For `pending`: **Delete** (secondary) and **Save & hold** (primary) buttons → `decideSweepItem(item.itemId, 'delete'|'save', item.project)`.
       For `held`: **Delete held secret** (secondary) → `decideSweepItem(item.itemId, 'delete', item.project)`.
       For `deleted`: no buttons. Disable all item buttons while `itemBusy` is non-empty.
     - If `item.live && item.live.configured` show a small meta line: `In Vault as <ref>: identical to live` /
       `differs from live value` (from `sameAsLive`/`conflict`). For backups show `entries` count and how many
       are `liveConfigured`.
  7. Report text: `<details>` titled "Report" containing `<pre>` with `data.reportText` and a **Copy report**
     button (use `navigator.clipboard.writeText` when available; show "Copied" notice or an error note without
     throwing). The report is value-free by contract.
- Empty state when no items and no run: note "No sweep has been run yet. Run a sweep to find stray keys." and
  when `items.length === 0` after a run: "No stray keys found."
- All strings via `t('watchdog.sweep…')` and add them to the dictionary (English, matching existing style).
- Keep the rest of the Vault UI (add-secret form, credential list, pending requests) intact.
- Validate with `node --check client.js` and `node scripts/verify.mjs` from the workspace. Do not run the app
  or restart the Host; report changed line ranges + checks run.

## 3. Docs (`sweep-docs` workstream)

Files: `C:\Apps\ai-os-desktop-2027\docs\WATCHDOG.md` and
`C:\Apps\WatchDogAdmin\.dsh-plugins\dsh-watchdog-admin\README.md` (mirror the same facts where each covers the
Vault/credentials). Inspect `docs/DEVELOPER_API.md` first; only add a short note there if it documents these
routes (it is a developer API guide for the native bundle — the sweep route is owned by watchdog-admin, so
WATCHDOG.md §1.5 "Vault — owner secret vault" and §3 "Watchdog administration" are the primary places).

Document: what the sweep does (scan configured stray sources, copy into the swept-secret store = Vault
`SWEPT_<id>` refs, provider/related-URL validity tests, recommendation, owner Delete/Save & hold, project or
Uncategorized tagging, source retirement rules, vault-backup treatment, report). Document the API:
`GET /api/watchdog-admin/sweep`, `POST` actions `run` / `decide` / `assign`, response shape summary, and the
security invariants (values never returned/logged; masked + fingerprint only; owner-only route; live Vault
never written except `SWEPT_…` refs; live credential store file never a source). Document config
`config.sweep` (`sources`, `projects`, `timeoutMs`, `validators`) and that it is optional with built-in
defaults. Note the UI entry point (Watchdog → Vault → Vault sweep) and that a DSH Host restart / client reload
is needed for the updated plugin and client bundle to load.

**Scanner rules (hard):** the workspace security scanner forbids drive-letter absolute host paths and
secret-file names in workspace docs. In `docs/WATCHDOG.md` (and any workspace doc) never write literal
`C:/…`, `C:\…`, `.secrets.env`, `.credentials.yaml`, `.bak-`, or token-file names. Say "the configured stray
secret files (env, token and vault-backup sources outside the repository)" and use generic placeholders.
Run `npm run security:gate` from the workspace to confirm PASS with 0 workspace-blocking (owner/host-blocked
may stay at 14) and report the result. The plugin README is outside the workspace, but keep it generic too
(no real secret values, no host paths needed).

## 4. Verification / definition of done (lead)

- Backend plugin tests: new tests pass; baseline 135/133/2 (the same two pre-existing failures only).
- `node --check client.js` + `node scripts/verify.mjs` + `npm run check` (workspace) exit 0; `security:gate`
  0 workspace-blocking.
- Lead review of the backend diff (security invariants), UI markup, docs text; then DSH Host restart (or
  in-process reload if available) so the Vault UI shows the Sweep panel; owner runs the sweep on the real
  sources; owner makes decisions in the report; the sweep's value-free record feeds the SEC-008 disposal
  record and round-3 plan review.
- Never include real secret values or literal host secret paths in workspace docs/artifacts/.review returns.

---

## ADDENDUM A — owner refinement (2026-12-29 ~10:22 UTC): `secrets.sweep` manifest + env references

Owner (verbatim): "what if we made a file named secrets.sweep and when you run the sweep, the system opens the file and sweeps the passwords, stores them in the vault and then uses a variable to map the secrets back to the project folders secrets.env and the agent never sees the actual secrets."

Adopted. This addendum overrides the contract where they differ. The agent (and any reader of workspace files) must be able to read the manifest and the project env files without ever seeing a secret value.

### A.1 `secrets.sweep` manifest (value-free map)

Default path: `C:/Apps/ai-os-desktop-2027/secrets.sweep` (config override `config.sweep.manifest`; the lead creates the real file). Content is JSON:

```
{
  "version": 1,
  "note": "Vault sweep map - references only; no secret values belong here.",
  "projects": [
    { "id": "P-27", "label": "AI OS Desktop", "root": "." },
    { "id": "P-6", "label": "Glaude Gode V2", "root": "../glaude-gode-v2" },
    { "id": "P-26", "label": "WatchDog Admin Cloudflare Reliability", "root": "../WatchDogAdmin" },
    { "id": "P-1", "label": "Coding Lab harness", "root": "../Harness" }
  ],
  "sources": [
    { "id": "env-harness", "kind": "env", "file": "../Harness/.secrets.env", "project": "P-1" },
    { "id": "env-glaude-gode-v2", "kind": "env", "file": "../glaude-gode-v2/.secrets.env", "project": "P-6" },
    { "id": "env-watchdog-admin", "kind": "env", "file": "../WatchDogAdmin/.secrets.env", "project": "P-26" },
    { "id": "token-cloudflare-mcp", "kind": "token", "file": "~/.dsh/cloudflare-mcp.token", "key": "CLOUDFLARE_MCP_TOKEN", "project": "uncategorized" },
    { "id": "token-findings-mcp", "kind": "token", "file": "~/.dsh/findings-mcp.token", "key": "FINDINGS_MCP_TOKEN", "project": "uncategorized" },
    { "id": "token-board-mcp", "kind": "token", "file": "~/.dsh/board-mcp.token", "key": "BOARD_MCP_TOKEN", "project": "uncategorized" },
    { "id": "vault-backups", "kind": "vault_backup", "files": "~/.dsh/.credentials.yaml.bak-*", "project": "uncategorized" }
  ],
  "bindings": []
}
```

- `file` / `files` are resolved relative to the manifest's directory, or `~/` to homedir, or absolute. `files` (plural) is the backup glob; `file` for env/token. Env/token `key` is optional for tokens (default mapping as before).
- Precedence for sources/projects: `config.sweep.sources`/`config.sweep.projects` (when provided; tests) > manifest > built-in defaults. `config.sweep.manifest` sets the manifest path (tests pass a temp dir manifest; `false`/absent path disables? default = the real path above).
- Manifest reading: if missing → `manifest: { path, present: false, bindings: [] }` and built-in defaults. If present but malformed JSON / bad `version` / invalid entries → `POST run` returns 500 `{ok:false,status:500,error:"manifest_invalid"}`, GET returns the view with `manifest.ok:false, error:"manifest_invalid"` and no items (never a crash, never echo file content). Validate that no source is the live credential store (basename exactly `.credentials.yaml`, not backups) and that paths are strings; allow `..` (siblings are intentional owner config).
- Manifest write: only the `bindings` array is updated by decisions. Write atomically (temp file in same dir + rename), preserving all other fields, `JSON.stringify(doc, null, 2) + '\n'`, mode 0600 where supported. If the manifest is absent, do not create it; record `bindingsApplied: false`/state in the item and continue (env reference still written; report notes the manifest was absent). Never write a secret value into the manifest.
- Binding record (value-free): `{ "project": "P-1", "key": "CLOUDFLARE_API_TOKEN", "ref": "SWEPT_<16 HEX>", "file": "<the manifest's source file string>", "status": "held", "updatedAt": ISO }`. On Save & hold (env) upsert by `(file,key)`; on Delete or Delete-held remove it; backups/tokens add no bindings.

### A.2 Save & hold for env sources = replace literal value with a Vault reference

- Reference placeholder syntax: `KEY=${VAULT:<sweptRef>}` e.g. `CLOUDFLARE_API_TOKEN=${VAULT:SWEPT_A1B2C3D4E5F6A7B8}` (no secret value, agent-safe). Keep optional `export ` prefix and original line ending; drop any surrounding quotes and inline comment on that line.
- On **Save & hold** (pending env item): replace the key's value in the project env file with the reference (atomic temp+rename, preserve other lines/endings); do NOT delete the line or the file; upsert manifest binding; item status `held`, decision `save`, `sourceState: "referenced"`, `reference: "${VAULT:<sweptRef>}"`; keep the `SWEPT_` copy in the vault. A file containing only references is value-free and is kept.
- On **Delete** (pending env item): remove the key line(s), remove any binding, unset the SWEPT ref; if no key-assignment lines remain (comments/blank only) → delete the file (`file_deleted`), else `key_removed`. On **Delete held secret** (held env item): remove the reference line(s), remove the binding, unset SWEPT ref, same file-deletion rule; status `deleted`.
- Token sources and vault backups keep the original rules (token Save/Delete both retire the token file; backup Save keeps file / Delete unlinks). They get no env reference and no binding.
- Scanning an env file that already contains reference lines: a value matching `^\$\{VAULT:([A-Za-z_][A-Za-z0-9_]*)\}$` is NOT a plaintext secret. If a ledger item exists for that key and it is `held` with `sweptRef` equal to the referenced ref (or status pending with a binding) → keep it `held`, `sourceState: "referenced"`, do not re-ingest or reset to pending. If a ledger item is `held`/`deleted` but a plaintext literal appears at that key → new stray copy → reset to pending & re-ingest (as before). If a reference line has no ledger item → skip it (report `referenceLines` count; not a candidate). On re-run, held reference items must stay held (idempotent).
- A key that is currently `pending` and whose source line is a plaintext literal is the normal path. Source files never receive values from the vault during the sweep.

### A.3 Resolver utility (`lib/vault-env.js`)

Add `lib/vault-env.js` exporting:
- `parseEnvAssignments(text)` → `[{ key, rawValue, kind: 'literal'|'reference', ref? }]` (pure, no I/O; a reference matches `^\$\{VAULT:([A-Za-z_][A-Za-z0-9_]*)\}$`).
- `resolveVaultEnv({ text, credentials })` → `{ ok, env: { KEY: value }, literals: [keys], resolved: [{ key, ref }], unresolved: [{ key, ref, reason }] }` — literal lines pass through; `${VAULT:<REF>}` lines resolve via `credentials.resolve(ref)` in-process (value only in `env`, never logged); unresolved refs are omitted and listed. `ok` is false only when unresolved refs exist (env still contains the resolved/literal entries). No network, no files.
- `resolveVaultEnvFile({ file, credentials })` → reads the file (fs), same result plus `file`. This is the helper the approved Host wrapper/runner can call in-process to load a project env file with vault references; do NOT expose it as a route or agent tool, and never print `env` values. (The agent can still see the env file's references, never values.)
- Tests: references resolve from a fake credentials stub; unresolved reported; literals pass; reference-only env file; no value in errors.

### A.4 API/view additions

- View gains `manifest: { path, present, ok, error?, version?, bindings: [...], updatedAt? }` (bindings value-free). Sources keep their shape; manifest-sourced sources include `file` (as written). Items gain `reference: "${VAULT:<ref>}" | null` (set when held with a swept ref and env kind) and `sourceState` may be `"referenced"`. Counts unchanged (add `referenced` count optional). `reportText` includes the manifest path, a manifest/bindings summary line, and for held env items the reference string; for pending env items the recommendation reason may note "save writes a Vault reference into the env file". Still value-free.
- `decide`/`assign`/`run` responses are the same view. `decide` save on a held item is idempotent; `decide` delete on held env item follows A.2.
- `config.sweep.manifest` path is used for read + binding writes. Tests use temp manifest fixtures. Default path constant = `C:/Apps/ai-os-desktop-2027/secrets.sweep` (built from `os.homedir()` only for `~`; this literal is fine in the out-of-workspace plugin code).

### A.5 Docs/UI follow-up (lead + sweep-docs/sweep-ui after backend lands)

- UI: mention `secrets.sweep` in the sweep note; show the manifest path/status and binding count; for held env items show `reference` (e.g., `Env reference: ${VAULT:SWEPT_…}`); message for Save: "value replaced by a Vault reference in the env file". Keep everything value-free.
- Docs: describe `secrets.sweep` (value-free map; manifest format; sources relative to the workspace root; bindings; env reference `${VAULT:SWEPT_…}`; resolver for the approved host wrapper; agent never sees values; stray env files become value-free reference files). Workspace docs may mention `secrets.sweep` and the `${VAULT:…}` syntax; do NOT write the literal secret-file names or absolute host paths there.

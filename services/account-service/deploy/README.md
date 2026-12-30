# Account service deployment tooling

Repo-resident deployment tooling for the AI OS account service (Agency Foundation Phase 1). It replaces the former out-of-repo temporary deployment script, which read a host secrets/parameter file and took an account admin key from disk. That route is retired; the temporary script has been deleted after its legitimate logic was relocated here.

**Status:** tooling present and covered by offline tests (2026-12-29 UTC). **No deployment was run as part of the relocation**, and no live Cloudflare resource, signup Worker, SMS, email or invitation was touched. The deployed service remains the live-verified revision recorded in [`../deployment-result.json`](../deployment-result.json) and [`../VALIDATION.md`](../VALIDATION.md). Remediation is in progress: the vault is initialized (`vault/watchdog-schema.json` present) and the owner entered/confirmed both required credential refs on 2026-12-29 ~08:40 UTC (metadata only), so `deploymentAccess.vaultReady` is now `true`; a direct-shell run still reports `Overall readiness: NOT READY` (exit 2) because the approved host wrapper injects the refs for a run, and `--apply` remains blocked by the T-792/T-800 security hold (see [Readiness](#4-readiness-gate)).

## 1. Files

| File | Purpose |
|---|---|
| [`deploy.mjs`](deploy.mjs) | The deployment tool: argument parsing, config/`wrangler.jsonc` validation, readiness gate, ordered plan (dry-run), and the `--apply` flow (D1 resolve, migration apply, Worker upload, subdomain enable, live non-messaging checks, record write, `finally` teardown). Exportable functions are unit-tested directly. |
| [`deploy.test.mjs`](deploy.test.mjs) | Offline `node:test` suite (no network, fixtures in the OS temp directory). It injects an in-memory Cloudflare/Worker transport, proves fail-closed behaviour, tracks `readFileSync` calls and asserts that no credential value reaches output or the record. |
| `README.md` | This document: approved access route, config source, commands, guarantees, limits. |

Not modified by this tooling: `../src/index.js`, `../migrations/0001_init.sql`, `../wrangler.jsonc`, `../test/*`, `../README.md`, `../VALIDATION.md`, `../release-record.json`, `../../../settings/cloudflare.json`, `../../../settings/policy.json`.

**Temporary script retirement (2026-12-29 UTC):** the former out-of-repo temporary deployment script `aios-deploy-account-service.mjs` (9,639 bytes, sha256 `403DDE71B3338584B3DAC8A909AFC1D48CC898DF651F181AAC230D1136F79FA7`) was retired. Its resolved absolute path was verified to be exactly the expected temp file before deletion; it contained deployment logic only and no secret values. The logic was relocated into `deploy.mjs` (not the file, and no copy of the temp script was brought into the repo), and the host secrets/parameter-file read plus account-admin-key handling were replaced by the credential-ref route described below. The temp file no longer exists.

## 2. Approved parameter source

Parameters come from [`settings/cloudflare.json`](../../../settings/cloudflare.json) (keys: `accountId`, `workersDevSubdomain`, `workerName`, `workerUrl`, `d1Name`, `d1Id`, `secretsStoreId`, `verifyBaseUrl`, `publicOrigin`, `credentialRefs`, `vault`, `observability`). No account id, subdomain, store id, Worker name, D1 id or URL is hardcoded in the tool.

[`wrangler.jsonc`](../wrangler.jsonc) remains the Worker binding manifest. The tool cross-checks it against the parameter source and **fails closed on drift** instead of rewriting it:

- `name` must equal `workerName`;
- every `d1_databases` entry must match `d1Name` and `d1Id`; the uploaded D1 binding uses the configured id;
- every `secrets_store_secrets` entry must reference `secretsStoreId` (bindings stay by reference — `store_id` + `secret_name`, never values);
- `vars.VERIFY_BASE_URL` / `vars.PUBLIC_ORIGIN`, when declared, must equal `verifyBaseUrl` / `publicOrigin`; the upload sets `VERIFY_BASE_URL` from the config and `PUBLIC_ORIGIN` from the config (the Worker falls back to the request origin when unset);
- `observability` must be `false` and `wrangler.jsonc` must not enable invocation logging (invitation tokens travel in request URL paths);
- `main` must be a repository-relative path inside `services/account-service/` (single-module upload, legacy parity).

The config is also shape-checked before anything else: `accountId` / `secretsStoreId` must be 32-character hex ids, `d1Id` a UUID, `workerName` / `workersDevSubdomain` hostname labels, `workerUrl` / `verifyBaseUrl` / `publicOrigin` http(s) URLs, `workerUrl` the `workerName.workersDevSubdomain.workers.dev` URL, and `vault.schemaPath` a repository-relative path that cannot escape the approved root. Unknown or mismatched credential refs are rejected (see [§3](#3-approved-credential-route)).

All paths are resolved from the tool's own location (`import.meta.url`), never from the current directory and never from embedded absolute host paths. `--config <path>` is a test/diagnostic override only; the approved source is `settings/cloudflare.json`.

## 3. Approved credential route

Credentials come **only** from the two allowlisted credential refs, supplied in the process environment by the approved host wrapper / credential seam:

| Ref (from `settings/cloudflare.json.credentialRefs`) | Used as |
|---|---|
| `CLOUDFLARE_API_TOKEN` | `Authorization: Bearer …` for the scoped Cloudflare API calls (Workers Scripts Read/Write + Secrets Store Read/Write deployment token). |
| `CLOUDFLARE_ACCOUNT_ID` | Must be present and must equal the configured `accountId`; a mismatch refuses to target another account. |

The approved route is:

1. **Owner-only Vault / DSH Host credential service.** The owner enters or confirms the values in the secure Host window (or the owner-only desktop Vault). Agents and this tool never see, print, log or persist the values; only set/not-set or masked metadata is visible to agents. Agent-created credential requests are limited to these two refs.
2. **Approved host wrapper.** A single approved host wrapper reads the credential refs from the seam, injects them as `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` into the child process environment for one run, executes this tool with `--apply`, and revokes the short-lived token in its own `finally` (recording the token id only). The wrapper is the only place that mints or revokes credentials.
3. **Watchdog admin runner, when active.** If the host's Watchdog admin runner is active and exposes an approval-routed deployment/D1 path, the D1 step is routed through it (the runner's Cloudflare adapter is the host-side alternative for the known D1 quirk below).

`credentialRefs` may name only these two refs; any other name (for example an account admin key ref) is rejected at config validation before the variable is read. The tool reads no other environment variable and no credential from any file.

## 4. Readiness gate

The tool **fails closed** (exit code `2`, no network call, no change) unless all of these hold:

- the vault schema file named by `vault.schemaPath` (default `vault/watchdog-schema.json`) exists, is a regular file and parses as a non-empty JSON object;
- `CLOUDFLARE_API_TOKEN` is set and non-empty in the process environment;
- `CLOUDFLARE_ACCOUNT_ID` is set, non-empty and equal to `settings/cloudflare.json.accountId`.

Dry-run still prints the ordered plan and the required credential ref names before refusing. `--apply` exits `2` before any network request. The refusal message tells the operator to stop and route credential readiness through the owner-only vault / host seam.

**Current truthful state (read-only preflight, 2026-12-29 UTC):** `vault/watchdog-schema.json` is present (768 B, written 2026-12-29 07:05:47 UTC; `vault_status` ok:true, schemaDigest `2b20d825ccb55622906b03604733cd8dfdeaf836a6fcc10c6812cb3d5bc15b06`, roles `coder`/`planner`/`researcher`/`watchdog`, audit `n=3`), so the vault check passes. In the Host credential seam (metadata only), both `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are **configured** (source=file) after the owner's entry/confirmation on 2026-12-29 ~08:40 UTC; the manifest records `deploymentAccess.vaultReady: true`. A direct-shell `node services/account-service/deploy/deploy.mjs --dry-run` still prints `Vault readiness: READY` / `Overall readiness: NOT READY`, reports both refs as `NOT SET` in that shell's process environment, exits `2`, and makes no network call — expected: the approved host wrapper (with the Watchdog admin runner when active) injects both refs into the process environment for one run and owns teardown. The Watchdog admin runner/Cloudflare adapter remain inactive and the D1-capable host route is pending. `--apply` remains blocked by the T-792/T-800 security hold.

The tool's local checks are necessary but not sufficient: the host/owner must also confirm `vault_status` is operational and the credential refs report configured (metadata only) before authorizing `--apply`. The tool cannot call MCP tools and does not claim to verify host credential metadata.

## 5. Commands

Run from the repository root (or any directory; paths resolve from the tool's location).

```powershell
# Dry-run (default): validate config + local inputs, print the ordered plan,
# required credential refs and readiness. No network, no changes.
node services/account-service/deploy/deploy.mjs
node services/account-service/deploy/deploy.mjs --dry-run

# Offline test suite (no network; temp fixtures only).
node --test services/account-service/deploy/deploy.test.mjs

# Help (flags and exit codes).
node services/account-service/deploy/deploy.mjs --help
```

`--apply` is executed **only through the approved host wrapper / credential seam**, which injects the two refs for the child process and revokes the short-lived token in its own `finally`:

```text
<approved host wrapper> -- node services/account-service/deploy/deploy.mjs --apply
```

Do not export credential values in a shell, write them to a file, or paste them into chat. With the vault/refs not ready, `--apply` exits `2` without touching the network.

Exit codes: `0` success/ready; `1` error (config, drift, apply or live-check failure); `2` refused — credential/vault readiness is absent (no action taken).

`--config <path>` overrides the parameter file for tests/diagnostics only. Passing both `--dry-run` and `--apply` or an unknown flag is a usage error (exit `1`).

## 6. What `--apply` does (ordered)

1. **Readiness preflight** — the gate in [§4](#4-readiness-gate), plus config/`wrangler.jsonc` drift checks. Local only.
2. **Resolve the D1 database** — `GET /accounts/{accountId}/d1/database?per_page=100`; require a database whose id is the configured `d1Id` and whose name is the configured `d1Name`. Fails closed on a refused D1 call, id/name drift, or absence. **The tool does not auto-create or auto-adopt a database** and does not rewrite `wrangler.jsonc`; the reviewed database id lives in `settings/cloudflare.json` + `wrangler.jsonc`. (Legacy parity note: the old script created the D1 if missing and rewrote `wrangler.jsonc`; both side effects are deliberately removed.)
3. **Apply the D1 migration** — reads `../migrations/0001_init.sql`, strips full-line `--` comments, splits on `;` and sends each statement to `POST /accounts/{accountId}/d1/database/{d1Id}/query`. All statements are idempotent `IF NOT EXISTS` DDL. A failed statement or refused D1 call stops the run and reports how many statements had been applied.
4. **Upload the Worker** — `PUT /accounts/{accountId}/workers/scripts/{workerName}` as `multipart/form-data`: `metadata` JSON (`main_module`, `compatibility_date`, `bindings`) plus the single module named by `wrangler.jsonc.main`. Bindings are the D1 binding, the Secrets Store bindings by reference, and the plain vars `VERIFY_BASE_URL` / `PUBLIC_ORIGIN` from the config. No secret values are placed in the upload, and no observability/logging setting is enabled. Only the Worker's non-secret `etag` is logged.
5. **Enable the workers.dev subdomain** — `POST /accounts/{accountId}/workers/scripts/{workerName}/subdomain {"enabled":true}`; failure is logged and non-fatal (legacy parity; the route may already be enabled), and the outcome is recorded as `subdomainEnabled`.
6. **Live non-messaging checks** — against `workerUrl`: `GET /api/health` → `200 {"ok":true,"db":"ok"}` (retried), `GET /api/me` unauthenticated → `401`, `GET /api/invite/not-a-real-token` → `404`, malformed JSON `POST /api/auth/otp/start` → `400`. These four probes are the only live requests; **no real SMS, email, invitation or account is created**, and the `glaude-harness-signup` Worker / its D1 are never called by the tooling. All four outcomes are required; otherwise the run fails and the existing record is left untouched.
7. **Write the deployment record** — [`../deployment-result.json`](../deployment-result.json) is written only after steps 2–6 succeed. Shape: `accountId`, `workerName`, `workerUrl`, `d1 {id, name, created}`, `migrationStatements`, `subdomainEnabled`, `live[]`, `credentialRefs` (names only), `credentialTeardown: "host-wrapper"`, `at` (UTC ISO). A leak guard refuses to write (or log) anything containing the credential value.
8. **Credential teardown (`finally`)** — runs on success and failure: releases the in-process credential reference and logs that teardown happened. Never logs a value.

## 7. D1 API-token quirk and fail-closed behaviour

Known Cloudflare token-model quirk (recorded in the security audit): a scoped/minted API token holding D1 Read/Write can still receive **HTTP 401** on `/d1/database`. The legacy script worked around this by using an account admin key in-process for D1 and minting a short-lived token for the Worker upload. **That workaround is not reproduced here.** The tool uses only the allowlisted `CLOUDFLARE_API_TOKEN`; it never mints a token, never reads an admin key, and never falls back to a host secrets/parameter file.

Because the D1 resolve probe runs before any mutation, a scoped credential that cannot reach D1 makes `--apply` **fail closed** with exit `1`, a message naming the quirk, and no upload/subdomain/live-check call. The run states that the operator must stop and route the D1 step through the approved host route (owner-only vault / credential seam, or the Watchdog admin runner when active) or supply a deployment credential route confirmed for D1 access. Currently the D1 REST step is therefore expected to fail closed pending that approved host route; the Worker upload, subdomain, live-check and record steps are exercised offline with an injected transport and execute only once the route supplies a D1-capable deployment credential.

## 8. Credential lifecycle and revocation (`finally`)

The legacy script minted a token from an admin key and revoked it in `finally`. That lifecycle is deliberately split:

- **No in-tool minting.** Minting from an admin key is prohibited, and the deployment-scoped credential does not (and should not) carry API-token-management permission.
- **No in-tool revocation of the injected credential.** The injected `CLOUDFLARE_API_TOKEN` is the owner-configured credential ref from the Host credential seam. Deleting it from inside the tool would either destroy the owner's configured ref or require token-management scope the deployment credential must not have. The tool therefore does not call the token-delete API.
- **Revocation stays in `finally` — in the host wrapper.** The approved host wrapper mints/obtains the short-lived, least-privilege deployment token, injects it into this process for one run, and revokes it in its own `finally`, recording only the token id. The tool's `finally` releases its in-process reference and records `credentialTeardown: "host-wrapper"` in the deployment record. Long-lived owner-configured credentials are not revoked by deployment.

This is the one place where legacy behaviour is preserved by delegation rather than by identical code; it is required by the no-admin-key / least-privilege rules.

## 9. What the tooling does NOT do

- No read of any host secrets/parameter file, token file, credential backup or environment file; no `--config`-style ingestion of credentials. Only local inputs read are the parameter config, the vault schema, `wrangler.jsonc`, the migration SQL and the Worker module source (asserted by the test suite's read tracker).
- No account admin key, no `CLOUDFLARE_API_KEY`-style env var, no token minting, no token management API calls, no reading of any env var outside the two allowlisted refs.
- No hardcoded absolute host paths; no host-specific literals in code or docs.
- No deployment, upload, migration or network call in dry-run.
- No auto-creation of D1 databases; no automatic edits to `wrangler.jsonc`; no drift tolerance between the config and `wrangler.jsonc`.
- No observability/invocation-logging enablement.
- No real SMS, OTP send, email, invitation, group, account or membership creation. The malformed-JSON probe is rejected at the JSON parser before any phone/OTP handling.
- No touching of the `glaude-harness-signup` Worker or its D1 (the `verifyBaseUrl` binding merely references it for runtime OTP calls by the deployed Worker; the tooling never calls it).
- No change to `settings/policy.json`, plans, specs, release records or Worker source.

## 10. Deployment record

`services/account-service/deployment-result.json` remains the evidence file referenced by [`../README.md`](../README.md) and [`../VALIDATION.md`](../VALIDATION.md). It is written only on a successful `--apply`; a failed run leaves the previous verified record in place. It contains non-secret identifiers, live-check outcomes, credential **ref names** and the teardown marker — never a credential value. Its `d1.created` is always `false` for this tool (no auto-create).

## 11. Limitations and open items

- **D1 route pending:** `--apply` currently fails closed at the D1 probe with the scoped credential (known quirk). The approved host route / Watchdog admin runner must provide the D1 step or a credential route confirmed for D1 before a real redeploy is authorized; `deploymentAccess.vaultReady` is now `true` (vault initialized; both credential refs configured in the Host credential seam on 2026-12-29 ~08:40 UTC — metadata only), and `--apply` also remains blocked by the T-792/T-800 security hold; the approved host wrapper/runner must still be active and supply the refs for a run.
- **Host checks are manual:** the tool verifies the vault schema file and env presence; `vault_status` and credential metadata must be confirmed by the host/owner before `--apply`.
- **Offline only:** tests inject an in-memory transport; no live API call, real deploy, or credential value is used. The `--apply` orchestration is therefore proven against the fake transport, not against Cloudflare.
- **Single-module Worker:** the upload sends the one module named by `wrangler.jsonc.main` (legacy parity). A future multi-module Worker needs the upload step extended.
- **D1 listing page:** `GET …/d1/database?per_page=100` reads one page (legacy parity); an account with more than 100 databases would need pagination.
- **No automatic D1 creation/adoption or `wrangler.jsonc` rewrite:** a missing or drifted database fails closed and requires an owner-reviewed config/wrangler update.
- **No automatic rollback / transactional deploy:** steps run in order. A failure after the Worker upload (for example a failed live check) leaves the Worker as uploaded and the previous `deployment-result.json` untouched; the error names the failed step/check, and the operator resolves it before re-running. D1 migration statements already applied stay applied (the DDL is idempotent `IF NOT EXISTS`).
- **`--config`** is for tests/diagnostics; using it with an unreviewed parameter file is outside the approved route.
- Redeploy through this tool has not been exercised live; the security hold on T-792 remains until owner setup, the approved host route and independent verification are recorded.

## 12. Related records

- [`../../../docs/APPLICATION_STRUCTURE.md`](../../../docs/APPLICATION_STRUCTURE.md) — approved structure, parameter and credential contract.
- [`../../../docs/audits/security-structure-audit-2026-12-29.md`](../../../docs/audits/security-structure-audit-2026-12-29.md) — audit findings and remediation (R-4/R-6).
- [`../../../.dsh/skills/cloudflare-deploy-access/SKILL.md`](../../../.dsh/skills/cloudflare-deploy-access/SKILL.md) — approved Cloudflare deployment-access procedure.
- [`../../../settings/cloudflare.json`](../../../settings/cloudflare.json) — parameter source of truth (non-secret).
- [`../wrangler.jsonc`](../wrangler.jsonc) — Worker binding manifest cross-checked by the tool.
- [`../deployment-result.json`](../deployment-result.json) — last verified deployment record (delivered revision; unchanged by this tooling).

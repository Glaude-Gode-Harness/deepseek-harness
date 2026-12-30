---
name: cloudflare-deploy-access
description: Planning and delivery checks for Cloudflare deployment access — Workers Scripts, D1, Secrets Store bindings, the approved vault/credential-ref route, short-lived scoped tokens, and the known D1 API-token quirk. Use when a plan creates or changes Cloudflare Workers/D1 resources, when the Cloudflare MCP connection is read-only/missing scopes, or when a plan needs to prove deployment access before build.
---

# Cloudflare deployment access (planning + delivery) — vault/credential-ref route

Use this during **planning** whenever a plan creates or changes Cloudflare resources (Workers, D1, bindings, subdomains), so deployment access is a planned capability rather than a late surprise.

**T-800 remediation (2026-12-29 UTC).** This skill was rewritten after `docs/audits/security-structure-audit-2026-12-29.md` (AUD-01/AUD-09): the only approved credential source is the **DSH Host credential service / owner-only Vault, by reference**. Never direct-read a host secret/parameter file, never take an admin key from disk, and never fall back to a file-based route. If the vault/credential seam is not ready, stop and report the blocker.

## Preflight — hard gate (run before planning or deploying)

1. **Vault readiness:** call `vault_status`. It must report an operational state (schema present, roles/audit available), not `NOT_RUN no_repository`. The dependency-hygiene vault is configured in the DSH profile with the approved roots and initialized under the human approval seam (`vault_init` writes the schema at `settings/cloudflare.json.vault.schemaPath`).
2. **Credential readiness (metadata only):** call `watchdog_credential_status_get` for `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Both must report configured. Never ask for, read or display a value.
3. **Parameters:** read them from `settings/cloudflare.json` (below). Never hardcode account ids, subdomains, store ids or URLs.
4. **If any check is not satisfied — STOP.** Do not plan a build that depends on Cloudflare access, do not deploy, and do not look for another route. Report the exact blocker to the owner: the check that failed, what the owner must configure or enter (vault config / `vault_init` under human approval / credential entry in the secure Host window), and which credential ref is needed. If an owner credential request expires or is declined, record the disposition (`watchdog_credential_request_ack`) and stop or proceed only with a conservative non-deploying default — never read a file.

**Known state at 2026-12-29 UTC, after the vault was initialized and the owner entered the credentials (re-check; do not assume):** `vault_status` reports `ok:true`; `vault/watchdog-schema.json` is present (768 B, written 2026-12-29 07:05:47 UTC; schemaDigest `2b20d825ccb55622906b03604733cd8dfdeaf836a6fcc10c6812cb3d5bc15b06`; roles coder/planner/researcher/watchdog; no issued records yet). Both required credential refs are **configured** in the Host credential seam (metadata only; `source: "file"`): `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (owner entry/confirmation 2026-12-29 ~08:40 UTC). The manifest records `deploymentAccess.vaultReady: true`. A direct-shell `deploy.mjs --dry-run` still reports Vault readiness READY but Overall readiness NOT READY and exits 2 because the refs are not in the shell's process environment — the approved host wrapper/runner must inject both refs for a run. The Watchdog admin runner/Cloudflare adapters were not active at that check, and the D1-capable host route is pending. The expected outcome today is therefore **STOP** for `--apply`/deployment: the T-792/T-800 security hold is active, the host wrapper/runner and D1 route must be authorized, and the preflight hard gate (steps 1–4 above) must be re-run before any deployment.

## Approved credential route (the only route)

- **Source of truth:** the **DSH Host credential service** (the built-in owner secret vault behind the owner-only desktop Vault and the owner-only `/api/watchdog-admin/credentials` routes). Values are entered only by the owner in the secure Host window; they are never returned, logged or kept in chat, plan, manifest, repo or desktop state after save.
- **Owner-only secure entry:** the owner enters, confirms and rotates values. Agents only request refs and read set/not-set or masked metadata.
- **Allowlisted refs:** agent-created credential requests are limited to `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Use the typed credential-request tool (`watchdog_credential_request_create` with `credentialRef`, `reasonCode`, `reasonDetail`); it resolves when the owner saves the ref in the secure Host window. Track it with `watchdog_credential_request_get`. Any additional credential must be stored by the owner under a valid credential name; do not widen the agent-request allowlist.
- **Consumption:** deployment tooling receives credentials only from the host wrapper / credential seam (the approved host route injects the credential under the ref name into the child process). Tooling references ref names, never values, and never reads a host secret/parameter file or uses an admin key from disk.
- **Silence:** never print, log, echo, commit, paste or put in chat/plan/manifest/evidence a token, secret value, raw account credential or private key. Record only set/not-set metadata and token ids.
- **Sweep rule:** stray secret/parameter files are swept into the vault by owner value entry and then retired; they are never copied, duplicated or moved into another repo location.

## Parameter contract — `settings/cloudflare.json` (source of truth)

Read non-secret parameters from `settings/cloudflare.json` (repository-relative; resolved from the repo root at run time). Do not duplicate them as literals in plans, skills, scripts or tooling:

- `accountId`, `workersDevSubdomain`, `workerName`, `workerUrl`, `d1Name`, `d1Id`, `secretsStoreId`, `verifyBaseUrl`, `publicOrigin`
- `credentialRefs.cloudflareApiToken` = `CLOUDFLARE_API_TOKEN`; `credentialRefs.cloudflareAccountId` = `CLOUDFLARE_ACCOUNT_ID`
- `vault.schemaPath` = `vault/watchdog-schema.json`
- `observability: false` — keep invocation logging off while invitation tokens travel in request URL paths.

`services/account-service/wrangler.jsonc` carries the Worker bindings by reference and must agree with the config. Artifacts cite repository-relative paths only; no absolute host paths (REP-016).

## Planning checklist (put these in the plan + manifest)

1. **Structure contract:** reference `docs/APPLICATION_STRUCTURE.md` and record `applicationStructure` in the manifest: `structureDoc`, `approvedRoots` (repository-relative, e.g. `["."]`), `layout` (path/purpose), `parameterSource: "settings/cloudflare.json"`, `pathResolution`. No absolute host paths anywhere in the plan or manifest. Out-of-path files are relocated into the approved structure — never symlinked/junctioned or referenced through `link:`/`file:` (REP-017).
2. **Credentials:** record `secretsAndCredentials` in the manifest: `source` (DSH Host credential service / owner-only Vault), `credentialRefs` (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`), `fileReadsAllowed: false`, `ownerEntryOnly: true`, `sweepRule` (sweep stray secrets/parameters into the vault and retire them; never replicate). Run the preflight above and record its result: readiness ok, or an explicit owner-approved blocker record.
3. **Name the target from config:** account id, workers.dev subdomain, Worker name, D1 database name/id (or new), custom domains/routes, and required environment/secret bindings (Secrets Store references by name, never values).
4. **Deployment access route and exact scopes** — record `deploymentAccess` in the manifest: `route` (Cloudflare API with owner-approved credential reference; Watchdog-admin runner when active), `scopes` (least privilege, e.g. `Workers Scripts Read/Write`, `Secrets Store Read/Write`), `credentialRef`, `ttlMinutes` (short TTL, e.g. 45), `approval: "owner"`, `revocation` (revoke short-lived tokens in `finally`; record token id only), `tooling` (e.g. `services/account-service/deploy/`), `vaultReady` (truthful boolean — `false` while the vault is not configured).
5. **Access route checks, in order:** use the approved vault route above. Probe Cloudflare MCP read endpoints / `mcp__cloudflare__whoami` to learn which scopes the existing MCP connection has; do not assume. Check `mcp__watchdog__activation_status`: if the Watchdog admin runner is active, use its owner-approval-routed deploy/D1 path. If the standard connection is read-only or missing a scope, **stop and route the capability gap through the owner/vault** — do not fall back to a host secret/parameter file or an admin key from disk.
6. **Review-gate ids:** **SEC-007** (credential source is the vault/credential seam; no direct secret-file reads; owner-mediated entry; least-privilege and revoked credentials), **SEC-008** (no stray secret/parameter files; sweep/disposal; `.gitignore` baseline), **REP-016** (application structure defined; no absolute host paths; parameters resolved from the approved config), **REP-017** (out-of-tree files and deployment tooling relocated into the repo, not symlinked/junctioned). Load the **`critical-security-audit`** skill and apply it to the plan and to the completed-work review; review scope includes deployment tooling, skills, config and evidence.
7. **Record in the plan/manifest:** access route, scopes, resource ids, rollout and rollback/revocation, validation commands and evidence files (repository-relative). Include this in the plan-review gate.

## Delivery facts and known quirks (2026-12-29 UTC; re-verify at run time)

- **Access route state:** Cloudflare MCP was authenticated but D1 write was missing (`POST /accounts/{accountId}/d1/database` returned 401 requiring `d1.write`); Workers/D1 read worked. The historical deployment used the now-prohibited host-file admin-key route (audit AUD-01/AUD-09); do not repeat it.
- **D1 API-token quirk:** a minted API token holding D1 Read + D1 Write still gets 401/10000 Authentication on the D1 REST endpoints. Minted scoped tokens are used for the Worker upload and other scoped calls (Workers Scripts, Secrets Store); D1 list/create/query/migration goes through the owner-approved credential reference or the Watchdog-admin runner when active — never an admin key from disk.
- **Permission groups:** resolve permission-group ids at run time with the approved credential (they can change); do not hardcode them. Names to look up: Workers Scripts Read, Workers Scripts Write, Secrets Store Read, Secrets Store Write, D1 Read, D1 Write.
- **Token minting (only through the approved route):** short TTL (~45 min); revoke in `finally` with `DELETE /accounts/{accountId}/tokens/{id}`; record only the token id; never print or store the returned value.
- **Worker upload:** `PUT /accounts/{accountId}/workers/scripts/{name}` as multipart/form-data: `metadata` JSON (main_module, compatibility_date, bindings) + one `application/javascript+module` part per module. Secrets Store bindings (`type: "secrets_store_secret"`, store_id, secret_name) require Secrets Store Read + Write on the uploading token; otherwise HTTP 400 "Secrets store binding authorization failed." Keep `observability` off (invitation tokens are in request URLs).
- **D1 REST:** `POST /accounts/{accountId}/d1/database/{db}/query` body `{sql}`; apply each migration statement separated by `;` (comments stripped). Create D1: `POST /accounts/{accountId}/d1/database` `{name, primary_location_hint?: 'WNAM'}`. Enable workers.dev: `POST /accounts/{accountId}/workers/scripts/{name}/subdomain {enabled:true}`.
- **Evidence:** `services/account-service/deployment-result.json`, `services/account-service/VALIDATION.md`, `settings/cloudflare.json`, `docs/APPLICATION_STRUCTURE.md`, `services/account-service/deploy/README.md` — repository-relative paths, no secret values, no absolute host paths.

## Safety rules

- Never print, log, echo, commit or put in chat/plan/manifest a token, secret value, raw account credential or private key. Use credentials only through the host credential seam.
- Never read a host secret/parameter file, never take an admin key from disk, and never write a script that does either. Stray secret/parameter files are swept into the vault by the owner and retired — never replicated.
- Mint least-privilege, short-lived tokens through the approved route; revoke immediately after use; record only the token id.
- Do not modify unrelated Workers/D1; verify the signup Worker/D1 tags remain unchanged after deployment.
- No deployment while the vault/credential preflight fails. A plan that needs Cloudflare access must include the structure, credential and deployment-access blocks and a passing preflight (or explicit owner-approved blocker record) in its manifest; a missing access route, unready vault or missing credential ref is a plan blocker, not a runtime surprise. Stop and report it.

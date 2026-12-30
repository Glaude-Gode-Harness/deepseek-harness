# Application structure, parameter source and credential contract

**Status:** approved structure contract for this workspace (owner-approved T-800 remediation, 2026-12-29 UTC). It defines where application files, configuration, deployment tooling, skills and evidence live, how paths and parameters are resolved, and where credentials come from. It records the target state; remediation is **in progress** until the owner completes the remaining host-side steps listed in §6 (AUD-02 sweep/retirement, profile link relocation, approved host wrapper/runner and D1 route) and an independent verification is recorded. The vault schema is initialized, both required credential refs are configured (owner Vault entry completed 2026-12-29; metadata only), and the in-repo generated extension config is disposed (§6).

**Related records:** audit [`docs/audits/security-structure-audit-2026-12-29.md`](audits/security-structure-audit-2026-12-29.md) (R-4/R-5/R-6); plan [`plans/agency-foundation-phase1.plan.md`](../plans/agency-foundation-phase1.plan.md) §16–§18; manifest [`plans/agency-foundation-phase1.manifest.json`](../plans/agency-foundation-phase1.manifest.json) (`applicationStructure`, `secretsAndCredentials`, `deploymentAccess`); parameters [`settings/cloudflare.json`](../settings/cloudflare.json); deploy skill [`.dsh/skills/cloudflare-deploy-access/SKILL.md`](../.dsh/skills/cloudflare-deploy-access/SKILL.md).

---

## 1. Approved root

- **Approved root(s):** the workspace repository root only — the folder that contains `package.json`, `plans/`, `spec/`, `scripts/`, `services/`, `docs/`, `settings/` and `.dsh/`. It is resolved from the platform configuration at run time (the workspace/repository path the DSH platform reports), never written as a literal host path in an artifact. The manifest records this as `approvedRoots: ["."]`.
- **Everything the application owns lives under that root.** Plans, specs, scripts, service code, tests, deployment tooling, configuration, skills and evidence are repository-relative. No artifact (plan, manifest, doc, skill, script, test, config, evidence or record) may embed a drive-letter absolute host path or a personal home-directory path.
- **Outside the root:** host-only state (DSH profile configuration, Vault/credential storage, the platform plugin packages) is owned by the owner/host and is referenced by platform name, never by a literal filesystem path. Out-of-path project files are relocated into the root (§7), never symlinked or junctioned into it.

## 2. Repository layout and purpose

| Path | Purpose | Owned by / review note |
|---|---|---|
| `plans/` | Approved plans (implementation, options, policy review) with companion `*.manifest.json` files. Plans carry the structure, secrets and deployment-access sections. | Plan author + independent plan reviewers; gated by `npm run plan:check`. |
| `spec/` | Machine-readable contracts: `account-service-api.json` (OpenAPI 3.1, authoritative), `plan-manifest.schema.json`, desktop shell/developer contracts. | Contract changes require re-review before handlers change. |
| `scripts/` | Repository checks and gates: `plan-gate.mjs`, `review-ledger.mjs`, `verify.mjs`, `security-structure-check.mjs`, `sidecar-check.mjs`. | Changed under review like product code; no absolute host paths in output/wording. |
| `services/account-service/` | Agency Foundation Phase 1 Worker: `src/`, `migrations/`, `test/`, `wrangler.jsonc`, `README.md`, `VALIDATION.md`, `release-record.json`, `deployment-result.json`, and deployment tooling under `deploy/`. | Service code, tests, deployment tooling and records are in review scope. |
| `services/account-service/deploy/` | Reviewed deployment tooling relocated from the former out-of-repo temporary script. Reads parameters from `settings/cloudflare.json`; credentials only from the approved credential-ref route; dry-run by default, `--apply` only through the approved host route. | Reviewed as part of every completed-work review (§8). |
| `docs/` | Operator/developer documentation, the approved instruction (`AGENCY_INSTRUCTIONS.md`), this structure contract, and audit evidence under `docs/audits/`. | Docs are scanned for host paths and secret-file references. `docs/audits/` is retained evidence and is exempt from rewriting. |
| `settings/` | Non-secret configuration and editable policy settings: `cloudflare.json` (the parameter source of truth for Cloudflare resources) and `policy.json` (owner-editable policy/retention defaults). Never holds secret values. | Config is in review scope; parameters are read from here, not duplicated as literals. |
| `.dsh/skills/` | Workspace skills that govern planning and delivery: `cloudflare-deploy-access/` (vault/credential-ref route and Cloudflare deployment checks) and `critical-security-audit/` (the security/structure audit procedure). | Skills are in review scope; they are live instructions, so they must describe only the approved route. |
| `research/` | Source notes for external references (Cloudflare OS patterns and invariants) with commit-pinned citations. | Reference-only; no code copied. |
| `agents/` | Role definitions (for example the Glaude Policy Advisor). | Advisory roles, not release authority. |
| `.review/` | Plan-review and completed-work review results and reviewer returns. | Evidence is in review scope and must use repository-relative paths. |
| `template/`, `examples/`, `extensions/`, `lib/`, `locale/`, `sidecar/`, `artifacts/`, `backups/` | Bundled desktop shell/template assets, example app, client extensions, Host/client libraries, locale files, sidecar bridge and its check, design artifacts and archived pre-edit backups. | Pre-existing bundle surface; not part of the Phase 1 service. `template/.env.example` stays placeholders only. |

The seven core paths recorded in the Phase 1 manifest `applicationStructure.layout` are `plans`, `spec`, `scripts`, `services/account-service`, `docs`, `settings` and `.dsh/skills`.

## 3. Path-resolution rule

1. **Artifacts cite repository-relative paths** (`docs/ONBOARDING.md`, `services/account-service/migrations/0001_init.sql`, `../spec/account-service-api.json` in Markdown links). Relative links resolve from the citing file; repository paths resolve from the approved root.
2. **Executable tooling resolves the root from its own location** (for example `import.meta.url` / `path.resolve` in scripts) and resolves configured paths against that root. It never assumes the current directory or a host-specific absolute path.
3. **Cloudflare parameters come from `settings/cloudflare.json`** (or a config path passed explicitly by the operator) and are read at run time. They are not hardcoded in plans, skills, scripts or deployment tooling.
4. **Host-only locations are named by role**, not by path: "the DSH profile directory", "the DSH Host credential service", "the owner-only Vault", "the `aios_profiles` storage domain". A host path is resolved at run time from platform configuration.
5. **No absolute host path may be newly written** into plans, manifests, docs, skills, scripts, tests, config or evidence. The security scanner (`node scripts/security-structure-check.mjs`) reports `ABS-HOST-PATH`; the plan gate rejects absolute paths in manifest path fields and plan/manifest text. URLs (`https://…`) are allowed.

## 4. Parameter and config contract

**Source of truth for Cloudflare deployment parameters:** [`settings/cloudflare.json`](../settings/cloudflare.json). It contains non-secret resource identifiers and URLs only.

| Key | Meaning | Notes |
|---|---|---|
| `accountId` | Cloudflare account that owns the resources | Non-secret account identifier; not a credential. |
| `workersDevSubdomain` | `workers.dev` subdomain of the account | |
| `workerName` | Worker name | `aios-account-service` (new standalone Worker). |
| `workerUrl` | Deployed Worker URL | Live-verified for the delivered revision. |
| `d1Name` | D1 database name | `aios-account-service` (new database). |
| `d1Id` | D1 database id | |
| `secretsStoreId` | Existing Secrets Store holding `SENDGRID_API_KEY` / `SENDGRID_APPROVED_SENDER` | Bindings are by reference; no secret values here. |
| `verifyBaseUrl` | Existing verified signup Worker base URL used for `/api/verify/start` and `/api/verify/check` | That Worker and its D1 are not modified by this project. |
| `publicOrigin` | Public origin used to build invitation links (`PUBLIC_ORIGIN`) | Falls back to the request origin when unset. |
| `credentialRefs.cloudflareApiToken` | Credential ref name for the Cloudflare API token | `CLOUDFLARE_API_TOKEN`. |
| `credentialRefs.cloudflareAccountId` | Credential ref name for the Cloudflare account id | `CLOUDFLARE_ACCOUNT_ID`. |
| `vault.schemaPath` | Repository-relative path of the dependency-hygiene vault schema | `vault/watchdog-schema.json`; present since the owner initialization on 2026-12-29 07:05:47 UTC (§6). |
| `observability` | Invocation-logging setting for the Worker | `false`: invitation tokens travel in URL paths, so invocation logging stays off. |

Other config sources: `settings/policy.json` (owner-editable policy, sender, retention defaults; not legal advice; no secret values), `services/account-service/wrangler.jsonc` (Worker bindings by reference; parameter values must agree with `settings/cloudflare.json`), and `spec/` (contracts). Values that appear in historical evidence (`services/account-service/deployment-result.json`, `VALIDATION.md`, `release-record.json`) are records of the delivered revision; the config remains the run-time source.

**Parameterization rule:** the plan, manifest, skill and tooling reference `settings/cloudflare.json` keys instead of duplicating account ids, subdomains, store ids or URLs as literals. A value change updates the config and, where a Worker binding is affected, `wrangler.jsonc`, then passes a fresh review.

## 5. Credentials and secrets contract

- **Source of truth:** the **DSH Host credential service** (the built-in owner secret vault behind the owner-only desktop Vault and the `/api/watchdog-admin/credentials` routes), with the dependency-hygiene vault schema as the role/MAC layer. Credentials are referenced **by name only**.
- **Allowlisted credential refs:** `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (names recorded in `settings/cloudflare.json.credentialRefs`). Agent-created credential requests are limited to those two refs; any additional ref must be stored by the owner under a valid credential name.
- **Owner-only entry:** the owner enters or rotates values in the secure Host window. Agents request a ref with the typed credential-request tool when available, see only set/not-set or masked metadata, and never see, print, log, echo, commit or paste a value. No secret value appears in this repo, in chat, in plan/manifest text or in evidence.
- **No file reads:** no agent, script, skill or deployment procedure may read a host secret/parameter file (environment files, token files, credential backups or copies) or take an admin key from disk. The historical Phase 1 deployment did so; that is the audit's critical finding (AUD-01/AUD-09) and the route is retired.
- **Sweep rule (never replicate):** stray secret/parameter files are swept into the vault/credential seam by the owner (value entry in the secure Host window) and then retired — deleted, with a disposal record listing only path, ref name, disposition and date. Files are never copied, duplicated or moved into another location in the repo.
- **Readiness gate:** before any deployment, `vault_status` must report an operational status (schema present, roles issued) and the required credential refs must report configured. If not, **STOP** and report the blocker to the owner. Do not fall back to a host file.
- **Rotation and revocation:** least-privilege, short-lived credentials; short-lived tokens are revoked in `finally` and only the token id is recorded. The owner should consider rotating any value exposed to the historical file-read route after the vault migration.

## 6. Current readiness (truthful state, read-only checks 2026-12-29 UTC)

- **Vault initialized.** `vault/watchdog-schema.json` is present (768 B, written 2026-12-29 07:05:47 UTC); `vault_status` returns `ok:true`, schemaDigest `2b20d825ccb55622906b03604733cd8dfdeaf836a6fcc10c6812cb3d5bc15b06`, roles `coder`/`planner`/`researcher`/`watchdog`, audit `n=3`, no issued records. The earlier `NOT_RUN no_repository` state is historical.
- **Credential seam (metadata only; never values):** `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are **configured** (source=file) after the owner's entry/confirmation on 2026-12-29 ~08:40 UTC; values are masked and never recorded.
- **Deploy preflight:** `node services/account-service/deploy/deploy.mjs --dry-run` reports `Vault readiness: READY` and `Overall readiness: NOT READY`, lists both credential refs as `NOT SET` in a direct shell's process environment, exits `2` and makes no network call. The Watchdog admin runner/Cloudflare adapter are inactive (runner false, cloudflare false, github false; approval routing and owner approval surface enabled). The **approved host wrapper** (with the Watchdog admin runner when active) is the sole injector of the two refs into a run's process environment and owns short-lived token revocation in its `finally`; `--apply` remains blocked by the T-792/T-800 security hold and the pending D1-capable host route. The manifest records `deploymentAccess.vaultReady: true`.
- **SEC-008 in-repo token file disposed:** `extensions/aios-companion/config.js` was deleted on 2026-12-29 UTC (disposal record [`docs/audits/disposal-record-2026-12-29.md`](audits/disposal-record-2026-12-29.md), no value recorded); `sidecar/bridge.mjs` stages the unpacked extension and generates `config.js` outside the repository and refuses in-repository config/staging paths; the scanner now covers `extensions/` and `sidecar/` and token-bearing generated artifacts (16 scanner tests pass).
- **Owner actions outstanding:** credential entry is complete (both `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` configured via the owner Vault; metadata only). Remaining: sweep/retire the remaining AUD-02 host-side secret/parameter files into the vault and record disposal without values; rotate exposed values as decided; relocate profile plugin links into the approved structure; authorise the approved host wrapper/runner run and the D1-capable host route; decide the watchdog mode/runner configuration.
- Until those hold, no deployment or redeploy is authorized; T-792 stays on security hold and the service stays live-only (no messaging).

## 7. Relocation rule

- **Relocate, never link.** A file or folder outside the approved structure that the project owns is **moved** into the approved root at its proper location. No symlink, junction, `link:` dependency or `file:` dependency may substitute for the relocation.
- **Deployment tooling:** the deployment tooling now lives at `services/account-service/deploy/` in the repo (relocated from the former out-of-repo temporary script), reads parameters from `settings/cloudflare.json`, accepts credentials only from the approved credential route, and is in review scope. The temporary out-of-repo script is retired.
- **External references:** an external open-source checkout or third-party source is referenced by URL and commit (and licence/usage) in the manifest and plan, not by a host path. Where a local copy is needed, it is pinned under the approved root or referenced by commit at run time. The manifest `openSourceRepos` entry keeps URL, commit, licence and usage; no local absolute path is recorded.
- **Host-only items** (DSH profile plugin `link:`/`file:` edges, profile configuration, credential files) are relocated by the owner/host under the approved structure where the package is owned; the workspace agents do not edit host profile files. Owner-approved exceptions are recorded explicitly, not silently.

## 8. Review scope rule

A completed-work review and a plan review cover the whole delivery surface, not only the Worker source:

- application code, migrations, tests and specs;
- **deployment tooling** under `services/account-service/deploy/` (and any script that touches Cloudflare resources);
- **skills** under `.dsh/skills/`, including `cloudflare-deploy-access` and `critical-security-audit`;
- **configuration** under `settings/` and Worker config (`wrangler.jsonc`);
- plans, manifests, instructions and docs;
- evidence and records under `.review/` and `services/account-service/*.json|*.md` — evidence must use repository-relative paths.

Reviewers check the review-gate items **SEC-007** (credential source is the vault/credential seam; no direct secret-file reads; owner-mediated entry; least-privilege and revoked credentials), **SEC-008** (no stray secret/parameter files; vault sweep/disposal; `.gitignore` baseline), **REP-016** (application structure defined; no absolute host paths; parameters resolved from the approved config) and **REP-017** (out-of-tree files relocated, not symlinked/junctioned; deployment tooling in repo). The `critical-security-audit` skill is the procedure for these checks; the `cloudflare-deploy-access` skill states the approved deployment route.

## 9. Enforcement

- `npm run plan:check` (`scripts/plan-gate.mjs`) validates manifests against `spec/plan-manifest.schema.json`: required structure/credential/deployment blocks for implementation plans, repository-relative path fields, and no absolute host paths or secret-file references in plan/manifest text. A missing or placeholder structure/credential block fails the gate.
- `node scripts/security-structure-check.mjs` (and the blocking gate mode wired into `npm run check`) reports `ABS-HOST-PATH`, `SECRET-FILE-REF`, `CREDENTIAL-FILE-READ`, `IN-REPO-SECRET-FILE` as workspace-blocking findings; it scans `extensions/` and `sidecar/` in addition to plans/docs/spec/scripts/services/settings/.dsh/skills and detects token-bearing generated artifacts and token literals (`node --test scripts/security-structure-check.test.mjs` 16/16 pass). Owner/host-blocked items (14 profile link edges) are reported separately for owner action; credential entry is complete (both `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` configured — `C-29`) and no credential-readiness finding remains; the vault-initialization finding is cleared (`VAULT-NOT-INITIALIZED` no longer emitted).
- `npm run check` keeps the bundle checks, the plan gate and the security gate green; `npm run account:test` keeps the service suite at 12/12.

## Plugin-distribution Phase 1 boundary (local gate only)

- Contracts: `spec/schemas/aios-plugin-distribution/` — bundle manifest/locale, market index, inventory record, gate run, baseline/reference manifests, SQLite migrations.
- Local tools: `scripts/bundle-manifest-gate.mjs` (optional `--ledger` digest evidence), `scripts/plugin-inventory.mjs` (`--scan`, non-writing `--check`), `scripts/plugin-registry-check.mjs` (optional `--ledger` digest evidence), `scripts/plugin-gate-ledger.mjs`, `scripts/reference-cache.mjs` (computed `--check`; cache-only explicit `--re-pin`; no network), `scripts/verify-baseline-manifest.mjs`, `scripts/review-ledger.mjs` (append-only review ledger, completed-work target staleness, file-change audit and recorded history-operation controls), and the plan gate's optional `design.baseCommit` base-relative fileStructure validation (`scripts/plan-gate.mjs`, `spec/plan-manifest.schema.json`).
- Tests: `test/bundle-manifest-gate.test.mjs`, `test/plugin-registry-check.test.mjs`, `test/plugin-inventory.test.mjs`, `test/plugin-gate-ledger.test.mjs`, `test/plugin-gate-integration.test.mjs`, `test/baseline-tree-manifest.test.mjs`, `test/reference-cache.test.mjs`, `test/review-ledger.test.mjs`.
- Review evidence and reconciliation: `.review/review-ledger.jsonl` (append-only chain: fail `fc945d2` → superseded-by pass `b107584`; the recovered `fc945d2` record is preserved byte-for-byte), `.review/evidence-acknowledgements.json` (machine-readable acknowledgement of changed evidence files not in `design.fileStructure`), `.review/history-operations.jsonl` (recorded reasons and content checks for the P-27-04 path-limited reset and the `fc945d2` record deletion/recovery), and `docs/audits/aios-plugin-distribution-review-reconciliation-2026-12-30.md` (evidence-only diff `b107584..4658297`, 10-file disposition, reset verification and the four controls). Review records may be superseded by later reviews but never deleted or rewritten; code, tests, plans and scripts cannot be acknowledged as evidence and must be declared in `design.fileStructure`.
- Evidence: `docs/audits/aios-plugin-inventory-2026-12-29.json` and `.md` (declared coverage gaps; actual `generatedAt`), `research/aios-plugin-distribution/inventory-source-map.json` (env label map; no host paths), `research/aios-plugin-distribution/reference-baseline-manifest.json`, `research/aios-plugin-distribution/reference-cache-verification.json`, `research/aios-plugin-distribution/baseline-tree-manifest.json`; the external reference cache lives outside the repository and is supplied at runtime via `AIOS_REFERENCE_CACHE`. `docs/decisions/2026-12-30-aios-plugin-inventory-scope.md` records the owner-cited scope and gate status: documentationGate pass at `.review/gate-result-aios-plugin-distribution-documentation.json` (10/10 checks; initial fail for documentation-state defects repaired and re-reviewed to pass) and schemaGate pass at `.review/gate-result-aios-plugin-distribution-schema.json` (12/12 checks).
- Boundaries: no install, publication, deployment, profile mutation, network clone/fetch, or Phase 2 repository migration; `npm run check` never rewrites tracked evidence; publish mode stays blocked while packages use local/private identities.

## 10. Change control

Changes to this contract (approved roots, layout, parameter keys, credential refs) require owner approval and a fresh review of the affected plan/manifest. Adding a secret value, a host absolute path or an out-of-repo deployment script is a contract violation and a review blocker.

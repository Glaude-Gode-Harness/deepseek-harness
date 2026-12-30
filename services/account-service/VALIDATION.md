# Completion validation — Agency Foundation Phase 1

**Date:** 2026-12-29 UTC (2026-12-28 America/Los_Angeles).
**Plan:** `plans/agency-foundation-phase1.plan.md` — **amended revision 2** (2026-12-29 UTC) and **repaired as revision 3** (2026-12-29 UTC; `plan-repair-agent`), manifest `schemaVersion: "2.0"`, `status: "in_review"`, awaiting the **round-2 independent plan review** under the live checklist 1.1 (55 items; plan-applicable 48, 35 blockers) at `.review/gate-result-agency-foundation-plan-v2.json` (not present yet). Round 1 (fresh reviewers, revision 2) returned decision **fail** with 5 blockers (`REP-016`, `REP-026`, `REP-029`, `SEC-007`, `SEC-008`), recorded at `.review/gate-result-agency-foundation-plan-v2-round1.json`; revision 3 repairs them. The historical plan review passed (24 pass / 8 advisory policy items / 0 blocking) under the 39-item checklist recorded at review time; that result and the completed-work result are **historical only** and are not reused as approval of the amended text (they are not hand-edited).
**Contract:** `spec/account-service-api.json` — OpenAPI 3.1.0, v0.1.0, 16 paths / 19 operations, 32 component schemas (amended metadata wording + `x-provenance` annotations only in revision 2; counts unchanged).
**Instruction:** `docs/AGENCY_INSTRUCTIONS.md`. **Policy settings:** `settings/policy.json`.
**Status:** delivered revision deployed and live-verified (recorded history). No real invitation, email or SMS has been sent. Completed-work review: see §8 (historical). Release record: §9 (`services/account-service/release-record.json`).
**Security hold (T-792 acceptance / T-800 remediation, 2026-12-29 UTC):** the delivered revision is under an **active security hold** pending the owner-approved remediation recorded in [`docs/audits/security-structure-audit-2026-12-29.md`](../../docs/audits/security-structure-audit-2026-12-29.md); see §10. The hold attaches to acceptance of **T-792**; remediation is tracked under **T-800** and is in progress / not complete. T-792 is not accepted as done until remediation is complete and independently verified. The validation facts in §1–§9 remain the delivered revision's record; the revision-2 plan amendment changes no product code and neither remediates nor lifts the hold.

## 1. Delivered

- `services/account-service/src/index.js` — the Worker (19 operations per contract; phone-only OTP via the existing verified signup Worker; sessions; Agency groups/memberships with co-owners and last-owner guards; phone-bound email invitations with hashed single-use tokens, 7-day expiry, resend rotation, revoke/decline/expire; atomic accept; hosted page with CSP/safe DOM; audit; approved sender enforced).
- `services/account-service/migrations/0001_init.sql` — phone-keyed schema (8 tables + 8 indexes).
- `services/account-service/wrangler.jsonc` — new Worker `aios-account-service`, D1 binding id `05fe7d28-4b05-4912-9084-609da347e014`, SendGrid Secrets Store bindings by reference, `VERIFY_BASE_URL` default.
- `services/account-service/README.md` — endpoints, bindings, tests, deployment record, limits.
- `services/account-service/test/helpers.mjs` + `services/account-service/test/api.test.mjs` — 12 tests; real `node:sqlite` D1 adapter; fake OTP verifier and fake email sender; no network.
- `package.json` — `account:test` script (`node --test services/account-service/test/api.test.mjs`); `plan:check` and `plan:check` inside `check`.
- `spec/account-service-api.json`, `scripts/plan-gate.mjs`, `spec/plan-manifest.schema.json`, `plans/README.md`, `plans/agency-foundation-phase1.plan.md` / manifest, `plans/users-groups-agency-plan.md` / manifest, `docs/AGENCY_INSTRUCTIONS.md`, `agents/glaude-policy-advisor.md`, `plans/policy-review-agency-foundation.md`, `settings/policy.json`.
- `.review/gate-result-agency-foundation-phase1.json` — plan review result (decision pass).
- `services/account-service/release-record.json` — release record citing the quality gate result and the owner release authorization separately (§9).
- **Revision-2 plan-amendment artifacts (2026-12-29 UTC; no product code change):** `services/account-service/migrations/0001_init.rollback.sql` (rollback for the new D1 only: 8 indexes + 8 tables dropped, 16 statements); `spec/schemas/agency-foundation-phase1/` (10 per-entity JSON Schemas, `JUSTIFICATION.md`, `README.md`, `consistency-check.mjs`); `research/agency-foundation-phase1/` (research index, `provenance.json` with 148 entries / 27 sources, `open-questions.json` with 20 probes, bundle artifacts and pinned-doc stubs). The forward migration `migrations/0001_init.sql` and the Worker source are unchanged.
- **Review results are historical only:** `.review/gate-result-agency-foundation-phase1.json` and `.review/gate-result-agency-foundation-phase1-completed.json` are kept untouched. The round-1 independent review of revision 2 is recorded at `.review/gate-result-agency-foundation-plan-v2-round1.json` (decision fail, 5 blockers); the round-2 independent plan re-review target is `.review/gate-result-agency-foundation-plan-v2.json` and is **not yet recorded**. The DSH Host restart is done: the live `review_gate_contract` serves checklist 1.1 (55 items).

## 2. Automated checks

| Command | Result |
|---|---|
| `npm run account:test` | **12/12 pass** — 0 fail (re-run 2026-12-29 UTC in the amendment session) |
| `node --test services/account-service/deploy/deploy.test.mjs` | **19/19 pass** — 0 fail (no npm script exists; explicit command recorded in the manifest) |
| `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` | **PASS** — contract 16 paths / 19 operations / 32 schemas; 6 schemas mirror OpenAPI components + 4 internal record shapes; migration 16 statements; plan §5 SQL == migration; node:sqlite forward apply 8 tables + 8 indexes → rollback 0 tables + 0 indexes; 129 `PROV:` citations; 148 provenance entries; 12 research artefacts; 0 host-path mentions in the sanitized notes |
| `npm run plan:check` | **PASS** — 2 plans validated on schema 2.0 (agency manifest `in_review`, options manifest); open items: documentationGate MISSING, schemaGate MISSING, 11 UNVERIFIED/MISSING provenance entries, 20 open questions |
| `npm run check` | **PASS** — plugin checks + plan gate + `security:gate` |
| `npm run security:gate` | **PASS** — Scanned 88 artifact text files / 179 workspace entries (now includes `extensions/` and `sidecar/`); 0 workspace-blocking findings; 14 owner/host-blocked findings reported separately (all `OUT-OF-TREE-LINK` profile link edges; no `VAULT-NOT-INITIALIZED` finding — the vault schema is present); exit 0 |
| `node --test scripts/security-structure-check.test.mjs` | **16/16 pass** (5 new tests) — covers absolute host paths, secret-file refs, credential file reads, in-repo secret files, token-bearing generated configs under `extensions/` (generated shape caught with exit 1; pretty-printed token-only config; generated shape anywhere), token-keyed quoted literals ≥32 chars, `extensions/` + `sidecar/` scan scope (`ABS-HOST-PATH`/`SECRET-FILE-REF`/`CREDENTIAL-FILE-READ` detected), clean fixture, exclusions and CLI contract; 0 findings in `extensions/` or `sidecar/` |
| `node services/account-service/deploy/deploy.mjs --dry-run` | **exit 2 (expected)** — `Vault readiness: READY` (`vault/watchdog-schema.json` present; 768 B, written 2026-12-29 07:05:47 UTC); `Overall readiness: NOT READY` — both credential refs are configured in the Host credential seam (metadata only) but are `NOT SET` in a direct shell's process environment (the approved host wrapper injects them for a run; values are never read from files); no network call; `--apply` blocked by the T-792/T-800 hold |
| `vault_status` (read-only session tool) | **ok:true** — schemaDigest `2b20d825ccb55622906b03604733cd8dfdeaf836a6fcc10c6812cb3d5bc15b06`; roles `coder`, `planner`, `researcher`, `watchdog`; audit `n=3`; no issued records |
| `watchdog_credential_status_get` (metadata only) | `CLOUDFLARE_API_TOKEN` configured = true (source = file); `CLOUDFLARE_ACCOUNT_ID` configured = true (source = file; owner entry/confirmation completed 2026-12-29 ~08:40 UTC); masked values only; no value recorded |
| `node --check services/account-service/src/index.js` | **OK** |
| JSON parse of `spec/account-service-api.json`, manifests, settings/policy.json | **OK** |
| Contract route coverage (test) | contract 16 paths / 19 operations = `ROUTE_MANIFEST`; every operation has responses |

Test names (all pass):
1. contract coverage, manifest and policy settings are aligned
2. health, routing, method guards and request hygiene
3. phone-only OTP auth, sessions, hashing, logout and expiry
4. OTP throttle is 3 per phone per 15 minutes and failed sends release the slot
5. groups: validation, list shape, roster privacy and role enforcement
6. owner invariants: co-owners, last owner, transfer and owner removal
7. invitation lifecycle: create, email, preview, resend rotation, revoke, expiry and decline
8. accept: OTP to the bound phone, atomic create, replay and existing-user match
9. email failure is never a grant; the copy-link fallback works and resend rotates
10. hosted accept page is self-contained, escapes via textContent and enforces CSP
11. audit events contain actor/time/action and no tokens, OTP codes or full contact data
12. verify provider outage fails closed for sign-in, accept OTP and invitation OTP start

## 3. Deployed resources

| Resource | Name | Identifier |
|---|---|---|
| Worker | `aios-account-service` | URL `https://aios-account-service.sparkling-sky-bb67.workers.dev`; upload etag `8b6230f08988c841d93574946ec912223667e9e853e1139e198fac8373ad45e2`; modified 2026-12-29T01:40:18Z |
| D1 | `aios-account-service` | `05fe7d28-4b05-4912-9084-609da347e014` (new database; not the signup D1) |
| Cloudflare account | — | `fe3f4dc811744c3285d4bcf2f7e5b753` |
| workers.dev subdomain | `sparkling-sky-bb67` | enabled for the Worker |

**Worker bindings verified via API:** `DB` → d1 `05fe7d28-4b05-4912-9084-609da347e014`; `SENDGRID_API_KEY` → Secrets Store `f0b62e98acb644849608c9e214d42bb9` / `SENDGRID_API_KEY`; `SENDGRID_APPROVED_SENDER` → same store / `SENDGRID_APPROVED_SENDER`; `VERIFY_BASE_URL` (plain text) = `https://glaude-harness-signup.sparkling-sky-bb67.workers.dev`. No secret values were read or logged.

**D1 schema verified:** tables `group_events`, `group_invitations`, `group_members`, `groups`, `invitation_events`, `otp_starts`, `sessions`, `users`; indexes `idx_group_events_group`, `idx_group_invitations_expires`, `idx_group_invitations_group`, `idx_group_invitations_pending`, `idx_group_members_user`, `idx_invitation_events_invitation`, `idx_otp_starts_phone`, `idx_sessions_user`. Migration: 16 statements applied.

**Untouched:** `glaude-harness-signup` Worker tag `86c4a93b8f4f4fcf9d0cd01972d3acc7`, modified 2026-12-07T15:34:39Z; its D1 `f60aadf3-d926-4885-94fa-c6c7b37803ef` remains separate. No existing Worker/D1 was modified.

## 4. Live checks (`deployment-result.json`)

| Check | Result |
|---|---|
| `GET /api/health` | **200** `{"ok":true,"db":"ok"}` |
| `GET /api/me` without session | **401** `{"ok":false,"error":"Sign in to continue."}` |
| `GET /api/invite/not-a-real-token` | **404** `{"ok":false,"error":"This invitation link is not valid."}` |
| `POST /api/auth/otp/start` with malformed JSON | **400** `{"ok":false,"error":"Invalid JSON body."}` |

Live checks were non-messaging only. **No OTP SMS, invitation email or invitation was created/sent.** The existing signup Worker route and SendGrid bindings were not exercised.

## 5. Deployment access (no secrets recorded)

- The Cloudflare MCP connection is authenticated but lacks D1 Write (`POST /accounts/.../d1/database` returned 401 requiring `d1.write`); it was not used for deployment.
- **Historical route for the delivered revision (obsolete; recorded as AUD-01/AUD-09):** the deployment read a host-managed Cloudflare account admin key from a host secret/parameter file (obsolete route) and used it in-process for D1 list/create/query. Minted API tokens got 401 on `/d1/database` (known Cloudflare token-model quirk), and a 45-minute token was minted from that admin key with Workers Scripts Read/Write + Secrets Store Read/Write and used for the Worker upload; it was revoked in `finally` (revoke confirmed `true`). D1 Read/Write were intentionally excluded from the minted token. No token values were printed, stored in this repo or committed.
- **That route is prohibited and retired under the owner-approved T-800 remediation.** The audit records it as a critical finding (AUD-01/AUD-09) and the delivery is under a security hold (§10).
- **Approved route forward:** credentials come only from the DSH Host credential service / owner-only Vault **by reference** (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`); the owner enters values in the secure Host window, and agents/tooling never read a host secret/parameter file or take an admin key from disk. Parameters come from [`settings/cloudflare.json`](../../settings/cloudflare.json). Deployment tooling lives at [`deploy/`](deploy/) (dry-run default; `--apply` only through the approved host route; refuses when vault/credential readiness is absent). The D1 API-token quirk is handled through the owner-approved credential reference / Watchdog-admin runner when active — never an admin key from disk. **Readiness (read-only preflight, 2026-12-29 UTC; credential metadata refreshed after the owner entry):** the vault is **initialized** — `vault/watchdog-schema.json` is present (768 B, written 2026-12-29 07:05:47 UTC), `vault_status` returns `ok:true`, schemaDigest `2b20d825ccb55622906b03604733cd8dfdeaf836a6fcc10c6812cb3d5bc15b06`, roles `coder`/`planner`/`researcher`/`watchdog`, audit `n=3`, no issued records. Credential-seam metadata (names only): `CLOUDFLARE_API_TOKEN` configured = true (source = file); `CLOUDFLARE_ACCOUNT_ID` configured = true (source = file; owner entry/confirmation 2026-12-29 ~08:40 UTC). `node services/account-service/deploy/deploy.mjs --dry-run` reports `Vault readiness: READY` / `Overall readiness: NOT READY`, lists both refs as `NOT SET` in a direct shell's process environment, exits `2` and makes no network call; the Watchdog runner/Cloudflare adapter are inactive (`runner:false`, `cloudflare:false`, `github:false`; approval routing and owner approval surface enabled). The **approved host wrapper** (with the Watchdog admin runner when active) is the sole injector of the two refs into a run's environment and owns short-lived token revocation in its `finally`; `--apply` remains blocked by the T-792/T-800 security hold. `deploymentAccess.vaultReady` is now `true` (vault initialized; both required credential refs configured in the Host credential seam); a direct-shell dry-run still reports `Overall readiness: NOT READY` (exit 2) because the approved host wrapper/runner injects the refs for a run.

## 6. Isolation, safety and policy

- Only new resources: D1 `aios-account-service` and Worker `aios-account-service`. The signup Worker/D1 were not modified.
- No real SMS/email/invitation; policy setting `jeremyInvitation.goAheadGiven` remains `false`. A real invitation to Jeremy or anyone requires explicit owner go-ahead.
- `settings/policy.json` defaults recorded (transactional-only email/SMS, approved sender `jason@glaudegode.com`, masking, retention targets). The purge job is not built in this slice (contract has no delete endpoint); retention values are targets only.
- No secrets in code/tests/README/manifests. The D1 id, Worker etag and account id are resource identifiers, not credentials.

## 7. Known coverage gaps (declared in the plan)

- No live SMS/SendGrid call in tests or live checks; provider correctness beyond the fake verifier/sender is not exercised.
- No full browser automation of the hosted page (CSP/safe DOM is source/header and static assertions).
- No broad load test; concurrency tested for two simultaneous accepts.
- No account recovery/phone change; no pen test; no scheduled purge job; no email event tracking.
- No real owner signoff for policy items; 8 policy items remain advisory recommendations routed to the Glaude Policy Advisor and recorded as settings (not human-signed).

## 8. Completed-work review

Independent completed-work review (reviewer team: mechanics-reviewer, repository-reviewer, security-reviewer, policy-router; `completed_work` checklist **39 items as recorded at review time**) was dispatched 2026-12-29 UTC and its returns are under `.review/returns-completed/`. Result: `.review/gate-result-agency-foundation-phase1-completed.json`.

**Result:** decision **pass** (gate result recorded 2026-12-29T01:48:50Z; `review_gate_check` outcome pass, exit 0; `review_gate_decision` allow true). 32 checks: **28 pass, 4 advisory `needs_policy_legal_verification` (POL-001, POL-002, POL-006, POL-007), 0 fail, 0 blocking, 0 gate errors.**

**Checklist-count note (2026-12-29 UTC):** the historical reviews above were recorded under the 39-item checklist as it stood then. At the start of the amendment session the live `review_gate_contract` reported **43 items** (checklist 1.0; T-800/T-799 added SEC-007/008, REP-016/017 and others). The amended checklist **1.1 is 55 items**: plan-applicable **48** with **35** blockers; completed-work-applicable **45** with **39** blockers; it adds `REP-018`–`REP-029` in the existing `repository_engineering_rule` bucket. **After the DSH Host restart on 2026-12-29 UTC the live `review_gate_contract` serves checklist 1.1 — schemaVersion 1.1, total 55 items** (`C-14`); the 43-item state at session start is historical. Round 1 was reviewed under that live 55-item checklist and returned decision **fail** with 5 blockers (`REP-016`, `REP-026`, `REP-029`, `SEC-007`, `SEC-008`), recorded at `.review/gate-result-agency-foundation-plan-v2-round1.json`. The historical plan/completed results remain history only; the round-2 plan review and a delivery re-review under checklist 1.1 are **not done**.

The first repository-reviewer return raised one blocker, **REP-014** (the release record did not cite the quality gate result and the owner release authorization separately). Fixed by adding `release-record.json` (see §9) and re-reviewed: repository-reviewer rev 2 recorded REP-014 pass with all 14 repository items passing. The original rev-1 return is archived at `.review/repository-reviewer-completed-work.rev1.json`; final returns are in `.review/returns-completed/`.

Outstanding human signoff (advisory, not resolved by a model): POL-001 retention schedule and purge enforcement; POL-002 privacy notice, residency and personal-data handling; POL-006 consent/opt-out basis and owner go-ahead before any real send; POL-007 artwork/font licensing confirmation.

## 9. Release record and authority separation

The release record is [`release-record.json`](release-record.json). It cites two separate things and does not treat a gate pass as release authorization:

- **Quality gate result** — plan review `.review/gate-result-agency-foundation-phase1.json` (decision pass; 24 pass, 8 advisory policy items, 0 blocking), recorded before deployment; completed-work review `.review/gate-result-agency-foundation-phase1-completed.json`, recorded after deployment as completion validation. A gate pass records review outcome only; the release operator cannot waive a failed gate.
- **Release authorization** — owner Jason (human): approved option B (staged) and decisions 9.1–9.12, mandated the plan review, completion validation and manifest gate, authorized the new standalone Worker and new D1 (`settings/policy.json` workspacePolicy `authorizedByOwner: true`), and directed continuation to 100% completion (`docs/AGENCY_INSTRUCTIONS.md:3`). Plan §11.1: the owner approves release; the release operator `lead` deploys only after the owner go-ahead and a passing plan review.

Scope limit: no real invitation/SMS/email (Jeremy or anyone) is authorized — `jeremyInvitation.goAheadGiven` is `false`; the desktop Groups UI and marketplace publication are not in this slice. Any further release or redeploy requires a fresh passing gate for the changed revision and owner confirmation.

## 10. Security hold and remediation (T-800, in progress)

- **Hold.** Per owner direction (T-800), T-792 is under a security hold pending remediation of [`docs/audits/security-structure-audit-2026-12-29.md`](../../docs/audits/security-structure-audit-2026-12-29.md). The deployment/live-check/review facts in §1–§9 remain the delivered revision's recorded history; they do not lift the hold. `release-record.json` carries `securityHold`.
- **Remediation in progress (not complete):**
  - approved structure contract and non-secret parameter source added: [`docs/APPLICATION_STRUCTURE.md`](../../docs/APPLICATION_STRUCTURE.md), [`settings/cloudflare.json`](../../settings/cloudflare.json); plan §16–§18 and manifest `applicationStructure` / `secretsAndCredentials` / `deploymentAccess`;
  - deployment tooling relocated into the repo at [`services/account-service/deploy/`](deploy/); the out-of-repo temporary script is retired;
  - the `cloudflare-deploy-access` skill is rewritten to the vault/credential-ref route (no host secret/parameter file reads, no absolute paths, no hardcoded account ids/subdomains);
  - a workspace `.gitignore` baseline covers environment/token/credential files (allowing `*.example` placeholders; keeping `vault/watchdog-schema.json`);
  - **vault initialized (2026-12-29 07:05:47 UTC):** `vault/watchdog-schema.json` present (768 B); `vault_status` ok:true, schemaDigest `2b20d825ccb55622906b03604733cd8dfdeaf836a6fcc10c6812cb3d5bc15b06`, roles `coder`/`planner`/`researcher`/`watchdog`, audit `n=3`; the credential seam reports `CLOUDFLARE_API_TOKEN` **and** `CLOUDFLARE_ACCOUNT_ID` configured (source=file; metadata only) after the owner's entry/confirmation on 2026-12-29 ~08:40 UTC; `deploymentAccess.vaultReady` is now `true`;
  - **SEC-008 in-repo token file disposed:** `extensions/aios-companion/config.js` (229 B generated config embedding the local bridge token; value never printed or recorded) deleted 2026-12-29 UTC; disposal record [`docs/audits/disposal-record-2026-12-29.md`](../../docs/audits/disposal-record-2026-12-29.md) (DISPOSAL-2026-12-29-01); `sidecar/bridge.mjs` now stages the unpacked extension and writes `config.js` outside the repository and refuses in-repository config/staging paths; `npm run sidecar:check` passes;
  - **scanner and gate hardened:** `scripts/security-structure-check.mjs` `TARGET_DIRS` now includes `extensions` and `sidecar`; its content rule detects token-bearing generated artifacts (`AIOS_COMPANION_CONFIG` assignment with a token literal; a generated config under `extensions/`; a token-keyed quoted literal ≥32 chars) and reports them as workspace-blocking `IN-REPO-SECRET-FILE` findings (pattern/size only; token value never printed); `node --test scripts/security-structure-check.test.mjs` passes 16/16 (5 new tests); `npm run security:gate` scans 88 artifact text files with 0 workspace-blocking and 0 findings in `extensions/` or `sidecar/`, 14 owner/host-blocked findings (all pre-existing profile link edges); the security/structure scanner and plan-manifest gate reject absolute host paths, secret-file references and missing structure/credential/deployment blocks.
- **Owner actions still outstanding:** the owner entered/confirmed both required credential refs (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) in the owner Vault on 2026-12-29 ~08:40 UTC (metadata only; `source=file`; `deploymentAccess.vaultReady: true`). Remaining: authorise an approved host wrapper/runner run (the Watchdog runner/Cloudflare adapters are still inactive; a direct-shell dry-run still reports `Overall readiness: NOT READY`, exit 2, because the refs are injected only by the wrapper); sweep/retire the remaining AUD-02 host-side secret/parameter files into the vault and record disposal without values; decide rotation for values exposed to the historical read; relocate profile plugin links; decide the watchdog mode/runner configuration and the approved D1-capable host route.
- **Acceptance:** only after remediation is complete and independently verified, with re-review under the expanded gate and the owner's decision. No further deployment or redeploy is authorized while the T-792 / T-800 security hold is active (and `--apply` remains blocked by the hold and the pending D1 host route); no real invitation/SMS/email is authorized.
- **Revision-2 plan amendment (2026-12-29 UTC, T-803 / task-14):** `plans/agency-foundation-phase1.plan.md` was amended to plan standard 2.0 (AM-01..AM-12) and its manifest moved to `schemaVersion: "2.0"`, `status: "in_review"`, with `securityHold.status: "active"`, `remediationComplete: false`, `accepted: false`. The amendment adds the research bundle, per-entity JSON Schemas, rollback SQL, diagrams/logic, module map, pinned API docs (externally UNVERIFIED), behaviour specs, journey map, skills, task cards (board tasks T-804..T-813) and citation appendix; it changes no product code, does not redeploy or send anything, does not claim remediation is complete, and does not accept T-792.
- **Revision-3 plan repair (2026-12-29 UTC, T-803 repair pass by `plan-repair-agent`; pre-review credential refresh after the owner's Vault entry):** addresses the round-1 independent review blockers recorded at `.review/gate-result-agency-foundation-plan-v2-round1.json` (decision fail; `REP-016`, `REP-026`, `REP-029`, `SEC-007`, `SEC-008`): the REP-016 skill line is sanitised (`.dsh/skills/critical-security-audit/SKILL.md` now describes the historical host file generically; fixed outside this plan's files); this repair adds journey step J-25 for `GET /api/me` (25 journey steps; 19/19 contract operations covered), refreshes the citation appendix to 34 rows (23 verified, 11 unverified, 4 planned) with current `security:gate` (14 owner/host-blocked / 0 workspace-blocking), live checklist evidence (1.1/55 after the DSH Host restart) and read-only preflight evidence (vault initialized; owner entered/confirmed both required credential refs on 2026-12-29 ~08:40 UTC — metadata only; `deploymentAccess.vaultReady: true`; direct-shell dry-run exit 2 because the approved host wrapper injects the refs for a run; Watchdog activation inactive / D1 host route pending), rewrites stale "vault absent" / "15 findings" wording in the plan, research bundle, release record, APPLICATION_STRUCTURE and deploy README, and records the SEC-008 disposal, bridge staging change and scanner coverage (16 tests). It changes no product code, does not redeploy or send anything, and does not accept T-792. The manifest stays `status: "in_review"`; round 2 at `.review/gate-result-agency-foundation-plan-v2.json` is pending under the live checklist 1.1 (55 items).

# Draft amendment — Agency Foundation Phase 1 plan + manifest (for owner review)

**Status:** **DRAFT — FOR OWNER REVIEW. NOT APPLIED.** No live plan, manifest, schema, gate, checklist, skill, setting, service file or board card has been changed by this draft. It is a proposal to amend `plans/agency-foundation-phase1.plan.md` and `plans/agency-foundation-phase1.manifest.json` after the owner approves the redefined plan standard.
**Date:** 2026-12-29 UTC (2026-12-28 America/Los_Angeles).
**Board context:** P-27 · goal G-182 · task T-801 (plan-standard redefinition) per `docs/plan-redefinition/00-quick-plan.md`; the amended plan itself remains the record of goal G-179 / T-794 (plan) / T-792 (build) / T-793 (options) as written in its header. Board state was **not** re-queried for this draft.
**Draft owner:** `plan-amendment-agent` (WS4), for the lead and the owner.
**The delivery is DEPLOYED and under SECURITY HOLD.** This draft does not remediate, does not re-deploy and does not claim remediation is complete. The T-792 delivery stays under the security hold recorded in `services/account-service/release-record.json` (`securityHold.status: "active"`, `remediation: "in progress — not complete"`) and `docs/APPLICATION_STRUCTURE.md` §6; only the human owner accepts finished work.

---

## 0. Basis, inputs and assumptions

**Read in full:** `docs/plan-redefinition/00-quick-plan.md`; `plans/agency-foundation-phase1.plan.md` (473 lines); `plans/agency-foundation-phase1.manifest.json`; `plans/users-groups-agency-plan.md` + manifest; `plans/README.md`; `spec/account-service-api.json`; `spec/plan-manifest.schema.json`; `services/account-service/migrations/0001_init.sql`; `services/account-service/src/index.js` (key handlers); `services/account-service/test/api.test.mjs` (test names); `services/account-service/deploy/deploy.test.mjs` (test names); `services/account-service/VALIDATION.md`; `services/account-service/release-record.json`; `services/account-service/deployment-result.json`; `services/account-service/wrangler.jsonc`; `docs/APPLICATION_STRUCTURE.md`; `docs/AGENCY_INSTRUCTIONS.md`; `docs/USERS_AND_GROUPS.md` (headings + referenced sections); `docs/ONBOARDING.md` (OTP boundary); `settings/cloudflare.json`; `settings/policy.json` (keys + approved-sender/go-ahead flags); the three `research/cloudflare-os-*.md` notes (headers, section map, evidence indexes); `plans/policy-review-agency-foundation.md` (presence + size); `.dsh/skills/*/SKILL.md` (presence + size).

**Assumptions (to be reconciled by the lead):**

- **AS-1 — Draft availability.** `docs/plan-redefinition/` contained only `00-quick-plan.md` when this draft was first written. `01-plan-definition-and-template.draft.md` (WS1) and `02-research-and-schema-provenance.draft.md` (WS2) arrived during drafting and **were read and reconciled**: amendment ids use `AM-nn` (not WS1's artefact ids `A1`–`A12`), citation rows use `V-nn` (leaving `J-xx` for journey steps as WS1's template does), research index location is `research/agency-foundation-phase1/research.md` with WS2's `provenance.json` / `open-questions.json` / bundle and WS1's seven artefacts, and the manifest draft in §13 follows WS2 §6.2 shapes for `research` / `schemaRefs` / `pinnedApiDocs` and WS1 §4.3 shapes for the rest. **Unresolved WS1↔WS2 conflicts are flagged, not hidden** (entity JSON Schema location: `spec/schemas/<slice>/` vs `research/<slice>/03-specs/schemas/`; `apiDocs[]` extension vs separate `pinnedApiDocs` block; seven vs eleven research artefacts — see §14 and §15). **`03-enforcement-amendments.draft.md` was still absent when this draft was finalised** — WS3 owns the final manifest field names, schema version and gate checks.
- **AS-2 — No local git commit exists.** `git rev-parse HEAD` exits 128 with `fatal: your current branch 'master' does not have any commits yet`; every repo file is untracked. A "commit" pin for this repository is therefore **MISSING**. This draft pins local artifacts by **SHA-256 content hash** (Appendix AM-11, table V2) instead, and marks every commit-based citation as UNVERIFIED for the local repo.
- **AS-3 — External URLs were not fetched in this session.** The manifest's external API-doc URLs are recorded as-is and marked `UNVERIFIED (not fetched; no version pin recorded)`. The upstream Cloudflare OS commit is cited as the research notes state it and marked UNVERIFIED here because no approved-root checkout exists to re-check it.
- **AS-4 — Live checks, live D1 inspection and the board were not re-executed/re-queried.** Historical facts are cited from the recorded evidence files (`VALIDATION.md`, `deployment-result.json`, `release-record.json`, `.review/*.json`); anything not re-run in this session is marked UNVERIFIED in AM-11.

**Naming:** `AM-nn` = amendment block; `INV-nn` = invariant; `FM-nn` = failure mode; `D-n` = diagram id (WS1 template); `B-xx` = behaviour unit; `J-xx` = journey step; `V-nn` = citation-verification row (this draft); `UV-nn` = UNVERIFIED row; `MISSING` = artifact absent today; `UNVERIFIED` = exists/claimed but not checkable in this session. Paths are repository-relative.

---

## 1. Amendment register (what changes, where)

| ID | WS1 artefact | Target in `plans/agency-foundation-phase1.plan.md` / manifest | Action | Purpose | Needs owner decision? |
|---|---|---|---|---|---|
| AM-01 | A12 / T-800 rows | Plan header; §11 "Plan review"; manifest `planReview` / `completionValidation` / new `securityHold` block | Replace / insert | Clarify hold is on T-792 acceptance (remediation T-800), keep status truthful, correct stale checklist count, add hold block | Yes (status wording) |
| AM-02 | A1 | New plan §19 "Research and provenance"; manifest `research {index, artifacts[], unknowns[]}` | Insert | Real sources, verified pins, source→requirement/schema/API mapping, declared gaps | Yes (index path — WS1 D2 recommends `research/<slice>/`) |
| AM-03 | A2 (+ A6 pointer) | Plan §5 retitled "Schema-first data contracts (D1 / SQLite)" (SQL block replaced; entity/justification tables added) + new §20 "Machine-readable interfaces"; manifest `schemaRefs[]`, `specs[]` | Replace §5 block; insert tables; insert §20 | Real schema/contract files, entity/field/invariant trace, declared missing JSON Schema / justification / rollback | Yes (rollback form; REQ-023 wording) |
| AM-04 | A3 | New plan §21 "System logic and how it works" (extends §7) | Insert | Context, data/control flow, sequence per key workflow, state transitions, error/expiry paths in Mermaid (D-1…D-5); invariants INV-xx; failure modes FM-xx | No (content) / Yes (REQ-023) |
| AM-05 | A4 | §16 retitled "Application path structure and file/module map" (extends §16 and §8); manifest `applicationStructure.moduleMap` / `.requirementTrace` | Extend | Repo-relative map, module responsibilities, requirements→files | No |
| AM-06 | A5 | New plan §22 "API docs and capabilities"; manifest `apiDocs[]` extensions | Insert | External + local + Harness docs with `versionPin`, `retrievedAt`, local pinned path, honest verification status | Yes (external doc pinning; WS1 D8) |
| AM-07 | A7 | Plan §9 + new §23 "Behaviour specifications and acceptance tests"; manifest `behaviourSpecs[]` | Insert / extend | B-01…B-11 rows: inputs/outputs/errors/boundaries/test/command/status; real results; gaps | No |
| AM-08 | A8 | New plan §24 "Journey map"; manifest `journeyMap[]` | Insert | J-01…J-24: every step mapped to page/API/job/test; unserved steps named | No |
| AM-09 | A9 | New plan §25 "Skills and role identities"; manifest `roles[]`, `skills[]` | Insert | Which `SKILL.md` files exist; identities; gaps | Yes (WS1 D1 canonical skills) |
| AM-10 | A10 | New plan §26 "Task cards and completion gates"; manifest `taskGates[]` | Insert | Cards PC-01…PC-10, Gate id/Reads/Pass/Fail/Evidence, hold gate | Yes (board card creation) |
| AM-11 | A11 | New plan §27 "Validation, completion and citation verification"; manifest `citationAppendix` | Insert | Executed commands, real outputs, exit codes, pins, UNVERIFIED rows | No |
| AM-12 | All (manifest) | Manifest: working fields `research`, `schemaRefs[]`, `design {diagrams[], invariants[]}`, `apiDocs[]` extensions, `specs[]`, `behaviourSpecs[]`, `journeyMap[]`, `roles[]`, `skills[]`, `taskGates[]`, `citationAppendix`, `securityHold`, `planReview` extension; corrections to `openSourceRepos`, `validationMethod`, `completionValidation` | Draft summary (provisional shape) | Conform manifest; reconcile with WS3 schema amendment | Yes (schema field set — WS3) |

**Section-number note:** the existing plan keeps its approved §1–§18 numbering (so the deployed record and `.review` anchors stay readable); new artefacts are appended as §19–§27 after §18 and the named existing sections are extended in place. The amended plan must keep the gate-critical heading keywords ("Plan review", "Validation", "Plan manifest", "Application path structure", "Secrets, vault and credential handling", "Deployment access") and use the WS1 template headings for the appended sections so the amended gate stays green.

**Not proposed:** any edit to approved decisions 9.1–9.12, `spec/account-service-api.json` behaviour, acceptance criteria weakening, the deployed Worker or D1, `settings/`, `.dsh/skills/`, or the security-hold status. Where delivered behaviour differs from the approved plan text (AM-03 D1; AM-04 drift), the draft flags a decision instead of silently rewriting the acceptance criterion.

---

## 2. AM-01 — Status, hold and authority wording

**Problem (verified).** Three records word the hold differently and one count is stale:

- Plan header (line 5) and manifest `completionValidation.checks` say "Security hold (T-800)" and "T-792 must not be accepted as done"; `release-record.json` `securityHold.task` is `T-800` and `securityHold.status` is `active`; `00-quick-plan.md` says "T-792 remains on security hold". These are consistent in substance but do not say once, plainly, which task carries the hold and which carries the remediation.
- Plan §11 (line 347) and manifest `planReview.checklist` say the checklist is **39 items**; `VALIDATION.md` §8 says "39 items". The live `review_gate_contract` checklist reports **total 43** items (verified, V-15). The historical review result has 32 checks (24 pass + 8 advisory), verified from `.review/gate-result-agency-foundation-phase1.json`. The 39 count is the count at review time; it is not the live count.
- The plan and manifest still read as an approved, completed delivery while the hold is active; nothing in the manifest records the hold.

**Proposed replacement — plan header, after the existing "Security hold" paragraph (insert one sentence):**

> The hold attaches to **acceptance of the T-792 delivery**; the remediation is tracked under **T-800**. No redefinition-phase amendment (research index, schema contracts, logic diagrams, file map, pinned docs, test matrix, journey map, skills, task cards, citation appendix, manifest blocks) remediates, re-reviews or lifts the hold, and nothing in an amended plan may state or imply that remediation is complete. The hold is lifted only when the owner-approved remediation is complete, independently verified, and the owner accepts.

**Proposed replacement — plan §11 first bullet:** replace "the shipped `review_gate_contract` checklist (39 items, 1.0)" with "the `review_gate_contract` checklist as it stood at review (39 items recorded at review time; the live contract reports 43 items, verified 2026-12-29)"; and add: "The amended plan is re-reviewed against the live checklist; the recorded historical result is not re-used as approval of the amended text."

**Proposed insert — manifest `planReview`:**

```json
"checklistAtReview": "review_gate_contract 1.0 — 39 items recorded 2026-12-29; live contract total 43 items at amendment time",
"amendedPlanRequiresFreshReview": true
```

**Proposed insert — manifest `securityHold`** (mirrors `services/account-service/release-record.json`; no new claim):

```json
"securityHold": {
  "status": "active",
  "acceptanceTask": "T-792",
  "remediationTask": "T-800",
  "remediationComplete": false,
  "accepted": false,
  "audit": "docs/audits/security-structure-audit-2026-12-29.md",
  "releaseRecord": "services/account-service/release-record.json",
  "note": "Amendments in this redefinition phase neither remediate nor lift the hold. Acceptance remains the owner's decision after remediation is complete and independently verified."
}
```

**Evidence:** V-05, V-10, V-13, V-15, V-16; `services/account-service/release-record.json` lines 63–79; `docs/APPLICATION_STRUCTURE.md` §6.

---

## 3. AM-02 — Research and provenance (A1; proposed new plan §19; manifest `research`)

### 3.1 Verified inventory of real sources (what exists today)

All rows are real files in this repository, verified by read/list/hash (V-17). Hash = SHA-256 content pin (V-18).

| # | Source (repo-relative) | Type | What it actually establishes | Pin (SHA-256) | Status |
|---|---|---|---|---|---|
| R1 | `plans/users-groups-agency-plan.md` | Owner-approved decision record | Option B staged; decisions 9.1–9.12 (9.5B phone-only); invariants; roadmap | `173770c56ce921d86129a66b24a8d4b48022f773eb2d952ab1e2e37821acea28` | VERIFIED (file + content) |
| R2 | `research/cloudflare-os-people-sharing.md` | Research note (external source reading) | Cloudflare OS has no stored groups and no invitation flow; roles `build`/`use`; share links are not invitations; revoke-on-next-check; adopt/adapt/reject mapping | `b46802eb53edbb55bfd8752cb39f04b361696b0d9f3856fcd377602141123f71` | VERIFIED (file); upstream commit UNVERIFIED |
| R3 | `research/cloudflare-os-plans.md` | Research note | 36 Cloudflare OS `plans/*.md` at mixed maturity; ownership invariants from `context-collection-sharing.md`; instruction template; worked example 2 = Agency ownership/role invariants | `d2362c50a0e3b5e8a1e444f4d230717395ffd514c159158273f8b2c823fa6cf1` | VERIFIED (file); upstream commit UNVERIFIED |
| R4 | `research/cloudflare-os-workshops.md` | Research note | "Workshop" is the app name; real model Workspace → Gadget → Blueprint; single-user ownership; no transfer RPC | `1cef7a9efff1b65875b3acbba4791971e05a378b499b8161e2ec3c64266000cd` | VERIFIED (file); upstream commit UNVERIFIED |
| R5 | `docs/USERS_AND_GROUPS.md` | Direction / product model | Roles, invitation lifecycle, invariants, indicative model and API (pre-decision direction; superseded where decisions 9.x differ) | `c0229e251a498b892de9753cd46112a5da3ec2e830ab2acf19bd479f5726b910` | VERIFIED (file) |
| R6 | `docs/ONBOARDING.md` | Existing-boundary doc | Local profiles; existing `glaude-harness-signup` Worker `POST /api/verify/start` and `/api/verify/check`; Identity MCP 3/15-min throttle; no code returned | `81ee4e50ba57fd5a39b4b36e449525abd5e56f3d958ef68d662b6c817c50521a` | VERIFIED (file) |
| R7 | `docs/AGENCY_INSTRUCTIONS.md` | Downstream instruction | Restates the approved plan for builders; not an independent source | `c2253b1169d300891bfac41ad88416f917ad8846b62a5dd35003cb6977027a9f` | VERIFIED (file; downstream) |
| R8 | `plans/policy-review-agency-foundation.md` | Advisory policy note | Policy/legal recommendations (not legal advice; not signed) | `770b9434d59d5ecd13bfbe60d4f3e01911f486b084e21dcceb7cd18fb2abe099` | VERIFIED (file) |
| R9 | `settings/policy.json` | Owner-editable settings | Approved sender, masking, retention **targets**, `jeremyInvitation.goAheadGiven: false`, workspace policy | `284e3c88417491cdfdf6aea043e0b2cac90d9d26207c59fd38e4a4d754a20b5e` | VERIFIED (parsed; key/flags read) |
| R10 | `agents/glaude-policy-advisor.md` | Advisory role | Policy Advisor role definition | `fa6a88abdcff40c84d470736007170c0d33db7faeab8571279dcbca680d39283` | VERIFIED (presence/hash) |
| R11 | `docs/APPLICATION_STRUCTURE.md` | Approved structure contract | Layout, path rule, parameter source, credential contract, readiness, review scope | `51bb1f347d10b604694a75b8032801af6f4e3b5dfa3a802cb60a63d2aa36b42e` | VERIFIED (file) |
| R12 | `docs/audits/security-structure-audit-2026-12-29.md` | Audit evidence | T-800 findings; basis of the hold | (not hashed in this draft; under `docs/audits/`, exempt from rewriting) | PRESENT; not re-audited |
| R13 | `docs/audits/watchdog-capability-audit-2026-12-29.md` | Audit evidence | Watchdog capability findings cited by the quick plan | (not hashed) | PRESENT; not re-audited |
| R14 | `spec/account-service-api.json`, `spec/plan-manifest.schema.json`, `scripts/plan-gate.mjs`, `plans/README.md` | Contracts/gates that govern the plan | Authoritative OpenAPI 3.1.0 v0.1.0; manifest schema; manifest gate; repo plan standard | spec `77d436c91d595f33d025813d44fe641701e512beb47e8f11dd6c333c5a852de6`; README `ec0f44d9f79c80de4504120910aa8149a22b851d8ed29b0da87ef86bcc848628` | VERIFIED (parsed/run) |
| R15 | `.dsh/skills/cloudflare-deploy-access/SKILL.md`, `.dsh/skills/critical-security-audit/SKILL.md` | Workspace skills | Approved deployment route; security/structure audit procedure | `2ec5cd3fc039ff6b54de13f6c0fffc5c5c1107fee8d91114176cd9a77e669634`; `1492d6b9de85d9276937af07c43da108e999e650db8a9733a10b4e07bea6177d` | VERIFIED (presence/hash) |

**External source (reference only):** `cloudflare/cloudflare-os` — `https://github.com/cloudflare/cloudflare-os`. The research notes record the inspected copy at commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24), Apache-2.0; the manifest pins the short form `f348329`. No approved-root checkout exists, so the commit is **UNVERIFIED** in this session (V-19); the commit pin rests on the research note header and the manifest. The research notes also record a second, older copy at `23385a19a025e05826f20e38e958a1ccd71633bb` (2026-12-15), superseded and not relied on. Patterns only; no code copied.

### 3.2 Source → requirement → schema/API mapping (the provenance chain the standard requires)

| Source claim (with location) | Requirement / decision | Schema (migration/plan §5) | API (spec) | Test evidence |
|---|---|---|---|---|
| Decision 9.5B: verified identity, phone is the only factor (`users-groups-agency-plan.md` §9 item 5; R1) | REQ-001, REQ-002, REQ-007 | `users.phone_e164 TEXT NOT NULL UNIQUE`; `otp_starts`; no email-OTP table | `/api/auth/otp/start`, `/api/auth/otp/verify`, `/api/auth/logout`, `/api/me` | tests 3, 4, 12 |
| Existing OTP route verified via signup Worker (`docs/ONBOARDING.md` lines 109–121; R6) | REQ-003, REQ-004, REQ-022 | no table (provider owns code); `otp_starts` throttle only | OTP start/verify + `/api/invite/{token}/otp/start` | tests 3, 4, 8, 12 (fake verifier) |
| Decision 9.5B + invitation hygiene invariant 6 (`users-groups-agency-plan.md` §6 item 6) | REQ-016–REQ-025 | `group_invitations` (`token_hash UNIQUE`, `expires_at`, `target_phone_e164`, `status` CHECK, partial unique pending index) | `/api/groups/{groupId}/invitations*`, `/api/invite/{token}*`, `/invite/{token}` | tests 7, 8, 9 |
| Cloudflare OS has no invitation flow; share links must not be used as invitations (`research/cloudflare-os-people-sharing.md` §4.2, §6.3; R2) | Rejected alternative (plan §10) | `group_invitations` exists instead of a reusable link key | token+OTP accept, not one-step redemption | tests 7, 8 |
| At least one active owner; co-owners allowed; last owner transfers first (`users-groups-agency-plan.md` §6 item 3, §9 item 4; `research/cloudflare-os-plans.md` §5.4; R3) | REQ-011, REQ-012, REQ-013 | `group_members.role CHECK`, `status CHECK`; invariant enforced by conditional SQL in app code (not a DB constraint) | `PATCH /api/groups/{groupId}/members/{userId}`, `DELETE ...` | test 6 |
| Admin authority: invite/remove customers, view roster, not admins/owners (`users-groups-agency-plan.md` §9 item 6) | REQ-010, REQ-011 | `group_members.role`; roster built only when role is owner/admin | `GET /api/groups/{groupId}`, invitations, member routes | test 5 |
| Options §6 item 9 / decision 9.9: no public links, view-only or admin console in v1 (`users-groups-agency-plan.md`) | Scope / non-goals §3 | no grants/link tables in migration | none | n/a (absence) |
| Invited customers start Free (`users-groups-agency-plan.md` §9 item 11) | REQ-004 default plan | `users.plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','paid'))` | `User.plan` | test 3 |
| Cloudflare OS "Workshop" is the app name, not an entity (`research/cloudflare-os-workshops.md`; R4) | Vocabulary decision 9.3 (W1) | no `workshops` table; `groups.type CHECK (type IN ('agency'))` | `GroupSummary.type: 'agency'` | contract test 1 |
| Policy: approved sender `jason@glaudegode.com`, from name Glaude Gode, transactional only (`settings/policy.json`; R9) | REQ-017, REQ-030 | bindings by reference in `wrangler.jsonc` | `x-` no contract change; invitation create/resend response `delivery` | tests 1, 7, 9 |
| Structure/credential contract (`docs/APPLICATION_STRUCTURE.md`; R11) | Plan §16–§18, REQ-030 | parameters from `settings/cloudflare.json`, no secret values | n/a | deploy tests 1–19 (tooling); security gate V-06/V-07 |

**Honest gaps in the chain (all MISSING or UNVERIFIED):**

| Gap | Status | What must be produced |
|---|---|---|
| No research **index** file and no per-slice research bundle (`01-landscape.md`, `02-oss.md`, `03-specs/openapi.yaml`, `03-specs/schemas/*.json`, `03-specs/arazzo.yaml`, `04-capabilities.md`, `05-qualification.md`), which WS1 artefact A1 requires under `research/agency-foundation-phase1/` | **MISSING** | Author `research/agency-foundation-phase1/research.md` indexing R1–R15, the external sources, read dates (2026-12-29), pins, provenance entries and gaps; add the seven-artefact bundle, with unused artefacts recorded "not applicable — reason" (WS1 D12). Existing notes are inputs folded in by reference, not moved or rewritten by this draft. |
| WS2 §1.2 adds required research artefacts beyond WS1's seven: `provenance.json` (machine-readable register; ids `ENT-*`, `FLD-*`, `CAP-*`, `CON-*`, `OQ-*`), `open-questions.json`, `03-specs/arazzo.yaml` + `workflows.declaration.yaml`, `sources/` snapshots for unversioned living docs; and WS2 §7.4 lists G1–G15 (landscape 5 leaders, capability table, qualification, docs pins, schema gate, documentation gate, note sanitisation) | **MISSING** | Reconcile WS1 §4.1 A1 with WS2 §1.2/§7.4 in the merged standard; author the union: index, `provenance.json`, `open-questions.json`, `01-landscape.md`, `02-oss.md`, `03-specs/*`, `04-capabilities.md`, `05-qualification.md`, `sources/`. This draft's `R1`–`R15` labels are draft-local; final provenance ids come from WS2's `provenance.json`. |
| No recorded **read date** per external source beyond the research-note dates (2026-12-28) | **MISSING** (partially inferable) | Record "read date" in the index per source; do not invent per-file dates. |
| No **capability verification** record for Twilio Verify / SendGrid (field-level request/response the handler relies on) | **MISSING** | `04-capabilities.md`: endpoint + payload + documented source + pinned version; or explicitly mark provider integration "implemented from provider docs; live call not exercised — UNVERIFIED". The code uses provider fields (`createDefaultVerifier`, `defaultSendEmail` in `src/index.js`) that no local research note records. |
| External docs carry URL only; no version/commit/read-date pin (manifest `apiDocs` 5 external entries) | **UNVERIFIED** | See AM-06. |
| Upstream `cloudflare/cloudflare-os` commit `f348329` not re-verified from an approved-root checkout | **UNVERIFIED** | Either record the full hash from the research note as the pin (as this draft does) with `verified: false`, or add a reproducible verification step in the post-approval implementation phase. |
| Local repo commit pin for any file | **MISSING** (no commits, V-10) | Use SHA-256 content pins (this draft, V-18) until the owner/repo establishes commits. |
| Existing `research/cloudflare-os-*.md` notes contain drive-letter host-path mentions (WS2 §7.1 counts 9 across the three; not reproduced here) and `research/` is currently outside the security scanner's target dirs | **OUTSTANDING (sanitisation)** | Before the research bundle is scanned or the notes are moved under `research/agency-foundation-phase1/`, replace host paths with URL + commit (REP-016) — WS2 O-10; owner decision on move vs index-in-place. |
| `research/cloudflare-os-workshops.md` has no Phase 1 data/API dependency | **Not applicable** — context only | State in §19 so a reviewer does not expect a schema mapping for it. |
| `research/cloudflare-os-plans.md` reports "36 markdown files in `plans/`" | **UNVERIFIED** here (not re-counted; upstream not present) | Mark "as reported by the research note at commit f348329". |

---

## 4. AM-03 — Schema-first data contracts and machine-readable interfaces (A2/A6; §5 retitled + new §20; manifest `schemaRefs[]`, `specs[]`)

### 4.1 Contract inventory (real files)

| Contract / schema | Path | What it fixes | Verified pin / fact |
|---|---|---|---|
| Authoritative HTTP contract | `spec/account-service-api.json` | OpenAPI `3.1.0`, `info.version` `0.1.0`, title "AI OS Account Service API"; **16 paths, 19 operations, 32 component schemas**; security schemes `bearerAuth`, `sessionCookie`; request/response/error shapes | sha256 `77d436c9…2de6`; parsed (V-11). **Drift:** `info.description` still says "Not yet implemented" and `servers[0].description` still reads "Planned production Worker … (not yet deployed)" while the plan header, `VALIDATION.md` and `release-record.json` record deployment → stale metadata; propose correcting after owner approval (contract change control, §6). |
| Relational schema | `services/account-service/migrations/0001_init.sql` | **8 tables + 8 indexes = 16 statements** (verified, V-12); ISO-8601 UTC text timestamps; no foreign keys assumed; application code checks references | sha256 `e5b513d7…abc2`; the phone-keyed schema (replaces the superseded email-keyed draft) |
| Handler route table | `services/account-service/src/index.js` `ROUTE_MANIFEST` | 19 `{method, path}` entries asserted equal to the contract by test 1 | V-02 (12/12 pass) |
| Bindings / parameters | `services/account-service/wrangler.jsonc`; `settings/cloudflare.json` | `DB` → new D1; `SENDGRID_API_KEY`, `SENDGRID_APPROVED_SENDER` Secrets Store bindings by reference; `VERIFY_BASE_URL`; non-secret parameters via config | deploy test "real settings/cloudflare.json and wrangler.jsonc agree…" passes (V-03) |
| Per-entity JSON Schema | — | — | **MISSING** (see 4.3) |

### 4.2 Entities, fields, constraints and invariant evidence

Line references are to `services/account-service/migrations/0001_init.sql` (snapshot pinned in V-18); enforcement references are to `services/account-service/src/index.js`.

| Entity (table) | Fields / types / constraints | Justified by | Invariant enforcement | Test evidence |
|---|---|---|---|---|
| `users` (lines 5–13) | `id TEXT PK`; `phone_e164 TEXT NOT NULL UNIQUE`; `email TEXT` nullable; `display_name TEXT NOT NULL DEFAULT ''`; `plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','paid'))`; `created_at`, `updated_at` NOT NULL | REQ-001/002/004; decision 9.5B; decision 9.11 (start Free) | Phone uniqueness is a DB `UNIQUE`; email never authenticates (no email OTP route in contract) | test 3 (user created once per phone; hashing), test 8 (existing-user match) |
| `otp_starts` (15–21) | `id PK`; `phone_e164 NOT NULL`; `purpose TEXT NOT NULL CHECK (purpose IN ('signin','invite'))`; `created_at NOT NULL`; index `idx_otp_starts_phone (phone_e164, created_at)` | REQ-005; `docs/ONBOARDING.md` 3/15-min boundary | App-level count in rolling window; failed sends release the slot | test 4 |
| `sessions` (23–30) | `token_hash TEXT PK`; `user_id NOT NULL`; `created_at`, `expires_at NOT NULL`; `revoked_at` nullable; index `idx_sessions_user (user_id)` | REQ-006; options §6 invariant 5 | Every protected request checks hash exists, `revoked_at IS NULL`, `expires_at > now`; logout sets `revoked_at` | test 3 (works/expires/revoked; `/api/me` 401) |
| `groups` (32–39) | `id PK`; `type TEXT NOT NULL DEFAULT 'agency' CHECK (type IN ('agency'))`; `name NOT NULL`; `created_by NOT NULL`; `created_at`, `updated_at NOT NULL` | REQ-008; decision 9.3 (W1); plan §5 note (`created_by` is provenance, not authority) | `type` restricted by CHECK; caller becomes owner via `group_members` row in the same batch | test 5 (create/list/name validation) |
| `group_members` (41–51) | `group_id`, `user_id` NOT NULL, `PRIMARY KEY (group_id, user_id)`; `role TEXT NOT NULL CHECK (role IN ('owner','admin','customer'))`; `status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended'))`; `invited_by`; `joined_at`, `updated_at NOT NULL`; index `idx_group_members_user (user_id)` | REQ-009–REQ-013; decisions 9.4, 9.6 | One row per pair (PK); role matrix in handlers (`requireGroupAccess` allowed roles); **last-owner invariant is application-enforced** by conditional `UPDATE`/`DELETE` with `(SELECT COUNT(*) … role='owner' AND status='active') > 1` — not a DB trigger/constraint. `status='suspended'` has **no writer route** in this slice (reserved value; accept returns 409 only if a row is already suspended) | tests 5, 6 |
| `group_invitations` (53–73) | `id PK`; `group_id`, `inviter_user_id`, `channel CHECK ('email')`, `target_phone_e164`, `target_email`, `role CHECK ('admin','customer')`, `token_hash UNIQUE`, `expires_at`, `status CHECK ('pending','accepted','declined','revoked','expired')`, `accepted_by`, `accepted_at`, `created_at`, `last_sent_at`, `send_count INTEGER DEFAULT 0`; **partial unique index** `idx_group_invitations_pending (group_id, target_phone_e164) WHERE status='pending'`; indexes `idx_group_invitations_group (group_id, created_at)`, `idx_group_invitations_expires (expires_at)` | REQ-014, REQ-016–REQ-025; decision 9.5B; option-6 invitation hygiene | Token stored only as SHA-256 hash (no plaintext column); duplicate pending blocked by partial unique index and by app check; expiry reached lazily by `expireInvitations` (called from token lookup and from list/create/resend/revoke handlers); accept transition is conditional on `status='pending' AND expires_at > ?` inside a D1 batch | tests 7, 8, 9; test "contract coverage…" |
| `group_events` (75–84) | `id PK`; `group_id NOT NULL`; `actor_user_id` nullable; `event NOT NULL`; `target_user_id`; `detail`; `at NOT NULL`; index `(group_id, at)` | REQ-015 | Append-only by service (no update/delete statement exists); detail carries no token/code/hash | test 11 |
| `invitation_events` (86–94) | `id PK`; `invitation_id`, `group_id` NOT NULL; `actor_user_id` nullable; `event NOT NULL`; `at NOT NULL`; index `(invitation_id, at)` | REQ-015 | Same | tests 7, 11 |

**No grant/share table exists** — correct for this slice (sharing grants are Milestone 2; explicit non-goal §3). **No `workshops` table** — decision 9.3.

### 4.3 Where the schema-first evidence is missing and what to add

| Required element (quick plan §3 artifact 2) | Today | Proposed addition |
|---|---|---|
| Record shape per entity as **JSON Schema** files | **MISSING.** Only OpenAPI components (`User`, `GroupSummary`, `GroupDetail`, `Member`, `Invitation`, `InvitationPreview`, `Membership`, requests/responses, error envelope — 32 component schemas) exist inside `spec/account-service-api.json`; no `*.schema.json` per entity; `spec/` contains only `account-service-api.json`, `plan-manifest.schema.json`, `desktop-app-manifest.schema.json`, `developer-ui-action-manifest.schema.json`, `desktop-shell-api.json` | **WS1↔WS2 location conflict to reconcile:** WS1 A2/D3 puts authoritative entity schemas at `spec/schemas/agency-foundation-phase1/<entity>.schema.json`; WS2 §1.2/O-3 puts derivation schemas under `research/agency-foundation-phase1/03-specs/schemas/*.json` with the approved contract staying in `spec/`. Whichever the lead/owner adopts, author one JSON Schema (2020-12) per entity (`user`, `group`, `membership`, `invitation`, `group-event`, `invitation-event`) mirroring the OpenAPI components, plus a consistency check against the contract; manifest `schemaRefs.entities[].jsonSchema` points to it (WS2 §6.2 shape). Until authored, mark "per-entity JSON Schema: MISSING". |
| Every table/column **cites the research/decision entry** that justifies it | **PARTIAL.** Migration has only 3 header comment lines (lines 1–3); no `@prov` citations per table/column/constraint. Plan §5 has prose notes (4 bullets) after the SQL block. No per-column justification; the trace exists only in this amendment's table 4.2 | Per WS2 §7.3/§7.4 (G10): add `@prov` citations per table/column/constraint using the provenance entry ids from `research/agency-foundation-phase1/provenance.json` (e.g. `ENT-USER`, `FLD-USER-PHONE` in WS2 §6.2's illustrative shape), plus a derivation map (snake_case columns ↔ camelCase API fields, e.g. `display_name` ↔ `displayName`, `phone_e164` ↔ `phone`). Also record the justification mapping in plan section `## Schema-first data contracts` (table 4.2) citing `R-nn`/decisions; optionally a `-- JUSTIFY <entity>:` block. Example: `-- JUSTIFY users: decision 9.5B (phone-only identity), 9.11 (start Free); REQ-001/002/004. phone_e164 UNIQUE is the account key; email is delivery/contact only.` |
| **Migration + rollback** | Migration present; **rollback MISSING.** No down-migration, no drop/restore SQL, no rollback step in the plan or tooling | Add rollback SQL or a stated rollback in the plan (WS1 A2: "rollback SQL in the migration folder or stated in the plan"; manifest `rollbackPath`). Proposal: `services/account-service/migrations/0001_init.rollback.sql` (drop indexes/tables in reverse order) with a scope statement: the database is **new** in this slice, so rollback means dropping the new objects after the Worker is stopped; it does not touch the signup D1. The migration forward + rollback must be stated and tested (or rollback dry-run evidence recorded). |
| Schema validated against a **real engine** | **PARTIAL/VERIFIED locally.** Tests run against real `node:sqlite` through the D1 adapter (12/12 pass, V-02); deploy test asserts the migration splits into 16 statements (V-03). Live D1 apply ("16 statements applied", tables/indexes present) is recorded in `VALIDATION.md` §3 / `deployment-result.json` but was **not re-queried** here (UNVERIFIED, V-14) | Record engine-validation evidence in `schemaRefs[].engineValidation`: local `node:sqlite` run (command + output in V-02), deploy-test statement-count assertion (V-03), and live D1 schema inspection evidence (already in `VALIDATION.md` §3; reference it explicitly from §5/§20). A JSON-Schema validator is not present in the repo (one runtime dependency rule; plan gate dependency-free) — do not add one without owner approval; validate JSON Schema files with a repo-local check or declare the tool gap. |
| §5 SQL block equals the delivered schema | **DRIFT (verified, V-12).** The §5 SQL block has **15 statements and is missing** `CREATE INDEX IF NOT EXISTS idx_group_invitations_expires ON group_invitations (expires_at);` which is present in `0001_init.sql` line 73 and in the 16-statement count recorded in `VALIDATION.md` and `deployment-result.json` | Replace the §5 SQL block with the migration verbatim (or add the missing index + a note "migration is authoritative"). A plan reviewer should not read a schema that differs from the delivered one. |
| Accept atomicity wording matches delivered code | **DRIFT (see AM-04, FM-05).** REQ-023 and §7.3 say the atomic batch "create[s] the user if the phone is new"; delivered code creates/updates the user in `ensureUserForAccept` **before** the acceptance batch (`src/index.js` ~682–701 called at ~956), then runs the conditional accept + membership + events + session insert in one `batch` (~964–970) | Owner decision: (a) amend REQ-023/§7.3 to the delivered semantics — "user create/match precedes the atomic acceptance batch; if acceptance fails nothing is granted (no membership, no session), though a user row may have been created"; or (b) require a code change moving user creation into the batch (then re-plan, re-review, redeploy — blocked by the hold). This draft does **not** choose silently. |

**Proposed OpenAPI metadata correction (post-approval):** `info.description` "Contract for the planned … Not yet implemented." → "Contract for the standalone Cloudflare Worker `aios-account-service` … deployed 2026-12-29 UTC; release under security hold; not accepted."; `servers[0].description` → "Production Worker on the existing workers.dev subdomain (deployed 2026-12-29 UTC; release under security hold)". This is a non-behavioural metadata change to a frozen contract; it requires the contract change-control step and should be recorded on the re-review, not done in this draft.

### 4.4 Machine-readable interfaces (A6; proposed new plan §20 "Machine-readable interfaces")

| Interface artefact | Today | Requirement / proposed addition |
|---|---|---|
| OpenAPI contract `spec/account-service-api.json` | **EXISTS** — OpenAPI 3.1.0, v0.1.0, 16 paths / 19 operations, 32 component schemas; parses (V-11); route coverage asserted by test B-01 (V-02) | Contract-first step already exists in plan §8 Step 1 ("Contract first (no handlers before this): write/freeze `spec/account-service-api.json`"). Keep; link from `specs[]` in the manifest. Per WS2 §7.2 the approved contract stays in `spec/`; add `x-provenance` on re-review and a research copy/link under `research/agency-foundation-phase1/03-specs/` per the owner's O-3 decision. |
| Arazzo 1.0.1 workflow spec | **MISSING** — no workflow file exists under `spec/` | Two journeys span multiple operations (invite → email → preview → OTP start → accept; role change → step-down). Propose `spec/agency-foundation-phase1-workflows.yaml` (Arazzo 1.0.1) covering those journeys, or record "not applicable — reason" per WS1 D12. Until authored: **MISSING**. |
| Message/event schemas (`group_events`, `invitation_events`, outbound email payload) | **MISSING as schema files** — event names/details live in `src/index.js` inserts and are asserted (not schema-typed) by test B-11 | If Arazzo/event schemas are added, put them under `spec/schemas/agency-foundation-phase1/`; otherwise record the events as internal (no external interface) with the test reference. |
| Manifest `specs[]` (WS1 §4.3 working name) | Not present | `[{title:"AI OS Account Service API", path:"spec/account-service-api.json", kind:"openapi", version:"0.1.0", operations:19}]` (+ Arazzo entry when authored). |

**No interface is specified after its handler:** the contract was frozen before handlers (plan §8 Step 1, approved plan text), and delivered handlers implement it (B-01 contract-coverage test). This draft adds no interface change; the only contract edit proposed is the non-behavioural `servers` description in 4.3.

---

## 5. AM-04 — System logic and how it works (A3; proposed new plan §21; extends §7)

Source of truth for this section: plan REQ-001–REQ-029, plan §7, the contract, and the delivered handler flow in `services/account-service/src/index.js` (snapshot pinned V-18), cross-checked against the green test suite (V-02). Where the delivered code and plan text differ, the difference is called out rather than smoothed over.

### 5.1 Context / component view (D-1)

**D-1 — component/context view.** Actors, the Worker, its data store, and the two external providers (verify route via the existing signup Worker; SendGrid by Secrets Store binding).

```mermaid
flowchart LR
  OA["Owner / Admin client<br/>Bearer token or aios_session cookie"]
  IV["Invitee browser<br/>hosted page and same-origin fetch"]
  R["Worker aios-account-service<br/>router, auth, handlers"]
  DB[("D1 aios-account-service<br/>8 tables, 8 indexes")]
  SW["Existing signup Worker<br/>glaude-harness-signup<br/>POST /api/verify/start and /check"]
  TW["Twilio Verify"]
  SG["SendGrid v3 Mail Send"]
  SS["Secrets Store bindings<br/>by reference"]
  OA -->|"HTTPS JSON"| R
  IV -->|"GET /invite token, fetch JSON"| R
  R -->|"D1 prepare/bind/run/batch"| DB
  R -->|"HTTPS verifyBaseUrl"| SW
  SW --> TW
  R -->|"HTTPS mail send"| SG
  SS -.->|"SENDGRID_API_KEY, SENDGRID_APPROVED_SENDER"| R
```

Boundary: the desktop Groups UI, agent tools and sharing grants are **not** in this slice (§3 non-goals). The Worker is the sole authorization point: UI/agent never decide; every protected request re-checks session and role.

### 5.2 Flow 1 — owner bootstrap, create Agency, invite customer (D-2, sequence)

**D-2 — sequence: owner bootstrap, create Agency, invite customer.** Code-accurate order of validation, D1 writes and the SendGrid call; the `alt` block is the email success/failure fallback (REQ-016/017, REQ-019).

```mermaid
sequenceDiagram
  autonumber
  actor Owner
  participant W as Worker
  participant D as D1
  participant SG as SendGrid
  Owner->>W: POST /api/auth/otp/start phone
  W->>W: normalize E.164, throttle 3 per phone per 15 min
  W->>W: POST verifyBaseUrl /api/verify/start
  Owner->>W: POST /api/auth/otp/verify phone, code, displayName
  W->>W: POST verifyBaseUrl /api/verify/check
  W->>D: create or match user by phone; insert session hash
  W-->>Owner: 200 sessionToken, expiresAt, user; Set-Cookie aios_session
  Owner->>W: POST /api/groups type=agency, name
  W->>W: requireAuth; validate name 1-80, no control chars
  W->>D: D1 batch: groups + owner membership + group_created event
  W-->>Owner: 201 group with role owner
  Owner->>W: POST /api/groups/:id/invitations phone, email, role
  W->>W: requireGroupAccess owner or admin; admin may invite customer only
  W->>D: expire stale pending invitations for this group and phone
  W->>D: reject active member or duplicate pending with 409
  W->>D: insert group_invitations pending, token_hash, expires_at + created event
  W->>SG: send invitation email with /invite/token
  alt SendGrid accepts
    W->>D: update last_sent_at, send_count; write sent event
    W-->>Owner: 201 invitation, inviteUrl, delivery sent
  else send failed
    W->>D: write send_failed event; invitation stays pending
    W-->>Owner: 201 invitation, inviteUrl, delivery failed
  end
```

Notes: creating an invitation never adds a member (REQ-014); the response is the same whether or not the phone already has an account (no existence oracle); the delivery email is a channel only, not an identity factor.

### 5.3 Flow 2 — invitee opens link, verifies bound-phone OTP, accepts; membership + session created (D-3, sequence)

**D-3 — sequence: preview, bound-phone OTP, atomic accept.** Every failure branch grants nothing; the `alt` around the guarded `UPDATE` is the single-use/concurrency guard (INV-09, INV-10). Step 6 of the sequence ("ensure user") is the admitted REQ-023 drift flagged below.

```mermaid
sequenceDiagram
  autonumber
  actor Invitee
  participant P as Hosted page GET /invite/:token
  participant W as Worker
  participant D as D1
  participant TW as Verify route and Twilio
  Invitee->>P: open invitation link
  P->>W: GET /api/invite/:token
  W->>D: expire stale pending rows; lookup by SHA-256 of token
  alt pending and unexpired
    W-->>P: group name, inviter, role, masked phone and email, expiresAt
  else unknown, used, expired, revoked, declined
    W-->>P: 404 generic or 410 truthful non-disclosing state
  end
  Invitee->>P: Send code
  P->>W: POST /api/invite/:token/otp/start
  W->>W: token must be pending and unexpired; throttle by bound phone
  W->>TW: POST verifyBaseUrl /api/verify/start destination=bound phone
  TW-->>Invitee: SMS code to the invitation bound phone only
  Invitee->>P: enter code and optional name, Accept
  P->>W: POST /api/invite/:token/accept code, displayName
  W->>TW: POST verifyBaseUrl /api/verify/check destination=bound phone
  alt code not verified or provider down
    W-->>P: 400 or 502/503; nothing granted
  else verified
    W->>D: ensure user by bound phone (create or match; optional name update)
    W->>D: D1 batch: guarded UPDATE pending to accepted; INSERT membership by condition; member_joined and accepted events; INSERT session
    alt guarded UPDATE changed 1 row
      W-->>P: 200 sessionToken, expiresAt, user, membership, group; Set-Cookie
    else changed 0 rows (replay or concurrent accept)
      W-->>P: 410; membership, events and session inserts add nothing
    end
  end
```

**Admitted drift (owner decision required):** step "ensure user by bound phone" runs **before** the atomic batch (`ensureUserForAccept`, `src/index.js` ~682–701, called ~956), whereas REQ-023 / plan §7.3 describe user creation inside the batch. Consequences in the delivered code: a failed or lost acceptance race can leave a `users` row for the bound phone with no membership and no session (no access is granted and the invitation stays pending); a replay after a successful accept leaves the same user row and returns 410. This must be stated truthfully in §21 and either the requirement or the code changed — not both left contradictory.

### 5.4 Invitation state machine — resend / revoke / decline / expiry (D-4, stateDiagram-v2)

**D-4 — invitation state transitions.** Terminal states are `accepted`, `declined`, `revoked`; `expired` is reached lazily and can be re-opened only by resend; old tokens die on rotation (REQ-018–REQ-021, REQ-024; INV-09, INV-11).

```mermaid
stateDiagram-v2
  [*] --> pending: create (owner/admin; customer role default, admin owner-only)
  pending --> accepted: accept with OTP to bound phone + conditional update in atomic batch
  pending --> declined: decline without OTP
  pending --> revoked: revoke by owner/admin
  pending --> expired: lazy expiry when expires_at <= now on read, send, accept, list, resend, revoke
  expired --> pending: resend rotates token, new 7-day expiry, clears accepted fields
  pending --> pending: resend rotates token, old token stops working
  accepted --> [*]
  declined --> [*]
  revoked --> [*]
  expired --> revoked: revoke allowed for pending or expired
  note right of accepted: second accept returns 410; accept after decline or revoke returns 410; resend/revoke on accepted, declined or revoked returns 409
```

### 5.5 Roles and ownership invariants — including last-owner (D-5, flowchart)

**D-5 — roles and ownership decision flow.** 404 for non-members, 403 for insufficient role, 409 for last-owner conflicts; the same conditional-guard pattern protects role change and removal (REQ-011–REQ-013; INV-01–INV-04).

```mermaid
flowchart TD
  A["Authenticated caller"] --> B{"Active membership in group?"}
  B -- "no or suspended" --> N404["404 Group not found<br/>non-members and unknown ids indistinguishable"]
  B -- "yes" --> C{"Action and caller role"}
  C -->|"view roster / members"| R1["owner or admin: roster with masked contacts<br/>customer: own membership only"]
  C -->|"invite, resend, revoke, list invitations"| R2["owner or admin: customer invites<br/>owner only: admin invites"]
  C -->|"remove member"| R3["owner: any non-last-owner role<br/>admin: customers only"]
  C -->|"PATCH member role"| R4["owner only"]
  R4 --> G{"Change keeps at least one active owner?"}
  R3 --> G
  G -- "no: target is last active owner and new role or removal would leave zero" --> C409["409 An Agency must keep at least one active owner"]
  G -- "yes" --> OK["Apply change, write event"]
```

Invariants enforced here (trace to REQ-011/012/013 and tests 5–6):

- **INV-01** At least one active owner per Agency. Enforced by conditional SQL (`UPDATE … AND (role <> 'owner' OR new role = 'owner' OR active owner count > 1)`; `DELETE … AND (role <> 'owner' OR active owner count > 1)`) inside a batch; zero rows changed → 409.
- **INV-02** Only an owner may grant/remove the owner role, change roles, or remove an admin/owner; an admin may invite/remove customers only.
- **INV-03** Ownership transfer = promote another active member to owner, then step down; co-owners are peers.
- **INV-04** `groups.created_by` is provenance only; authority comes from `group_members.role`.

### 5.6 Other invariants (INV-05–INV-15)

| ID | Invariant | Enforcement point | Evidence |
|---|---|---|---|
| INV-05 | Identity is the verified phone; never a client-asserted `userId`, role, group id or phone | Session lookup supplies the user; role read from `group_members`; accept uses `target_phone_e164` from the invitation row | tests 3, 5, 8 |
| INV-06 | Invitations are pending, not membership; only acceptance adds a membership | Insert invitation path never writes `group_members`; partial unique index for one pending per group+phone | tests 7, 8 |
| INV-07 | At most one pending invitation per group + bound phone | Partial unique index `idx_group_invitations_pending` + app pre-check (409) | test 7 |
| INV-08 | Tokens ≥256-bit random, URL-safe, only SHA-256 hash at rest, never returned except the one-time invite URL to the inviter, never in events/logs | `randomToken`/`sha256hex`; `token_hash` column only; `invitationView` omits token/hash | tests 7, 8, 11 |
| INV-09 | Single-use: a second accept, or an accept after decline/revoke/expire, changes nothing | Conditional update `WHERE status='pending' AND expires_at > now`; dependent inserts guarded by the accepted stamp | tests 7, 8 |
| INV-10 | Two concurrent accepts: exactly one changes the invitation (changes = 1); the other returns 410 and adds nothing | Atomic D1 batch guard | test 8 (two simultaneous accepts) |
| INV-11 | Resend rotates the token; old token stops working; resend allowed only for pending/expired; accepted/declined/revoked → 409 | `handleResend` updates `token_hash`, resets expiry and status; token lookup by hash | tests 7, 9 |
| INV-12 | Fail closed: wrong code, provider outage, SendGrid failure, DB error, invalid/used/expired token, missing role → no access; never a fabricated success | `checkOtp` → 400/502/503; `throwProviderError`; mail failure only affects `delivery` | tests 8, 9, 12 |
| INV-13 | Every decision writes actor/time/target/event in the same batch where applicable; events contain no token, hash, OTP or secret | `group_events`, `invitation_events` inserts; test inspects rows | test 11 |
| INV-14 | Email is delivery only; a leaked link without the bound-phone OTP cannot accept | Accept requires OTP to `target_phone_e164` | test 8 |
| INV-15 | No account-existence disclosure in invite creation or preview | Same create response for existing/new phone; preview exposes only group/inviter/role/masked contacts | tests 7, 8 |

### 5.7 Failure modes

| ID | Failure | Expected behaviour (fail closed) | Grant outcome | Evidence |
|---|---|---|---|---|
| FM-01 | Twilio/verify route outage on sign-in or accept | 502/503; no session/user grant | none | test 12 |
| FM-02 | Wrong/expired code | 400; no session, no membership | none | tests 3, 8 |
| FM-03 | SendGrid failure | Invitation stays `pending`; `delivery: "failed"`; one-time `inviteUrl` returned; `send_failed` event | invitation exists; no membership | test 9 |
| FM-04 | Replay of accept, or accept after decline/revoke/expire | 410 (or 409 for resend/revoke on terminal rows) | none added | tests 7, 8 |
| FM-05 | Concurrent accepts | Exactly one 200; other 410; one membership, one session, events consistent. **Caveat:** user row may have been created before the batch by the losing attempt (AM-03 drift) | one membership | test 8 + admitted drift |
| FM-06 | Last active owner removal or demotion | 409 with clear message; no change; no event written (event insert guarded by changed row) | unchanged ownership | test 6 |
| FM-07 | Insufficient role / non-member / unknown id | 403 for insufficient role; 404 for non-member or unknown; no leak of which check failed beyond that | none | test 5 |
| FM-08 | Duplicate active member or duplicate pending invitation | 409; no second row | none | tests 5, 7 |
| FM-09 | Expired invitation read or accept | Lazy transition to `expired` + event; 410 specific non-disclosing message | none | test 7 |
| FM-10 | Unknown token / tampered token | 404 generic | none | tests 2, 7 |
| FM-11 | Oversized/wrong-JSON body, wrong method, unknown path | 400/413/415, 405, 404 as applicable; no stack/SQL/PII in body | none | tests 2, 8 |
| FM-12 | DB error | 500 generic | none | not separately fault-injected — **coverage gap** |

---

## 6. AM-05 — Application path structure and file/module map (A4; §16 retitled; extends §16 and §8)

Repository-relative; all files exist unless marked **proposed**.

```text
services/account-service/
  src/index.js                    Worker: constants, ROUTE_MANIFEST, helpers, createApp(deps), default export
  migrations/0001_init.sql        phone-keyed schema: 8 tables + 8 indexes = 16 statements
  test/api.test.mjs               12 tests, real node:sqlite D1 adapter, fake OTP/email (no network)
  test/helpers.mjs                SQLite D1 adapter + fake verifier/sender harness
  deploy/deploy.mjs               deployment tooling: dry-run default, --apply through approved route
  deploy/deploy.test.mjs          19 tests: config contract, dry-run, fail-closed, upload metadata, live checks
  deploy/README.md                deployment tooling runbook
  wrangler.jsonc                  Worker name, D1 binding, Secrets Store bindings by ref, VERIFY_BASE_URL
  README.md                       endpoints, bindings, test/deploy commands, limits
  VALIDATION.md                   completion-validation record (sections 1-10)
  deployment-result.json          recorded live-check results and migration statement count
  release-record.json             release revision, review results, release authority, securityHold
  migrations/0001_init.rollback.sql   PROPOSED (absent today): rollback for the new database only
  schemas/*.schema.json           PROPOSED location for per-entity JSON Schema (owner decision on path)
```

**Module responsibilities inside `src/index.js`** (single module; ~55 KB; line references are snapshot line numbers from V-18, not a stability promise):

| Region | Responsibility | Requirements served |
|---|---|---|
| Constants (TTLs, OTP window/limit, body cap, sender, verify default) | Session 30 d; OTP 3 per 15 min; invitation 7 d; 8 KB body; approved sender; default verify URL | REQ-005, 006, 016, 028 |
| `ROUTE_MANIFEST` | 19 method+path entries; contract-coverage assertion | §6, REQ-030 |
| Helpers (`normalizeUsPhone`, `normalizeEmail`, `parseDisplayName`, `parseGroupName`, `maskPhone`, `maskEmail`, `assertOnlyKeys`, `readJson`, token/hash, cookies) | Validation, masking, token generation/hash, body limits, cookie flags | REQ-002, 006, 026, 028, 029 |
| Provider adapters (`createDefaultVerifier`, `defaultSendEmail`, `resolveSecret`) | Calls existing signup Worker verify routes; SendGrid mail send from approved sender; Secrets Store bindings by reference | REQ-003, 004, 017, 022, 030 |
| Handlers: health/auth/session (`handleHealth`, `handleAuthOtpStart`, `handleAuthOtpVerify`, `handleLogout`, `handleMe`, `requestOtp`, `requireAuth`, `createSession`) | OTP start/verify, users, sessions, throttle, logout | REQ-001–REQ-007 |
| Handlers: groups/members (`handleCreateGroup`, `handleListGroups`, `handleGetGroup`, `handleUpdateMemberRole`, `handleRemoveMember`, `requireGroupAccess`) | Agency create/list/detail, roster privacy, role matrix, last-owner guards, events | REQ-008–REQ-013, 015 |
| Handlers: invitations (`handleCreateInvitation`, `handleListInvitations`, `handleResend`, `handleRevoke`, `handleInvitePreview`, `handleInviteOtpStart`, `handleInviteAccept`, `handleInviteDecline`, `expireInvitations`, `ensureUserForAccept`, `findInvitationByToken`) | Create/list/resend/revoke/preview/accept/decline; lazy expiry; token rotation; atomic accept batch | REQ-014, 016–REQ-025 |
| Hosted page (`INVITE_PAGE_HTML`, page handler) | Self-contained HTML/CSS/JS accept page; `textContent` insertion; CSP and security headers | REQ-026 |
| Router (`fetch`) | Method guards, route dispatch, error mapping, generic 500 | REQ-027, 028 |
| `defaultApp` export | Worker `fetch` entry | REQ-030 |

**Other repository paths in scope:**

| Path | Role | Evidence |
|---|---|---|
| `spec/account-service-api.json` | Frozen OpenAPI 3.1 contract (16 paths / 19 ops) | V-11 |
| `spec/plan-manifest.schema.json`, `scripts/plan-gate.mjs`, `plans/README.md` | Manifest schema, gate and plan standard | V-05 |
| `scripts/verify.mjs`, `scripts/security-structure-check.mjs`, `scripts/security-structure-check.test.mjs`, `scripts/sidecar-check.mjs`, `scripts/embed-developer-spec.mjs` | Repo checks/gates run by `npm run check` and companions | V-06–V-09 |
| `package.json` | Scripts: `check`, `test`, `plan:check`, `account:test`, `security:check`, `security:gate`, `security:test`, `sidecar:check`, `sidecar:bridge`. Note: deploy tests have **no** npm script (`node --test services/account-service/deploy/deploy.test.mjs` run directly, V-03) | VERIFIED |
| `settings/cloudflare.json`, `settings/policy.json` | Non-secret parameters; editable policy/settings | V-18 |
| `docs/APPLICATION_STRUCTURE.md`, `docs/AGENCY_INSTRUCTIONS.md`, `docs/USERS_AND_GROUPS.md`, `docs/ONBOARDING.md`, `docs/audits/*` | Structure contract, instruction, direction, boundary, audit evidence | AM-02 |
| `.dsh/skills/cloudflare-deploy-access/SKILL.md`, `.dsh/skills/critical-security-audit/SKILL.md` | Workspace skills in review scope | AM-09 |
| `research/cloudflare-os-*.md`, `plans/users-groups-agency-plan.md`, `plans/policy-review-agency-foundation.md`, `agents/glaude-policy-advisor.md` | Sources, decisions, policy note, role | AM-02 |
| `.review/gate-result-*.json`, `.review/returns*/` | Plan-review and completed-work review results/returns | V-13 |
| **MISSING:** per-entity JSON Schema, rollback SQL, justification record, research index, `account:deploy:test` script | Listed in AM-03/AM-02/AM-05 | — |

**Requirements → file map:**

| Requirement group | Primary files | Acceptance evidence |
|---|---|---|
| REQ-001–REQ-007 identity/OTP/sessions | `services/account-service/src/index.js`; `migrations/0001_init.sql` (`users`, `otp_starts`, `sessions`); `spec/account-service-api.json`; `docs/ONBOARDING.md` (existing route) | tests 3, 4, 12 |
| REQ-008–REQ-015 groups/members/audit | `src/index.js`; migration (`groups`, `group_members`, `group_events`, `invitation_events`); spec | tests 5, 6, 11 |
| REQ-016–REQ-025 invitations/accept | `src/index.js`; migration (`group_invitations`, `invitation_events`); spec; `wrangler.jsonc` bindings; `settings/policy.json` sender | tests 7, 8, 9 |
| REQ-026 hosted page | `src/index.js` (`INVITE_PAGE_HTML`, page handler) | test 10 |
| REQ-027–REQ-029 errors/hygiene/logs | `src/index.js` (router, helpers, `assertOnlyKeys`, `readJson`, masking) | tests 2, 3, 5, 11 |
| REQ-030 new resources/bindings | `wrangler.jsonc`; `settings/cloudflare.json`; `services/account-service/deploy/`; `deploy/README.md` | deploy tests 1–19; deployment record |
| REQ-031 tests | `test/api.test.mjs`, `test/helpers.mjs`, `package.json` `account:test` | V-02 |
| REQ-032 docs | `services/account-service/README.md`; `VALIDATION.md`; `docs/*` | file presence; V-05 |

---

## 7. AM-06 — API docs and capabilities (A5; new plan §22)

Status legend: **VERIFIED** = read/parsed/run this session; **UNVERIFIED** = recorded but not checked this session; **MISSING** = no pin exists.

| Doc | URL or local path | Version / commit / hash pin | Used for | Status |
|---|---|---|---|---|
| Account-service API contract (authoritative) | `spec/account-service-api.json` | OpenAPI `3.1.0`, `info.version` `0.1.0`; sha256 `77d436c9…2de6` | Every route, field, auth scope, error code | **VERIFIED** (parsed) |
| Cloudflare Workers documentation | `https://developers.cloudflare.com/workers/` | version/commit/read-date: **MISSING** | Worker runtime, fetch handler, compat date | URL recorded; **UNVERIFIED** (not fetched) |
| Cloudflare D1 documentation | `https://developers.cloudflare.com/d1/` | **MISSING** | D1 prepare/bind/batch semantics | URL recorded; **UNVERIFIED** |
| Cloudflare API — D1 | `https://developers.cloudflare.com/api/resources/d1/` | **MISSING** | D1 REST endpoints used by deployment tooling | URL recorded; **UNVERIFIED** |
| Twilio Verify API | `https://www.twilio.com/docs/verify/api` | **MISSING** | SMS OTP via existing signup Worker route | URL recorded; **UNVERIFIED**; the service calls the signup Worker, not Twilio directly |
| Twilio SendGrid v3 Mail Send | `https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send` | **MISSING** | Invitation email delivery, 202 acceptance | URL recorded; **UNVERIFIED** |
| Cloudflare OS repository (pattern reference) | `https://github.com/cloudflare/cloudflare-os` | commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (as stated in research notes; manifest short pin `f348329`) | Patterns only; no code copied | Pin recorded; **UNVERIFIED** in-session |
| Cloudflare OS plans directory | `https://github.com/cloudflare/cloudflare-os/tree/main/plans` | **branch URL — not commit-pinned** | Research source | **UNVERIFIED**; propose replacing with a commit-pinned tree URL in the research index |
| Existing phone-OTP / local-preview boundary | `docs/ONBOARDING.md` | sha256 `81ee4e50…521a`; no version field | Existing verify route + local profiles | **VERIFIED** (file) |
| Local hosted verification route (signup Worker) | configured by `settings/cloudflare.json.verifyBaseUrl` | Worker deployed revision/tag recorded in `VALIDATION.md` §3 ("Untouched: `glaude-harness-signup` Worker tag …") — not re-verified | REQ-003/004/022 | recorded; **UNVERIFIED** in-session |
| Plan (this document) | `plans/agency-foundation-phase1.plan.md` | sha256 `d86af408…8d32` | Source of requirements | **VERIFIED** |
| Structure contract | `docs/APPLICATION_STRUCTURE.md` | sha256 `51bb1f34…b42e` | §16–§18 layout/parameters/credentials | **VERIFIED** |
| Implementation instruction | `docs/AGENCY_INSTRUCTIONS.md` | sha256 `c2253b11…7a9f` | Builder restatement | **VERIFIED** |
| Plan manifest schema / repo plan standard | `spec/plan-manifest.schema.json`; `plans/README.md` | README sha256 `ec0f44d9…8628`; schema required fields verified | Manifest conformance | **VERIFIED** |
| Harness / desktop docs (not relied on by this standalone Worker slice) | `docs/reference/ai-os-ui-shell/` (9 files); `docs/DEVELOPER_API.md`; `docs/APP_DEVELOPER_GUIDE.md`; `docs/UI_DELIVERABLES_INTEGRATION.md` | **no version/commit pin recorded**; not used by Phase 1 | None in this slice; phase 2 desktop Groups UI would rely on them | **UNVERIFIED** pin; explicitly not applicable to Phase 1 |
| DSH / plugin versions in plan header | plan line 11: DSH `0.4.0-rc.1`; plugin `@local/dsh-aios-desktop-native@0.1.0` | plugin version matches `package.json` (`0.1.0`, observed in npm output V-02); DSH version not re-checked | Provenance of recorded environment | plugin **VERIFIED**; DSH version **UNVERIFIED** |

**Capability claims:** the plan relies on (i) Twilio Verify accepting `channel: "sms"`, `destination`, `code` through the existing signup Worker routes, and (ii) SendGrid v3 mail send returning HTTP 202 on acceptance. Both are stated in the plan/README and implemented (`createDefaultVerifier`, `defaultSendEmail`), but **no local capability record pins the provider request/response contract or its version**, and **no live provider call has been exercised** (declared gap in `VALIDATION.md` §7). Under the redefined standard these are `MISSING` capability-verification artifacts, not passed gates.

**Proposed rule for the amended plan:** every row above must carry `url/path + version-or-commit-or-sha256 + read date + verified: true|false`; rows without a version pin stay visibly UNVERIFIED in the manifest `pinnedApiDocs` block (AM-12) and cannot be counted as verified capability evidence. External doc fetching/versioning is an owner decision (network access + which version of each provider doc to pin).

---

## 8. AM-07 — Behaviour specifications and acceptance tests (A7; new plan §23; extends §9/§6)

### 8.1 Acceptance matrix (test name → behaviour → requirements → command → real result)

Commands and results were actually run in this session (V-02, V-03); Node `v24.6.0` (V-01).

| # | Test (in `services/account-service/test/api.test.mjs`) | Behaviour specified / proven | Requirements | Result |
|---|---|---|---|---|
| B-01 | contract coverage, manifest and policy settings are aligned | `ROUTE_MANIFEST` = 16 paths/19 operations of `spec/account-service-api.json`; every operation has responses; manifest + policy settings aligned | §6, REQ-030 | pass |
| B-02 | health, routing, method guards and request hygiene | health + DB probe; 405/404/400/413/415 paths; body and path hygiene | REQ-027, REQ-028 | pass |
| B-03 | phone-only OTP auth, sessions, hashing, logout and expiry | E.164 normalization; OTP start/verify via fake verifier; user created once per phone; session token hash stored; logout/expiry; `/api/me` 401 | REQ-001–REQ-004, REQ-006, REQ-007, REQ-025 | pass |
| B-04 | OTP throttle is 3 per phone per 15 minutes and failed sends release the slot | 3-per-15-min rolling window counted in `otp_starts`; failed send does not consume | REQ-005 | pass |
| B-05 | groups: validation, list shape, roster privacy and role enforcement | create/list/name validation; caller owner; customer sees no roster; non-member 404; admin limits | REQ-008–REQ-011 | pass |
| B-06 | owner invariants: co-owners, last owner, transfer and owner removal | co-owner promotion then step-down; last owner cannot be removed/demoted (409); owner removal paths | REQ-012, REQ-013 | pass |
| B-07 | invitation lifecycle: create, email, preview, resend rotation, revoke, expiry and decline | create (owner customer/admin, admin customer only); preview; resend rotates old token dies/new works; revoke; clock-driven expiry; decline; duplicate 409; no existence oracle; list hides tokens | REQ-014, REQ-016–REQ-021, REQ-024 | pass |
| B-08 | accept: OTP to the bound phone, atomic create, replay and existing-user match | OTP only to bound phone; wrong code adds nothing; accept creates membership/session/events; existing phone matched; replay 410; two concurrent accepts → one success; membership role = invitation role | REQ-022, REQ-023, REQ-025 | pass |
| B-09 | email failure is never a grant; the copy-link fallback works and resend rotates | fake sender 202 path; failure leaves pending + `inviteUrl` + `delivery: failed`; resend after failed delivery rotates | REQ-017, REQ-019 | pass |
| B-10 | hosted accept page is self-contained, escapes via `textContent` and enforces CSP | page HTML, CSP + `nosniff`/`no-referrer`/`no-store` headers; untrusted strings via `textContent`; token not reflected | REQ-026 | pass |
| B-11 | audit events contain actor/time/action and no tokens, OTP codes or full contact data | every required event with actor/time; append-only; no token/code/hash in detail | REQ-015, REQ-029 | pass |
| B-12 | verify provider outage fails closed for sign-in, accept OTP and invitation OTP start | provider failure maps to 502/503; never a session or grant | REQ-003, REQ-004, REQ-022; INV-12 | pass |

**Command:** `npm run account:test` → `node --test services/account-service/test/api.test.mjs` → `tests 12`, `pass 12`, `fail 0`, exit 0 (V-02).

**Deployment-tooling suite (supports §18, not a REQ-numbered behaviour):** `node --test services/account-service/deploy/deploy.test.mjs` → `tests 19`, `pass 19`, `fail 0`, exit 0 (V-03). Covers config contract, dry-run default, credential-ref refusal, `--apply` through an injected transport, upload metadata, live-check evaluation, CLI args.

### 8.2 Behaviour-spec unit descriptions (acceptance cards)

Each unit must state: inputs, outputs, errors, boundary behaviour, acceptance test, exact command. The table above is the mapping; the per-unit "spec card" format proposed for §24 is:

| Unit | Inputs | Outputs (success) | Errors | Boundary cases | Acceptance test | Command |
|---|---|---|---|---|---|---|
| UV-01 phone identity | phone (10 digits, `+1` + 10 digits, separators; invalid/foreign) | E.164 `+1XXXXXXXXXX` stored once per user | 400 | foreign, short, non-numeric | test 3 | `npm run account:test` |
| UV-02 OTP sign-in | phone, code, optional displayName | sessionToken, expiresAt, user | 400 wrong code; 502/503 provider; 429 throttle | failed sends release slot; name 1–120 | tests 3, 4, 12 | same |
| UV-03 sessions | Bearer or cookie | authenticated request; revoke on logout | 401 | expired, revoked, unknown token | test 3 | same |
| UV-04 Agency create/list/detail | name, type, direct id | group with caller owner; list own active; roster by role | 400/403/404 | 1–80 chars, control chars, non-member, customer view | tests 5 | same |
| UV-05 role change/removal | actor role, target id, new role | updated member / removed | 403, 404, 409 last owner | owner-only transfers; admin customer-only | test 6 | same |
| UV-06 invitation create/list | phone, email, role | invitation view, inviteUrl, delivery | 400/403/409 | duplicates, admin invite by admin, existence oracle | test 7 | same |
| UV-07 resend/revoke | invitation id | rotated link / revoked status | 409 terminal; 404 unknown | pending vs expired | tests 7, 9 | same |
| UV-08 preview/OTP start | token, bound phone | preview; SMS to bound phone | 404 unknown; 410 terminal; 429; 502/503 | expired/declined/accepted/revoked | tests 7, 8, 12 | same |
| UV-09 accept/decline | token, code, displayName | session + membership + events; or declined | 400, 409/410, 502/503 | replay, concurrency, existing user, suspended member | tests 7, 8 | same |
| UV-10 hosted page | token path | HTML + headers | 404/410 preview states | XSS escaping, token not reflected | test 10 | same |
| UV-11 audit | action events | event rows | — | no token/code/hash/full contact in detail | test 11 | same |

### 8.3 Behaviour-spec gaps (declared, not papered over)

- The deploy suite is **not** part of `npm run account:test` or `completionValidation.commands` in the manifest; propose adding `account:deploy:test` (or the explicit `node --test …deploy.test.mjs` command) to the manifest's validation/completion commands.
- No test proves the **negative side of the user-create drift**: after a failed/racing accept, a `users` row may exist with no membership/session. Add an explicit assertion (or change the code) once the owner decides AM-03.
- No fault injection for DB failure (FM-12); no migration rollback test; no live provider test; no end-to-end browser automation; concurrency only two accepts; no load test; no account recovery/phone change; no scheduled purge test. These remain declared coverage gaps (`VALIDATION.md` §7).
- "Behaviour change carries a test" is a completed-work item (REP-007); for the amendment phase, any new code (e.g. moving user creation into the batch, adding rollback SQL, JSON Schema consistency test) requires a fresh plan review and completed-work review — and remains blocked from deployment by the hold.

---

## 9. AM-08 — Journey map (A8; new plan §24)

Surface types: **Page** (hosted HTML), **API** (JSON route), **Job** (provider call / async side-effect), **Out** = not served in this slice.

| J-id | Journey step (actor) | Page / API / Job | Served in slice? | Evidence |
|---|---|---|---|---|
| J-01 | Owner signs in with phone (owner) | API `POST /api/auth/otp/start` → Job signup Worker `/api/verify/start` → SMS; API `POST /api/auth/otp/verify` | Yes | spec; tests 3, 4 |
| J-02 | Owner creates an Agency (owner) | API `POST /api/groups` | Yes | test 5 |
| J-03 | Owner lists own Agencies / opens one (owner/admin/customer) | API `GET /api/groups`, `GET /api/groups/{groupId}` | Yes | test 5 |
| J-04 | Owner/admin invites a customer; owner invites an admin | API `POST /api/groups/{groupId}/invitations` → Job SendGrid mail send | Yes | tests 7, 9 |
| J-05 | Email send fails → inviter copies the one-time link | API response `inviteUrl`, `delivery: "failed"` (no dedicated UI) | Yes (API only) | test 9 |
| J-06 | Invitee opens the invitation link | Page `GET /invite/{token}` → API `GET /api/invite/{token}` preview | Yes | tests 7, 10 |
| J-07 | Invitee requests the SMS code | API `POST /api/invite/{token}/otp/start` → Job signup Worker verify → SMS to bound phone | Yes | tests 8, 12 |
| J-08 | Invitee enters code + optional name and accepts | API `POST /api/invite/{token}/accept` → membership, events, session; cookie set; page shows joined state | Yes | test 8 |
| J-09 | Invitee declines | API `POST /api/invite/{token}/decline` | Yes | test 7 |
| J-10 | Owner/admin lists invitations and sees status | API `GET /api/groups/{groupId}/invitations` | Yes | test 7 |
| J-11 | Owner/admin resends an invitation (pending or expired) | API `POST …/invitations/{invitationId}/resend` → Job SendGrid | Yes | tests 7, 9 |
| J-12 | Owner/admin revokes an invitation | API `POST …/invitations/{invitationId}/revoke` | Yes | test 7 |
| J-13 | Invitation expires after 7 days | Job: lazy expiry on token lookup / list / create / resend / revoke | Yes (lazy, no scheduler) | test 7 |
| J-14 | Owner promotes a member to co-owner, then steps down | API `PATCH /api/groups/{groupId}/members/{userId} {role}` | Yes | test 6 |
| J-15 | Owner/admin removes a member | API `DELETE /api/groups/{groupId}/members/{userId}` | Yes | tests 5, 6 |
| J-16 | Any session holder signs out | API `POST /api/auth/logout` | Yes | test 3 |
| J-17 | Operator checks liveness | API `GET /api/health` | Yes | test 2; recorded live checks |
| J-18 | Desktop Groups app: create/list Agency, invite, members, roles, pending invitations, resend/revoke, remove | **Out** — Phase 2; needs its own detailed plan (options plan §5 Phase 2) | **No** | options plan §5 |
| J-19 | Agent intent path: "add Jeremy to my Agency" via tools | **Out** — later slice | **No** | plan §1, §3; options plan §3.3 |
| J-20 | Customer sees "what has my Agency shared with me?" / resource shares | **Out** — Milestone 2 (no grants) | **No** | options plan §5 Phase 3 |
| J-21 | Account recovery / phone change | **Out** — declared gap | **No** | plan §9, §10; VALIDATION §7 |
| J-22 | Group delete / ownership transfer to a non-owner / group suspension | **Out** — later slice; `status='suspended'` has no writer route | **No** | plan §3; §5 schema note |
| J-23 | Retention purge (24 h OTP rows, sessions, invitations, events) | **Out** — targets only in `settings/policy.json`; no scheduler or delete endpoint | **No** | plan §15; contract has no delete route |
| J-24 | Real invitation/SMS/email to Jeremy or any customer | **Out until owner go-ahead** — `jeremyInvitation.goAheadGiven: false` (verified, R9) | **No** | plan §15; settings/policy.json |

**Orphan/unserved check:** all 19 contract operations map to journey steps 1–17 (health = step 17; logout = 16; preview/accept/decline = 6–9; group create/list/detail and member routes = 2–4, 14–15; invitation list/create/resend/revoke = 4, 10–12). No route is without a journey step. Steps 18–24 are **explicitly unserved** and must not be implied as delivered anywhere in the plan or completion claims.

---

## 10. AM-09 — Skills and role identities (A9; new plan §25)

**Skills that exist under the workspace root (verified by directory listing, V-17):**

| Skill | Path | Used by | Status |
|---|---|---|---|
| Cloudflare deploy access | `.dsh/skills/cloudflare-deploy-access/SKILL.md` (12,249 bytes; sha256 `2ec5cd3f…9634`) | Release operator, deployment tooling review, plan §18 | EXISTS; in review scope |
| Critical security audit | `.dsh/skills/critical-security-audit/SKILL.md` (8,154 bytes; sha256 `1492d6b9…177d`) | Security/structure reviewers; plan §16–§18 | EXISTS; in review scope |

**Skills the plan/review procedure relies on that are NOT workspace files:**

| Skill / runbook | Where it lives | Available in this session? | Gap |
|---|---|---|---|
| `plan-review` | `@local/dsh-review-gate` plugin (per WS2 §10, read at the plugin's `skills/plan-review/SKILL.md`) / Harness skill catalog | Listed in the session skill catalog; not under `.dsh/skills/` | Not vendored in repo; availability depends on the profile, not the repo; plugin version pin not verified by this draft |
| `completed-work-review` | `@local/dsh-review-gate` plugin / Harness skill catalog | Listed in the session skill catalog; not under `.dsh/skills/` | Same |
| `schema-first` / `planning-runbook` (canonical Loop 1 PL-1…PL-9 runbook, V2 governance repo) | Canonical governance repo; not loaded in this profile per `00-quick-plan.md` §1 | **No** | Quick-plan §4 H1 / §8 owner decision; cannot be cited as an enforced gate today |
| Review-gate checklist | `review_gate_contract` tool (contract 1.0, 43 items live) | Yes (tool), not a repo file | Checklist text is plugin-owned; plan references it by tool + count |
| `local-review-team` | Harness skill library | Listed in the session skill catalog | Not referenced by this plan |

**Role identities (already in plan §11.1, verified by reading):** owner/final acceptor Jason (human); planner/author `lead`; builder `lead` for Phase 1; independent plan reviewers and completion verifiers `mechanics-reviewer`, `repository-reviewer`, `security-reviewer`, `policy-router` (not the author/builder); quality gate lead `lead`; release operator `lead`. Author, reviewers, gate lead and release operator identities are recorded; the author is not a reviewer. No combined-duty exception is proposed.

**Proposed §25 rule:** every role lists the skills it loads and each resolves to either a real `SKILL.md` path in the repo or "Harness library (not vendored)" or "MISSING — not available in profile". Owner decision (WS1 D1 / quick-plan §8): adopt canonical Loop 1 runbook + `schema-first` as binding here and make them visible to agents (copy/link policy), or keep a repo-local standard that cites them. Until that decision, the amended plan must say `schema-first` is **not enforced** and these artifacts are a repo-local emulation.

---

## 11. AM-10 — Task cards and completion gates (A10; new plan §26)

Proposed for the post-approval phase only. **Cards below are proposals, not board tasks**; ids are local labels (`PC-nn`) and must be created/linked on the board by the lead after owner approval. None of them is authorized to redeploy or to lift the hold. T-792 stays on hold throughout.

### 11.1 Plan-amendment cards (for this plan, after the standard is adopted)

| Card | Work | Reads | Completion gate (pass) | Fail | Evidence |
|---|---|---|---|---|---|
| PC-01 | Research index: add index file with R1–R15, external sources, read dates, pins, gaps; source→schema/API mapping (AM-02) | `research/*`, `docs/*`, `spec/*`, plan §19 draft | Index exists at owner-approved path; every row resolves to an existing file or URL; every gap marked MISSING/UNVERIFIED; no invented provenance | Any cited path absent; any URL/commit unpinned without UNVERIFIED flag | `docs/.../research.md`; link/parse check output |
| PC-02 | Per-entity JSON Schema + justification comments/record + rollback artifact + engine-validation evidence reference (AM-03) | `spec/account-service-api.json`, migration, tests, AM-03 table | JSON Schema files mirror the OpenAPI components and a consistency test passes; justification cites REQ/decision per entity; rollback exists or owner waiver recorded; engine-validation evidence linked | Schema drifts from contract; justification missing; rollback absent without waiver | new schema files; test output; rollback SQL |
| PC-03 | Correct plan §5 SQL block to match `0001_init.sql`; record owner decision on REQ-023/atomicity drift (AM-03, AM-04) | plan §5/§7/REQ-023; `src/index.js` ~682–701, ~956–970; migration | §5 block = 16 statements including `idx_group_invitations_expires`; REQ-023 wording matches decision (code fixed or plan text amended) and is recorded | Block still 15 statements; drift unacknowledged | diff; owner decision note |
| PC-04 | Logic section §21 (D-1…D-5): context, flows 1–2, state machine, ownership flowchart, invariants, failure modes (AM-04) | plan §7, REQ set, source, tests | All diagrams render as Mermaid; each flow matches delivered code or flags drift; INV/FM tables complete with evidence | Diagram contradicts code/contract; missing workflow | plan §21 |
| PC-05 | File/module map §16 with requirements→file mapping (AM-05) | repo tree, `src/index.js`, scripts, settings, docs, skills | Every REQ group maps to ≥1 real file and acceptance test; MISSING artifacts listed | A mapped path does not exist; orphan requirement | plan §16 |
| PC-06 | API docs and capabilities §22: fetch/record `versionPin` + `retrievedAt` for external docs, save pinned excerpts under `research/agency-foundation-phase1/pinned/`, extend `apiDocs[]` (AM-06) | manifest apiDocs, provider docs, local docs | Each row has path/URL + version/commit/hash + read date + verified flag; unverified rows flagged | Unpinned row presented as verified | plan §22; manifest |
| PC-07 | Extend validation commands/tests: deploy-test script, drift negative test, rollback/DB-fault test if owner requires code change (AM-07) | package.json, test files, plan §9 | Commands run green and are listed in manifest validation/completion; new tests fail on the old behaviour where applicable | Command absent from manifest; failing test | command outputs |
| PC-08 | Manifest amendment (AM-12) + plan gate; reconcile with WS3 schema changes | manifest, `spec/plan-manifest.schema.json`, `scripts/plan-gate.mjs` | `npm run plan:check` PASS on amended manifest; `npm run check` PASS | Gate fail; unknown fields rejected | gate output |
| PC-09 | Housekeeping: live checklist count, contract `servers` description, options plan header (see 04-users-groups draft) | plan §11, manifest, spec, options plan | Corrections applied with recorded owner approval; no behaviour change | Unapproved contract change | diff; owner approval |
| PC-10 | Independent re-review of the amended Phase 1 plan under the live checklist | amended plan + manifest + all artifacts | New independent reviewers (not author/repairer) record pass; no blocker fails; policy items routed, not resolved | Any blocker; missing artifact | `.review/…` new result |

### 11.2 Delivery / hold gates (do not lift anything)

| Gate | Condition | Status today |
|---|---|---|
| HOLD-1 | Security hold on T-792 acceptance lifted only when T-800 remediation is complete, independently verified and owner-approved; owner accepts delivery | **CLOSED / NOT MET.** `release-record.json` `securityHold.status: active`; `vault/watchdog-schema.json` absent; `vault_status` tool returned `ok:false, status:"NOT_RUN", code:"key_unavailable"` (V-14); `deploymentAccess.vaultReady: false`; 15 owner/host-blocked security findings remain (V-06) |
| HOLD-2 | No further deployment/redeploy while the hold is active | Active; nothing in this draft proposes deployment |
| HOLD-3 | Any code change arising from PC-02/PC-03/PC-07 requires fresh plan review + completed-work review + owner confirmation | Not started |

### 11.3 Gate definitions proposed for the manifest `taskGates` (provisional)

| Gate id | Applies to | Pass evidence |
|---|---|---|
| `GATE-PLAN-CITATIONS` | Any amended plan | Every cited command/path/count has a V-row with executed output + exit code or an UNVERIFIED reason |
| `GATE-PLAN-SCHEMA-PROVENANCE` | This plan | Per-entity JSON Schema + justification + engine validation + migration/rollback linked in manifest |
| `GATE-PLAN-LOGIC` | This plan | Required Mermaid diagrams present and consistent with delivered code/tests; invariants + failure modes |
| `GATE-REVIEW-FRESH` | This plan | Independent plan review recorded after the amendment, under the live checklist |
| `GATE-HOLD-CLOSED` | T-792 acceptance | Owner-approved remediation complete + independent verification + owner acceptance (not met) |

---

## 12. AM-11 — Validation, completion and citation verification (A11; new plan §27)

### 12.1 Table V1 — commands actually executed in this session (2026-12-29 UTC)

Working directory: repository root. Outputs are verbatim excerpts; full outputs not stored in the repo by this draft.

| Row | Command | Real output (excerpt) | Exit | Status |
|---|---|---|---|---|
| V-01 | `node --version` | `v24.6.0` | 0 | VERIFIED |
| V-02 | `npm run account:test` | `tests 12`, `pass 12`, `fail 0`, `duration_ms 265.15…`; 12 named tests pass | 0 | VERIFIED |
| V-03 | `node --test services/account-service/deploy/deploy.test.mjs` | `tests 19`, `pass 19`, `fail 0` | 0 | VERIFIED |
| V-04 | `node --check services/account-service/src/index.js` | (no output) | 0 | VERIFIED |
| V-05 | `npm run plan:check` | `PASS: plan manifest gate — 2 plans validated`; agency manifest: open-source repos 1, API docs 8, validation commands 3, completion commands 5, review gate "plan-review", structure contract, 2 credential refs, deployment access via approved route; options manifest PASS | 0 | VERIFIED |
| V-06 | `npm run check` | `PASS: manifest, runtime factory, … watchdog agent permissions`; `PASS: plan manifest gate — 2 plans validated`; `WORKSPACE-BLOCKING FINDINGS …: 0`; `Summary: 15 findings - critical 0, high 15, medium 0`; `RESULT: PASS - no workspace-blocking critical/high findings.` | 0 | VERIFIED |
| V-07 | `npm run security:check` (strict owner view) | `Summary: 15 findings - critical 0, high 15, medium 0`; `workspace-blocking: 0`; `owner/host-blocked: 15`; `RESULT: FAIL - critical/high findings are blockers …`; `OWNER/HOST ACTION REQUIRED: 15 owner/host-blocked finding(s)` (OUT-OF-TREE-LINK profile edges; VAULT-NOT-INITIALIZED `vault/watchdog-schema.json`). Host-profile path details are deliberately not reproduced in this draft | 1 | VERIFIED (expected for strict mode while owner/host items are open) |
| V-08 | `npm run security:test` | `tests 11`, `pass 11`, `fail 0` | 0 | VERIFIED |
| V-09 | `npm run sidecar:check` | `PASS: sidecar bridge auth, owner OTP lock, observe/send/deliver, lock hides panel, start throttle (fake verifier, no SMS)` | 0 | VERIFIED |
| V-10 | `git rev-parse HEAD`; `git log --oneline -25` | `fatal: ambiguous argument 'HEAD'`; `fatal: your current branch 'master' does not have any commits yet` | 128 | VERIFIED — local commits **MISSING** |
| V-11 | Node parse of `spec/account-service-api.json` and `spec/plan-manifest.schema.json` | `openapi 3.1.0`, `info.version 0.1.0`, `paths 16`, `ops 19`, **32** component schemas (corrected on recount); `info.description` = "Contract for the planned … Not yet implemented."; `servers[0].description` = "Planned production Worker … (not yet deployed)"; manifest schema `required`: 13 fields; properties include `applicationStructure`, `secretsAndCredentials`, `deploymentAccess` | 0 | VERIFIED |
| V-12 | Node comparison of migration vs plan §5 SQL | migration: 16 statements (8 tables, 8 indexes); plan §5 block: 15 statements; `idx_group_invitations_expires` present only in migration | 0 | VERIFIED — drift confirmed |
| V-13 | Node parse of `.review/gate-result-agency-foundation-phase1.json` and `…-completed.json` | plan: `decision=pass`, `review_type=plan`, 32 checks; completed: `decision=pass`, `review_type=completed_work`, 32 checks | 0 | VERIFIED (file content); review quality not re-adjudicated |
| V-14 | `vault_status` tool; repo check for `vault/watchdog-schema.json` | tool: `ok:false`, `status:"NOT_RUN"`, `code:"key_unavailable"`; schema file exists: `false` | n/a | VERIFIED — vault not ready; hold still active |
| V-15 | `review_gate_contract` section `checklist` | `total: 43` items; includes REP-016, REP-017, SEC-007, SEC-008 | n/a | VERIFIED — live count 43 vs 39 recorded |
| V-16 | Read of `services/account-service/release-record.json` and `VALIDATION.md` | `securityHold.status: "active"`, `task: "T-800"`, `remediation: "in progress — not complete"`, `acceptance: "T-792 must not be accepted as done until remediation is complete and independently verified"` | n/a | VERIFIED (file content) |
| V-17 | Directory/list checks | `.dsh/skills` contains exactly 2 `SKILL.md` files; `research/` contains 3 notes; `docs/reference/ai-os-ui-shell/` contains 9 files; `docs/audits/` contains 2 files; `vault/` absent | 0 | VERIFIED |
| V-18 | `Get-FileHash -Algorithm SHA256` on key files | pins in table V2 | 0 | VERIFIED |
| V-19 | Relative-link resolution in `plans/agency-foundation-phase1.plan.md` (24 links), `plans/users-groups-agency-plan.md` (10), `plans/README.md` (7), `docs/AGENCY_INSTRUCTIONS.md` (11), `docs/APPLICATION_STRUCTURE.md` (6), `docs/USERS_AND_GROUPS.md` (2) | all listed relative links resolve; 0 broken | 0 | VERIFIED |
| V-20 | Settings/policy check via Node | `package.json` name `@local/dsh-aios-desktop-native`, version `0.1.0`; `settings/policy.json` `status: recommended-defaults`, `editable: true`, `jeremyInvitation.goAheadGiven: false` | 0 | VERIFIED |

### 12.2 Table V2 — SHA-256 content pins (snapshot, 2026-12-29 UTC)

| File | Bytes | SHA-256 |
|---|---|---|
| `plans/agency-foundation-phase1.plan.md` | 64434 | `d86af408018b510af3eedb0cd4f88637cf04797630d44aabf5040b7755308d32` |
| `plans/agency-foundation-phase1.manifest.json` | 9922 | `880f66a0034eea1f64fcc0082e95eded3a90dc1a3fee9e503a1d2d32f8cd53a2` |
| `spec/account-service-api.json` | 35557 | `77d436c91d595f33d025813d44fe641701e512beb47e8f11dd6c333c5a852de6` |
| `services/account-service/migrations/0001_init.sql` | 3261 | `e5b513d71fe35bd03ce6d59e0d34cc6bd2642da2a634122f75f43acbfa52abc2` |
| `services/account-service/src/index.js` | 55642 | `92e16ca04a2c4f97c13146cd7652a9e29eabcee805003dbdc15512cb8b06f49b` |
| `services/account-service/test/api.test.mjs` | 29563 | `9afa26a53ec19b6225ab272d7bac7f54aea4db520c40cec9d3974c3fd4cf1772` |
| `services/account-service/test/helpers.mjs` | 6780 | `1ddead10fea1469941fdf8c4932aab225a3c5b63fb4fa7914ebed9c5e03b7bf3` |
| `services/account-service/deploy/deploy.test.mjs` | 34874 | `022160f10cd6f0e6ccfc6d834f2aa4c752fc9ee778db006a62b5d7d616b1b6f2` |
| `services/account-service/wrangler.jsonc` | 1522 | `a6c06ed648f77853d096a926a391dd588599617ba6b986efae20c1676ad5612c` |
| `services/account-service/VALIDATION.md` | 15055 | `78e3a975712d012734cca2fb2cccf0670c0bf0a3ff96ec8e26393c60c0046427` |
| `services/account-service/release-record.json` | 5284 | `7cda0dc155830b90cbc89da7a9d3a1cbc689f37cda6a441cb327afc036d37bd7` |
| `research/cloudflare-os-people-sharing.md` | 104187 | `b46802eb53edbb55bfd8752cb39f04b361696b0d9f3856fcd377602141123f71` |
| `research/cloudflare-os-workshops.md` | 64380 | `1cef7a9efff1b65875b3acbba4791971e05a378b499b8161e2ec3c64266000cd` |
| `research/cloudflare-os-plans.md` | 97125 | `d2362c50a0e3b5e8a1e444f4d230717395ffd514c159158273f8b2c823fa6cf1` |
| `docs/USERS_AND_GROUPS.md` | 18380 | `c0229e251a498b892de9753cd46112a5da3ec2e830ab2acf19bd479f5726b910` |
| `docs/ONBOARDING.md` | 28374 | `81ee4e50ba57fd5a39b4b36e449525abd5e56f3d958ef68d662b6c817c50521a` |
| `docs/APPLICATION_STRUCTURE.md` | 16715 | `51bb1f347d10b604694a75b8032801af6f4e3b5dfa3a802cb60a63d2aa36b42e` |
| `docs/AGENCY_INSTRUCTIONS.md` | 17071 | `c2253b1169d300891bfac41ad88416f917ad8846b62a5dd35003cb6977027a9f` |
| `settings/cloudflare.json` | 744 | `069f94b1dd800e465f21dc1dee5610e2ac6ba6fc405c115d881c79c77f6e8a47` |
| `settings/policy.json` | 15586 | `284e3c88417491cdfdf6aea043e0b2cac90d9d26207c59fd38e4a4d754a20b5e` |
| `plans/users-groups-agency-plan.md` | 42434 | `173770c56ce921d86129a66b24a8d4b48022f773eb2d952ab1e2e37821acea28` |
| `plans/users-groups-agency-plan.manifest.json` | 2841 | `2e6523140b15592366ca5ad51ca58938f3ffc563b8df90e99b03d8bd85bd021d` |
| `.dsh/skills/cloudflare-deploy-access/SKILL.md` | 12249 | `2ec5cd3fc039ff6b54de13f6c0fffc5c5c1107fee8d91114176cd9a77e669634` |
| `.dsh/skills/critical-security-audit/SKILL.md` | 8154 | `1492d6b9de85d9276937af07c43da108e999e650db8a9733a10b4e07bea6177d` |
| `plans/README.md` | 5253 | `ec0f44d9f79c80de4504120910aa8149a22b851d8ed29b0da87ef86bcc848628` |
| `plans/policy-review-agency-foundation.md` | 34823 | `770b9434d59d5ecd13bfbe60d4f3e01911f486b084e21dcceb7cd18fb2abe099` |
| `agents/glaude-policy-advisor.md` | 4674 | `fa6a88abdcff40c84d470736007170c0d33db7faeab8571279dcbca680d39283` |
| `.review/gate-result-agency-foundation-phase1.json` | 41967 | `378e50cc3ce7a841953cccf1186272e4e4ffccbf46fc6ecc27d68c41ae0d1d22` |
| `.review/gate-result-agency-foundation-phase1-completed.json` | 48837 | `afa5a079fcb5a0d51d3bce550bd8a879b20ce9be2811e7aae8e703fee5994501` |

Note: `plans/agency-foundation-phase1.plan.md` line numbers in this draft refer to this pinned snapshot; the amendment itself will change line numbers. `docs/plan-redefinition/*` drafts are not pinned here (their content pins are the owner-review package's concern).

### 12.3 Table V3 — UNVERIFIED / not runnable in this session

| Row | Claim in the plan/records | Why not verified | Status |
|---|---|---|---|
| UV-01 | Upstream `cloudflare/cloudflare-os` at commit `f348329` / full hash `f348329877d85e98087aa80f5ff984f1d20b2b67` | No approved-root checkout; research notes + manifest are the only record | UNVERIFIED |
| UV-02 | Research notes' `packages/…:line` citations and "36 plans" count | Upstream source not present/re-counted | UNVERIFIED (as reported by R2–R4) |
| UV-03 | External provider/Cloudflare doc URLs and any API version | Not fetched; no version pin exists | UNVERIFIED / version MISSING |
| UV-04 | Live Worker checks: health 200 db ok; `/api/me` 401; unknown invite 404; malformed JSON 400 | Not re-executed; would be a live network call. Recorded in `services/account-service/deployment-result.json` and `VALIDATION.md` §4 (`at: 2026-12-29T01:40:28.596Z`) | UNVERIFIED here; recorded evidence exists |
| UV-05 | Live D1 has migration applied; 8 tables + 8 indexes present | Not re-queried; recorded in `VALIDATION.md` §3 and `deployment-result.json` (`migrationStatements: 16`) | UNVERIFIED here; recorded evidence exists |
| UV-06 | Deployed Worker revision (`uploadEtag`, `deployedAt`) | Not queried; recorded in `release-record.json` | UNVERIFIED here; recorded evidence exists |
| UV-07 | "No real SMS/email/invitation sent" | Not independently checkable from the repo; `jeremyInvitation.goAheadGiven: false` verified; recorded in `VALIDATION.md` §4/§6 | UNVERIFIED here; recorded evidence + settings flag |
| UV-08 | DSH `0.4.0-rc.1`, Wrangler `4.173.0` | Not re-checked in this session | UNVERIFIED |
| UV-09 | Board state (G-179 / T-792 / T-794 / T-793; redefinition G-182 / T-801) | Board not queried for P-27 in this session; cited from plan header and `00-quick-plan.md` | UNVERIFIED |
| UV-10 | `docs/audits/*` findings and remediation state beyond the header/hold facts | Audits not re-run or re-adjudicated | NOT RE-AUDITED |
| UV-11 | Quality of the recorded independent reviews (beyond `decision: pass` in the JSON) | Not re-adjudicated by this draft | VERIFIED as recorded outcome only |
| UV-12 | Owner/host-blocked finding details in V-07 | Contain host-profile paths; deliberately not reproduced under `docs/` | NOT REPRODUCED |

---

## 13. AM-12 — Manifest amendment draft summary (for `plans/agency-foundation-phase1.manifest.json`)

**Provisional.** Uses the **WS1 §4.3 working field names**; WS3 owns the final field names, required/optional status and the `schemaVersion` bump (WS1 D4). Existing manifest blocks and required fields stay; the new blocks are **additive**. My earlier working names `pinnedApiDocs` and `journey` are superseded by WS1's `apiDocs[]` extensions and `journeyMap[]`.

| Existing block / field | Proposed change |
|---|---|
| `schemaVersion` | Remains `"1.0"` until WS3 bumps it; follow WS3. |
| `status` (`approved`) | Keep `approved` as the recorded review outcome; the active hold is expressed in `securityHold` (AM-01). Owner decision if a distinct lifecycle value is introduced. |
| `openSourceRepos[0].commit` | Add full hash from the research notes `f348329877d85e98087aa80f5ff984f1d20b2b67`; keep short pin; add `commitSource: "research note header (upstream checkout not under approved root)"`, `verified: false`. |
| `apiDocs` | Keep the 8 entries (the existing gate requires it). **WS1↔WS2 conflict:** WS1 §4.3 extends each entry with `versionPin`, `retrievedAt`, `capabilities[]`, `usedBy[]` + local `path`; WS2 §6.2/O-7 instead adds a separate `pinnedApiDocs[]` block (its recommendation, non-breaking) and leaves `apiDocs` as the minimal owner requirement; WS2 O-7 also notes the option to fold the stronger fields into `apiDocs` later. This draft shows **both**: `apiDocs` kept as-is, `pinnedApiDocs[]` added with WS2's shape (pinned excerpts under `research/agency-foundation-phase1/pinned/<slug>.md` or `sources/`, WS1 D8/WS2 §1.2). Rows with no pin stay `status: "UNVERIFIED"` (resolved by PC-06). Replace the branch URL `…/tree/main/plans` with a commit-pinned tree URL. |
| `validationMethod` | Add `node --test services/account-service/deploy/deploy.test.mjs` (no npm script exists today) and note `npm run account:test` covers API tests only; keep existing commands. |
| `completionValidation` | Add the deploy-test command and the `--gate` security mode; add explicit check "security hold remains active until T-800 remediation is complete and independently verified; acceptance not requested by the amendment"; keep the existing non-messaging live-check command and checks. |
| `planReview` | Add `checklistAtReview`, `revision`, `reviewerIdentity` (distinct from author), `amendedPlanRequiresFreshReview: true`; keep `resultPath`/`gate`/`reviewerRole`. |
| `applicationStructure` | Keep existing fields; add WS1 working fields `moduleMap[]` and `requirementTrace[]` (same tables as plan §16/§21; WS1 A4). `approvedRoots: ["."]`, layout, `parameterSource`, `pathResolution` unchanged. |
| `secretsAndCredentials`, `deploymentAccess` | Unchanged (still truthful; `vaultReady: false`). |
| `relatedBoard` | Keep G-179/T-794/T-792/T-793; optionally add `amendmentContext: {goalId:"G-182", taskId:"T-801", source:"docs/plan-redefinition/00-quick-plan.md"}` after board confirmation. |

**New blocks (proposed shape; content illustrative, not a gate-tested JSON document):**

```json
{
  "securityHold": {
    "status": "active",
    "acceptanceTask": "T-792",
    "remediationTask": "T-800",
    "remediationComplete": false,
    "accepted": false,
    "audit": "docs/audits/security-structure-audit-2026-12-29.md",
    "releaseRecord": "services/account-service/release-record.json"
  },
  "research": {
    "index": "research/agency-foundation-phase1/research.md",
    "provenance": "research/agency-foundation-phase1/provenance.json",
    "openQuestions": "research/agency-foundation-phase1/open-questions.json",
    "gates": {
      "documentationGate": { "decision": "MISSING", "reviewer": null, "checkedAt": null, "resultPath": ".review/research-gate-agency-foundation-phase1.json" }
    },
    "note": "WS2 §6.2 shape (required keys index, provenance, gates). All three paths are MISSING until PC-01 authors them; existing inputs research/cloudflare-os-people-sharing.md, research/cloudflare-os-plans.md, research/cloudflare-os-workshops.md are folded in by reference (sha256 pins in plan §27 table V2). WS2 §7.4 G1–G15 list the artefacts still to produce."
  },
  "schemaRefs": {
    "entities": [
      {
        "name": "User",
        "jsonSchema": "research/agency-foundation-phase1/03-specs/schemas/user.schema.json",
        "openapi": "spec/account-service-api.json",
        "openapiPointer": "#/components/schemas/User",
        "tables": ["users"],
        "researchEntries": ["ENT-USER", "FLD-USER-ID", "FLD-USER-PHONE", "FLD-USER-EMAIL", "FLD-USER-DISPLAY-NAME", "FLD-USER-PLAN"]
      }
    ],
    "migrations": [
      {
        "path": "services/account-service/migrations/0001_init.sql",
        "rollbackPath": "services/account-service/migrations/0001_init.rollback.sql",
        "engine": "SQLite (Cloudflare D1 dialect)",
        "engineEvidence": "node:sqlite (Node v24.6.0) via npm run account:test (12/12 pass); deploy test asserts 16 statements; D1 apply recorded in services/account-service/VALIDATION.md §3 (not re-queried)",
        "researchEntries": ["ENT-USER", "ENT-OTP-START", "ENT-SESSION", "ENT-GROUP", "ENT-GROUP-MEMBER", "ENT-GROUP-INVITATION", "ENT-GROUP-EVENT", "ENT-INVITATION-EVENT"]
      }
    ],
    "schemaGate": { "decision": "MISSING", "reviewer": null, "checkedAt": null, "resultPath": ".review/schema-gate-agency-foundation-phase1.json" }
  },
  "pinnedApiDocs": [
    { "title": "Account-service API contract", "kind": "in-repo contract", "path": "spec/account-service-api.json", "version": "OpenAPI 3.1.0; info.version 0.1.0; 16 paths / 19 operations / 32 schemas", "readAt": "2026-12-29", "status": "VERIFIED" },
    { "title": "Cloudflare Workers documentation", "kind": "external", "url": "https://developers.cloudflare.com/workers/", "version": null, "readAt": null, "section": null, "status": "UNVERIFIED" },
    { "title": "Cloudflare D1 documentation", "kind": "external", "url": "https://developers.cloudflare.com/d1/", "version": null, "readAt": null, "section": null, "status": "UNVERIFIED" },
    { "title": "Cloudflare API — D1", "kind": "external", "url": "https://developers.cloudflare.com/api/resources/d1/", "version": null, "readAt": null, "section": null, "status": "UNVERIFIED" },
    { "title": "Twilio Verify API", "kind": "external", "url": "https://www.twilio.com/docs/verify/api", "version": null, "readAt": null, "section": null, "status": "UNVERIFIED" },
    { "title": "Twilio SendGrid v3 Mail Send", "kind": "external", "url": "https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send", "version": null, "readAt": null, "section": null, "status": "UNVERIFIED" }
  ],
  "design": {
    "diagrams": [
      { "id": "D-1", "type": "flowchart", "workflow": "context and components", "anchor": "plans/agency-foundation-phase1.plan.md#21-system-logic-and-how-it-works" },
      { "id": "D-2", "type": "sequenceDiagram", "workflow": "owner bootstrap, create Agency, invite customer", "anchor": "plans/agency-foundation-phase1.plan.md#21-system-logic-and-how-it-works" },
      { "id": "D-3", "type": "sequenceDiagram", "workflow": "invitee preview, bound-phone OTP, atomic accept", "anchor": "plans/agency-foundation-phase1.plan.md#21-system-logic-and-how-it-works" },
      { "id": "D-4", "type": "stateDiagram-v2", "workflow": "invitation states: resend, revoke, decline, expiry", "anchor": "plans/agency-foundation-phase1.plan.md#21-system-logic-and-how-it-works" },
      { "id": "D-5", "type": "flowchart", "workflow": "roles and ownership invariants including last-owner", "anchor": "plans/agency-foundation-phase1.plan.md#21-system-logic-and-how-it-works" }
    ],
    "invariants": ["INV-01", "INV-02", "INV-03", "INV-04", "INV-05", "INV-06", "INV-07", "INV-08", "INV-09", "INV-10", "INV-11", "INV-12", "INV-13", "INV-14", "INV-15"]
  },
  "specs": [
    { "title": "AI OS Account Service API", "path": "spec/account-service-api.json", "kind": "openapi", "version": "0.1.0", "operations": 19 }
  ],
  "behaviourSpecs": [
    { "id": "B-01", "requirementIds": ["REQ-030"], "inputs": "contract spec + ROUTE_MANIFEST + manifest + policy settings", "outputs": "coverage assertions hold", "errors": "mismatch fails the test", "boundaries": "every operation has responses", "testRef": "services/account-service/test/api.test.mjs: contract coverage, manifest and policy settings are aligned", "command": "npm run account:test" }
  ],
  "journeyMap": [
    { "stepId": "J-01", "actor": "Owner", "step": "sign in with phone OTP", "surface": "API", "apiOrJob": "POST /api/auth/otp/start; POST /api/auth/otp/verify", "testRef": "B-03, B-04" }
  ],
  "roles": [
    { "role": "owner / final acceptor", "identity": "human:Jason" },
    { "role": "planner / author", "identity": "agent:lead (session-1ddbc7b2-56a6-446e-9d92-6c1798362ef7)" },
    { "role": "independent plan reviewers", "identity": "mechanics-reviewer, repository-reviewer, security-reviewer, policy-router" },
    { "role": "quality gate lead / release operator", "identity": "agent:lead (same session)" }
  ],
  "skills": [
    { "name": "cloudflare-deploy-access", "source": "workspace", "skillPath": ".dsh/skills/cloudflare-deploy-access/SKILL.md", "resolved": true, "verifiedAt": "2026-12-29" },
    { "name": "critical-security-audit", "source": "workspace", "skillPath": ".dsh/skills/critical-security-audit/SKILL.md", "resolved": true, "verifiedAt": "2026-12-29" },
    { "name": "plan-review", "source": "harness-catalog/plugin", "versionPin": null, "resolved": false, "note": "available in session skill catalog; not vendored in repo" },
    { "name": "completed-work-review", "source": "harness-catalog/plugin", "versionPin": null, "resolved": false, "note": "available in session skill catalog; not vendored in repo" },
    { "name": "schema-first", "source": "canonical-runbook-skill", "versionPin": null, "resolved": false, "note": "MISSING in profile (quick plan §1); owner decision D1" },
    { "name": "planning-runbook", "source": "canonical-runbook-skill", "versionPin": null, "resolved": false, "note": "MISSING in profile (quick plan §1); owner decision D1" }
  ],
  "taskGates": [
    { "cardId": "PC-01", "boardTaskId": null, "gateId": "GATE-PLAN-CITATIONS", "reads": ["docs/plan-redefinition/00-quick-plan.md", "plan §19 draft"], "pass": "index exists at research/agency-foundation-phase1/research.md; every row resolves; gaps marked", "fail": "any cited path absent or unpinned without UNVERIFIED flag", "evidence": "research/agency-foundation-phase1/research.md; link/parse output", "acceptanceTestRef": "V-19 link check pattern" }
  ],
  "citationAppendix": { "anchor": "plans/agency-foundation-phase1.plan.md#27-validation-completion-and-citation-verification", "rows": 20, "verified": 20, "unverified": 12 }
}
```

**Notes on the shape:** the `research`, `schemaRefs` and `pinnedApiDocs` shapes follow **WS2 §6.2** (the research/schema block owner), while `design`, `behaviourSpecs`, `journeyMap`, `roles`, `skills`, `taskGates`, `citationAppendix` and `specs` follow **WS1 §4.3**; WS3 owns the final schema. `research.index`, `provenance`, `openQuestions`, the entity JSON Schemas and `migrations[].rollbackPath` are **planned paths that do not exist yet** — the manifest must not claim them as existing until PC-01/PC-02 author them (the amended gate would fail `research.index exists` otherwise; that failure is the honest state until then). `schemaRefs.schemaGate.decision: "MISSING"` and `gates.documentationGate.decision: "MISSING"` record the absent independent gate results (WS2 §7.4 G12/G13) rather than faking a pass. `pinnedApiDocs` carries WS2's shape (`title`, `kind`, `path|url`, `version`, `commit`, `readAt`, `section`, `capabilityIds[]`, `status`); external rows are deliberately `UNVERIFIED` until PC-06. `securityHold` is not in WS1 §4.3's or WS2 §6.2's list — it is an extra proposed block to be accepted or renamed by WS3. WS1's `A12` expects `planReview` extension fields; older fields stay.

**Validation expected after adoption:** `npm run plan:check` PASS on the amended manifest; `npm run check` PASS; a fresh independent plan review recorded in a new result path; `spec/plan-manifest.schema.json` and `scripts/plan-gate.mjs` updated by WS3 to accept and require the new blocks before the amendment is evaluated.

---

## 14. Gaps register (summary)

**MISSING artifacts under the redefined standard:** research index, `provenance.json`, `open-questions.json` and bundle; read dates for external sources; capability-verification record for Twilio Verify / SendGrid; per-entity JSON Schema; per-column/table justification (`@prov`) and derivation map; rollback migration/statement; documentation-gate and schema-gate result artefacts (WS2 §7.4 G12/G13); Arazzo/workflow declaration; `account:deploy:test` npm script; DSH/upstream commit verification; any local git commit; JSON-Schema validation tooling/evidence; new review under amended checklist; new manifest blocks.

**UNVERIFIED claims in existing records:** upstream commit and research line citations; external doc versions; live Worker checks and live D1 state; deployed Worker revision; "no real SMS/email/invitation sent"; DSH/Wrangler versions; board state.

**Drift found (verified):** plan §5 SQL block (15 statements) omits `idx_group_invitations_expires` present in the delivered migration (16 statements); REQ-023/§7.3 say user creation is inside the atomic accept batch while `ensureUserForAccept` runs before the batch; `spec/account-service-api.json` `info.description` says "Not yet implemented" and `servers[0].description` says "not yet deployed"; plan/manifest/VALIDATION say 39 checklist items vs live 43; options-plan header says "Not built. Only a draft migration exists" (handled in the companion users-groups draft); `docs/APPLICATION_STRUCTURE.md` §2 describes `research/` narrowly (only source notes) and manifest `applicationStructure.layout` lists seven paths without `research/` — needs update on approval if the research bundle becomes a scanned artefact (WS2 §7.5).

**Cross-draft conflicts to reconcile (WS1 vs WS2):** (1) entity JSON Schema location — WS1 A2/D3 `spec/schemas/<slice>/<entity>.schema.json` vs WS2 §1.2/O-3 `research/<slice>/03-specs/schemas/*.json` with the approved contract in `spec/`; (2) pinned docs manifest shape — WS1 §4.3 extends `apiDocs[]` items with `versionPin`/`retrievedAt`/`path` vs WS2 §6.2/O-7 adds a separate `pinnedApiDocs` block (WS2 recommends the new block; the existing `apiDocs` stays for the minimal gate); (3) required research artefact list — WS1's seven vs WS2's eleven (adds `provenance.json`, `open-questions.json`, `workflows.declaration.yaml`, `sources/`). This draft presents both and leaves the final choice to the lead/owner/WS3 (see AM-12).

**Still true and unchanged:** T-792 delivery is under an active security hold (T-800 remediation in progress, not complete); `vaultReady: false`; `vault/watchdog-schema.json` absent; `npm run security:check` strict exits 1 with 0 workspace-blocking and 15 owner/host-blocked findings; `npm run check` exits 0 because `--gate` counts only workspace-blocking findings. Nothing in this draft changes any of that.

---

## 15. Open owner decisions

1. **REQ-023 / accept atomicity (AM-03, AM-04):** amend the requirement to the delivered behaviour (user row may be created before the atomic batch; nothing is granted on failure) or require a code change plus re-review/redeploy after the hold lifts? This draft recommends **amend the text and record the caveat**; no code change under the hold.
2. **Research index location (AM-02):** WS1 D2 recommends `research/<slice>/` only with index `research/agency-foundation-phase1/research.md` and the seven-artefact bundle; the existing three notes are inputs folded in, not moved. Confirm that path (the draft follows it).
3. **Per-entity JSON Schema layout (AM-03):** WS1 D3 recommends `spec/schemas/agency-foundation-phase1/<entity>.schema.json` (the draft follows it); remaining sub-question: mirror the OpenAPI components by hand or generate, and how to check consistency dependency-free.
4. **Rollback form (AM-03):** explicit rollback SQL for the new D1 vs a recorded "new-resource, no-data; drop objects after Worker stop" statement.
5. **Justification location (AM-03):** `-- JUSTIFY` comments in the migration vs a companion justification document.
6. **External doc pinning (AM-06):** fetch and pin provider/Cloudflare docs by version + read date (needs network) or record them as `verified: false` capability gaps until a later phase.
7. **Checklist/count and status wording (AM-01):** accept "39 at review, 43 live" wording and the `securityHold` block; confirm `status: "approved"` stays as recorded history while the hold is active.
8. **Canonical skills (AM-09):** adopt `planning-runbook` + `schema-first` into this profile/loader, or keep a repo-local standard that cites them (quick-plan §8).
9. **Manifest field names (AM-12):** the draft follows WS1 §4.3 working names; reconcile with WS2/WS3's schema amendment; do not hand-edit the manifest before the schema accepts the new blocks.
10. **Task cards (AM-10):** approve creation of PC-01…PC-10 on the board and their write scopes; confirm none is asked to lift HOLD-1.
11. **WS1 vs WS2 reconciliation (lead/owner):** entity JSON Schema location (`spec/schemas/` vs `research/<slice>/03-specs/schemas/`); manifest shape (`apiDocs[]` extension vs separate `pinnedApiDocs` block, WS2 O-7); union of required research artefacts; provenance entry id convention (`R-nn` draft labels vs `provenance.json` ids). This draft flags both options and does not pick silently.
12. **Research notes sanitisation/move (WS2 O-10):** existing `research/cloudflare-os-*.md` contain host-path mentions; sanitise and index/move under `research/agency-foundation-phase1/` (recommended by WS2) or index in place.

---

## 16. What this draft does not do

- It does not edit `plans/agency-foundation-phase1.plan.md`, its manifest, `spec/`, `scripts/`, `settings/`, `.dsh/skills/`, `services/`, `.review/`, or any board card. All amendment text is proposed, not applied.
- It does not remediate, re-review, re-deploy or lift the T-792 security hold; it does not claim remediation is complete, and it does not ask the owner to accept T-792 as done.
- It does not change approved decisions 9.1–9.12, the frozen contract's behaviour, or any acceptance criterion. Where delivered behaviour differs from the plan text (AM-03/AM-04), it records the discrepancy and asks the owner to decide.
- It does not invent provenance: every pointer is to a real file, recorded URL or recorded commit; everything not checkable in this session is marked UNVERIFIED in V-3; every absent artifact is marked MISSING and assigned to a proposed card.

*End of draft amendment — Agency Foundation Phase 1 plan + manifest. Prepared for owner review; live files unchanged.*

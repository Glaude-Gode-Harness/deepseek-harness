# Draft amendment — Users, Groups & Agency options plan (lightweight assessment + amendments)

**Status:** **DRAFT — FOR OWNER REVIEW. NOT APPLIED.** No live file (`plans/users-groups-agency-plan.md`, its manifest, `plans/README.md`, `scripts/plan-gate.mjs`, `spec/plan-manifest.schema.json`, docs or board) has been changed by this draft.
**Date:** 2026-12-29 UTC (2026-12-28 America/Los_Angeles).
**Board context:** P-27 · goal G-182 · task T-801 (plan-standard redefinition) per `docs/plan-redefinition/00-quick-plan.md`; the options plan remains the record of goal G-179 / T-793 (approved options) / T-792 (build) / T-791 (earlier design).
**Draft owner:** `plan-amendment-agent` (WS4), for the lead and the owner.
**Related draft:** `docs/plan-redefinition/04-amendment-agency-foundation-plan.draft.md` (the Phase 1 implementation plan amendment).
**Inputs read:** `docs/plan-redefinition/00-quick-plan.md`; `docs/plan-redefinition/01-plan-definition-and-template.draft.md` (WS1 — read and reconciled after it arrived: §3 profiles, §4 artefact matrix A1–A12, §4.3 working manifest fields, §9 open decisions D1–D13); `docs/plan-redefinition/02-research-and-schema-provenance.draft.md` (WS2 — read and reconciled: §1.2 research artefacts, §6.2 manifest blocks `research`/`schemaRefs`/`pinnedApiDocs`, O-4 options minimum, §7.4 Phase 1 gaps); `plans/users-groups-agency-plan.md` (318 lines, read in full); `plans/users-groups-agency-plan.manifest.json`; `plans/agency-foundation-phase1.plan.md` (for cross-check of what the options plan produced); `docs/USERS_AND_GROUPS.md` (headings); the three `research/cloudflare-os-*.md` notes (headers, section map, evidence indexes); `plans/README.md`; `scripts/plan-gate.mjs` behaviour (via `npm run plan:check`). (`03-enforcement-amendments.draft.md` was not present when this draft was finalised.)

---

## 1. Recommendation in one line

**The options/decision-record plan should follow a lighter subset of the redefined standard, not the full implementation standard.** It is an owner decision record that authorizes no code; requiring per-entity JSON Schema, migrations/rollback, module maps, acceptance-test matrices, Mermaid sequence flows for handlers, or completion gates would over-apply implementation requirements to a document whose job is to record a choice and its reasons. What it **should** add is what makes a decision record trustworthy as provenance for the Phase 1 plan: a **research index with verified pointers**, a **decision-logic diagram**, **pinned references**, corrected **status**, and a small **citation appendix**. Everything implementation-specific it already delegates correctly to slice plans — and that delegation should stay explicit in the text.

This matches the owner-decision question in `docs/plan-redefinition/00-quick-plan.md` §8 ("Do options/decision plans follow the full standard, or a lighter subset?") and is now aligned with **WS1's 01 draft**: §3 "Plan profiles" (options = reduced profile, recommended) and §4.1 artefact matrix (options column: A1 MUST; A2/A4/A6/A7/A8/A9/A10 SHOULD with explicit "not applicable / no schema change" where nothing changes; A5 MUST for any API/tool the decision relies on; A11 MUST for repo claims; A12 owner approval at minimum). The matrix in §3 below is updated to WS1's MUST/SHOULD labels; field names remain provisional until WS3 owns the final schema.

---

## 2. Why a lighter subset (and what is not negotiable)

**Why lighter:**

- The options plan's deliverables are: a recommendation (Option B, staged), the discovery it rests on, a product model, options with trade-offs, invariants/UX rules, a roadmap, and the owner's recorded decisions 9.1–9.12. It contains no handler, migration, page or job, so schema-first contracts, module maps, API contracts and acceptance-test matrices have no subject here.
- `npm run plan:check` and the repo standard already treat it differently: `planType: "options"`, `planReview.gate: "owner-approval"`; it is excluded from the "approved implementation plan needs a passing plan-review result" rule (verified: `npm run plan:check` PASS lists it as a `planType` options manifest with `owner-approval` gate, exit 0).
- The implementation-side artifacts already exist where they belong: `plans/agency-foundation-phase1.plan.md` (detailed plan), `spec/account-service-api.json` (OpenAPI), `services/account-service/migrations/0001_init.sql` (schema), `services/account-service/test/api.test.mjs` (tests). Duplicating them in the options plan would create two sources of truth — the opposite of the standard's intent.

**What is not negotiable for an options record (the minimum):**

1. Every decision traceable to real evidence that exists — a research note, a file, a URL, or an explicit "owner decision, no external source".
2. Provenance pinned honestly: URL + commit/hash/sha256 + read date where knowable; UNVERIFIED where not.
3. The logic of the **decision** readable without guessing — why options were narrowed, what criterion decided it, what was rejected and why (a Mermaid decision diagram is the natural form; no sequence diagrams needed).
4. Status truthful — it must not say "Not built" when the Phase 1 slice has since been built and deployed under a security hold, and it must not imply the hold is lifted.
5. No claims that the options plan authorizes code or is itself the slice plan; each slice still needs its own detailed plan + manifest gate + independent review.

---

## 3. Applicability matrix (full standard vs options subset)

| Artefact (WS1 §4.1 id) | Full implementation plan | Options/decision record (WS1 profile + this draft) | What that means here / why |
|---|---|---|---|
| A1 Research index and provenance | MUST | **MUST** — index + provenance for R1–R6/E1–E2 with decision→source mapping (U-01); per WS2 §1.2 also `provenance.json` + `open-questions.json` (bundle artefacts mostly "not applicable — decision record; see agency-foundation-phase1") | It is the provenance root for decisions 9.x; WS1 requires the index under `research/<slice>/` with the seven-artefact bundle (unused artefacts recorded "not applicable — reason"); WS2 O-4 recommends options plans carry `research` + `pinnedApiDocs` only |
| A2 Schema-first data contracts | MUST | **SHOULD — explicit "no schema change"** (WS1 wording) | The indicative data model in `docs/USERS_AND_GROUPS.md` is not a contract; Phase 1 plan + `spec/account-service-api.json` + migration own the schema. State once: "no schema is defined or changed by this decision record; see `spec/schemas/agency-foundation-phase1/` and `services/account-service/migrations/`" — nothing to author here |
| A3 Logic and how it works (Mermaid) | MUST — all workflows | **SHOULD — decision flow where non-trivial** (WS1 wording): the option→criterion→choice→decision→slice-plan diagram (U-02); no runtime sequence/state diagrams | No runtime behaviour lives in an options record |
| A4 File structure and module map | MUST | **SHOULD — affected paths only** (WS1 wording): no files are created or changed by the record; list the downstream paths it produced (Phase 1 plan, spec, migration, instruction) as a pointer, already in §12/§5 | No code is in scope |
| A5 Pinned API docs and verified capabilities | MUST | **MUST for any API/tool the decision relies on** (WS1 wording); here the decision relies on research sources, not live APIs → pin the research notes + upstream commit + local docs (U-03); external API docs not relied on | The record cites Cloudflare OS source/plans |
| A6 Machine-readable interfaces | MUST | **SHOULD — only if the decision fixes an interface** → explicit "no interface fixed by this record" | No API is defined here (Phase 1 owns the contract) |
| A7 Behaviour specifications and acceptance tests | MUST | **SHOULD — for behaviours the decision asserts** (WS1 wording) → no runtime behaviour asserted; "no runtime validation is claimed for a docs-only plan" (§10); per-slice completion validation belongs to slice plans | Over-applying would falsely imply this record authorizes build |
| A8 Journey map | MUST | **SHOULD — if user/agent-facing** (WS1 wording): target flows already exist as §3.3; optionally label each with its serving slice (U-07) so no reader mistakes it for delivered | Target behaviour already exists; a light label is enough |
| A9 Skills and role identities | MUST | **SHOULD — roles for the decision** (WS1 wording): decision owner Jason; planner `lead`; skills actually used (none of the workspace `.dsh/skills`; canonical runbook unavailable — quick plan §1) — U-06 | Honesty about process, not a build requirement |
| A10 Task cards and completion gates | MUST | **SHOULD — staged tasks, if any** (WS1 wording): the gate is owner approval (2026-12-28) + manifest gate; follow-through is "each slice has its own plan/gate" (already §10). No per-unit cards | No units of work here |
| A11 Validation and citation verification appendix | MUST | **MUST (repo claims only)** — commands actually run for this record: `npm run plan:check`, relative-link resolution, pins; real outputs/exit codes (U-05) | A decision record should still prove its own citations |
| A12 Independent plan review | MUST (plan-review before code) | **MUST — owner approval at minimum; `plan-review` recommended** (WS1 wording); today `planReview.gate: "owner-approval"` (recorded 2026-12-28) | An options record is approved by the owner; the first implementation slice has its own independent review |

**Recommended template wording for the standard (for WS1/WS3, matching the 01 draft):** an options/decision record MUST carry A1 research index/provenance, A5 pinned references for what it relies on, A11 citation verification for repo claims, and A12 owner approval; SHOULD carry A3 decision-logic flow, A8 impact/journey labelling, A9 roles/skills, A10 staged tasks if any; and where it changes no entities/files/interfaces/behaviours it records **"no schema change" / "no interface fixed" / "no runtime validation"** explicitly rather than authoring empty implementation artefacts; it MUST state that it authorizes no code and that each slice gets its own implementation plan and review.

---

## 4. Concrete amendments to `plans/users-groups-agency-plan.md`

### U-01 — Research index and provenance block (insert as new §13, or as the first subsection of §12 Evidence map)

The record already cites the three research notes in its header and §12. What is missing is a single index with pins, read dates, verified status and a decision→source mapping. Proposed content (all files verified present; hashes computed 2026-12-29 UTC):

| # | Source | What it establishes | Pin | Status |
|---|---|---|---|---|
| R1 | `research/cloudflare-os-workshops.md` | "Workshop" is the application name; real model Workspace → Gadget → Blueprint; single-user ownership, no transfer RPC | sha256 `1cef7a9e…000cd` | VERIFIED (file); upstream commit UNVERIFIED |
| R2 | `research/cloudflare-os-people-sharing.md` | Users are server-side; no stored named groups; roles `build`/`use`; share links ≠ invitations; no invitation flow; adopt/adapt/reject mapping (§6); Apache-2.0 license (§8) | sha256 `b46802eb…23f71` | VERIFIED (file); upstream commit UNVERIFIED |
| R3 | `research/cloudflare-os-plans.md` | 36 Cloudflare OS `plans/*.md` at mixed maturity; ownership invariants; instruction template §5; worked example 2 §5.4 (Agency ownership/role invariants); evidence index §8 | sha256 `d2362c50…6cf1` | VERIFIED (file); upstream commit UNVERIFIED |
| R4 | `docs/USERS_AND_GROUPS.md` | Current product direction: roles, invitation lifecycle, invariants, indicative model/API | sha256 `c0229e25…6b910` | VERIFIED (file) |
| R5 | `docs/ONBOARDING.md` | Existing phone-OTP boundary (signup Worker routes, Identity MCP) used by 9.5B | sha256 `81ee4e50…0521a` | VERIFIED (file) |
| R6 | `plans/agency-foundation-phase1.plan.md`, `spec/account-service-api.json`, `services/account-service/migrations/0001_init.sql` | Downstream delivery of the decisions (the slice plan and contract) | plan `d86af408…8d32`; spec `77d436c9…2de6`; migration `e5b513d7…abc2` | VERIFIED (files) |
| E1 | `https://github.com/cloudflare/cloudflare-os` | Upstream reference | commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24) as recorded in the research notes; manifest short pin `f348329`; Apache-2.0 | URL+commit recorded; **UNVERIFIED** in this session (no approved-root checkout; upstream not fetched) |
| E2 | `https://github.com/cloudflare/cloudflare-os/tree/main/plans` | Plans directory was read | **branch URL, not commit-pinned** | UNVERIFIED; propose replacing with a commit-pinned tree URL (`…/tree/f348329877d85e98087aa80f5ff984f1d20b2b67/plans`) in the manifest/index |

**Decision → source → downstream artifact mapping (the part that makes it provenance):**

| Decision (2026-12-28) | Source evidence | Where it landed |
|---|---|---|
| 9.1 Option B staged (Milestone 1 = Agency + invitations; Milestone 2 = share-to-group) | R2 §2/§4 (no groups, no invitation flow), R3 §2.2/§5.4, R1 | `plans/agency-foundation-phase1.plan.md` scope §3; roadmap §5 |
| 9.2 first shareable resource = DSH Workspace | R1 (workspace as owned container), R2 | Phase 3 (not started; no grant schema exists) |
| 9.3 W1 vocabulary — no "Workshop" entity | R1 §What a workshop is | Phase 1 plan §2/§3; `groups.type CHECK ('agency')` in migration; no `workshops` table |
| 9.4 co-owners allowed; at least one owner; last owner transfers first | R3 §5.4 (context-collection-sharing ownership invariants) | Phase 1 plan REQ-011/012/013; `group_members.role`; test "owner invariants…" |
| 9.5B phone-only identity; email delivery only; bound-phone OTP | R5 (existing verify route), R2 §4.2 | Phase 1 plan REQ-001–007, REQ-016–025; `users.phone_e164 UNIQUE`; `group_invitations.target_phone_e164`; spec auth/invite routes |
| 9.6 admin authority (customers only; no re-share) | R2 §3.2/§3.8 role semantics | Phase 1 plan REQ-010/011; `requireGroupAccess` allowed roles; roster privacy test |
| 9.7 agent confirmation before mutations | R3 §5.5 (approvals belong to the user) | Not implemented in Phase 1 (no agent tools; plan §1/§3) — future slice |
| 9.8 IdP-synced groups deferred | R3 §5.3 (gmail-group-sharing invariants) | Not in scope (plan §3, §10) |
| 9.9 no public/view-only/admin console in v1 | R2 (share links risk), R3 (restricted-data-sharing rejection) | Phase 1 plan §3 non-goals; no links/grants table; contract has no such route |
| 9.10 derived credentials/pending asks | R3 (skill-collections/membership-keyed grants) | Not in Phase 1 (T-790 separate) |
| 9.11 invited customers start Free | — (owner decision + existing 50-free model) | `users.plan DEFAULT 'free'`; policy settings |
| 9.12 instruction conversion + plan review | R3 §5.2 template | `docs/AGENCY_INSTRUCTIONS.md`; Phase 1 plan §11; `.review/` results |

**Declared gaps in this index:** no single research index file exists yet — the three notes live directly under `research/` with no `research/<slice>/research.md`; no read date recorded per external file beyond the note dates (2026-12-28); the "36 plans" count is as reported by R3 and was not re-counted here; upstream commit not re-verified; `cloudflare-os-workshops.md` has no downstream schema/API mapping (context only, and the record says so).

**Where the index goes (WS1 A1):** WS1 requires the index at `research/<slice>/research.md` with the seven-artefact bundle (`01-landscape.md`, `02-oss.md`, `03-specs/openapi.yaml`, `03-specs/schemas/*.json`, `03-specs/arazzo.yaml`, `04-capabilities.md`, `05-qualification.md`); artefacts that do not apply are recorded "not applicable — reason", not omitted (WS1 D12). For the options record the slice name is ambiguous between its own `planId` (`users-groups-agency`) and the shared Phase 1 slice (`agency-foundation-phase1`). **Proposal to the lead:** one shared bundle at `research/agency-foundation-phase1/research.md` (as in the companion Phase 1 draft) referenced by both manifests, or a small `research/users-groups-agency/research.md` index that points to the shared notes — pick one so the same three notes are not indexed twice; most bundle artefacts for the options record will be "not applicable — decision record; see Phase 1 slice" except the index, `02-oss.md` (external source notes), `04-capabilities.md` (what the decision relies on from the sources) and `05-qualification.md` (what remains unknown).

**WS2 reconciliation:** WS2 §1.2 adds `provenance.json` (machine-readable register of the same entries), `open-questions.json` (every UNVERIFIED/MISSING item with an id and a probe) and `sources/` snapshots; WS2 §7.1 notes the existing notes contain 9 host-path mentions that must be sanitised before they move under a scanned research bundle (not reproduced in this draft); WS2 §7.4 (G1–G15) records the Phase 1 gap list. For the options record the minimum credible form is: `research/agency-foundation-phase1/research.md` + `provenance.json` + `open-questions.json` + `02-oss.md` + `05-qualification.md`, with `01-landscape.md`/`03-specs/*` recorded "not applicable — decision record; implementation artefacts live in `plans/agency-foundation-phase1.plan.md` and `spec/`" (or authored if the owner wants the full bundle). WS2 O-4's recommendation ("options plans carry `research` index + `pinnedApiDocs` only") matches this draft's §5.

### U-02 — Decision-logic diagram (insert in §1 or as new §1.1 "How this decision was reached")

```mermaid
flowchart TD
  P["Problem: owner needs to add a customer to an Agency and reach them cross-device; local profiles have no hosted groups, memberships or invitations"] --> D["Discovery: read three Cloudflare OS research notes at commit f348329"]
  D --> F1["Finding: no stored named groups in Cloudflare OS; no invitation flow; share links are reusable capability URLs, not invitations"]
  D --> F2["Finding: reusable invariants: one authoritative ACL, role-scoped visibility, at least one owner, revoke at next check, honest states"]
  F1 --> O["Options shaped: A directory and invitations / B A plus share-to-group / C collaborative containers / D local preview"]
  F2 --> O
  O --> E["Evaluate against owner criteria: real cross-device invite, share something with an Agency, intent-first fit, effort and risk"]
  E --> A["Option A: good first milestone, no sharing"] --> G{"Owner decision 2026-12-28"}
  E --> B["Option B: approves direction, staged M1 + M2"] --> G
  E --> C["Option C: later only, separate direction"] --> G
  E --> D2["Option D: not recommended as the real feature"] --> G
  G -->|"Approved: Option B staged"| R["Roadmap: Phase 0 decision freeze, Phase 1 hosted account service, Phase 2 desktop Groups, Phase 3 share-to-group, Phase 4 later options"]
  R --> X["Decisions 9.1 to 9.12 recorded, including 9.5B phone-only identity"]
  X --> S1["Phase 1 slice plan: plans/agency-foundation-phase1.plan.md (its own manifest gate and independent review)"]
  X --> S2["Phase 2 and Phase 3: not planned yet; each needs its own detailed plan before code"]
  S1 --> N["Recorded delivery state, not part of the 2026-12-28 decision: Phase 1 built, deployed, under T-800 security hold; not accepted (see release-record.json)"]
```

The dashed/terminal note is deliberately separated: the 2026-12-28 decision record did not decide deployment or acceptance; the delivery state comes from `services/account-service/release-record.json` and must never be read as the options plan approving delivery. (In Mermaid, use a plain node as above or a `-.->` edge; the plan text should say the same.)

### U-03 — Pinned references (replaces the "Source inspected" bullet and the §12 source-of-truth row)

Current text says "Source inspected: local copy of `cloudflare/cloudflare-os` at commit `f348329` (read-only; no Cloudflare OS code copied)" and §12 says the same. Proposal:

- Keep "referenced by URL and commit; no local host path recorded" (consistent with `docs/APPLICATION_STRUCTURE.md` §7 and the security scanner).
- Add the **full commit hash** as recorded in the research notes: `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24), plus "an earlier reading at `23385a19a025e05826f20e38e958a1ccd71633bb` (2026-12-15) is superseded and not relied on".
- Mark it `verified: false` in the manifest and index until an approved-root checkout or fetch confirms it.
- Pin local files by SHA-256 (U-01 table; full hashes for the options plan/manifest and the three research notes are in the companion draft's appendix table V2, `04-amendment-agency-foundation-plan.draft.md` §12.2).
- Replace the branch URL `…/tree/main/plans` with the commit-pinned tree URL.

### U-04 — Status header correction (replace the header "Status" line and the stale sentence in §2.3/§5)

**Today (line 3):** "**Status:** **APPROVED by the owner (Jason) on 2026-12-28** … **Not built.** Only a draft migration file exists from the paused account-service task; it predates the phone-only identity decision and must be revised."

That sentence is stale: `services/account-service/migrations/0001_init.sql` is now the phone-keyed schema (8 tables, 8 indexes, 16 statements), the Worker `aios-account-service` and its D1 are deployed (recorded in `services/account-service/deployment-result.json`, `release-record.json`, `VALIDATION.md`), and the delivery is under an active security hold (T-800 remediation in progress). Also the header line "task **T-792** (account-service build, paused)" is no longer "paused" — it is built/deployed and awaiting remediation + owner acceptance.

**Proposed replacement:** "**Status:** APPROVED by the owner (Jason) on 2026-12-28 — Option B in §4 (the owner's "4B"), staged; decisions 9.1–9.4, 9.5B, 9.6–9.12 approved. This document remains the decision record; it authorizes no code by itself. **Delivery note (not part of the 2026-12-28 decision):** the Phase 1 slice has since been built and deployed — `plans/agency-foundation-phase1.plan.md` (plan review passed), Worker `aios-account-service` + new D1 (live-verified 2026-12-29 UTC), completed-work review passed — and is now under an **active security hold** (T-800 remediation in progress, not complete; see `services/account-service/release-record.json` and `docs/APPLICATION_STRUCTURE.md`). The delivery is **not accepted**; T-792 must not be marked done until remediation is complete, independently verified and the owner accepts. Milestones 2+ are not built."

Also: change "task **T-792** (account-service build, paused)" → "**T-792** (account-service build — built/deployed, under security hold, awaiting owner acceptance)" in the header; keep T-793 as this plan's task.

### U-05 — Validation and citation appendix (small; append to §10 or new §12.1)

Commands actually run for this record in this session (2026-12-29 UTC):

| Row | Command | Real output (excerpt) | Exit | Status |
|---|---|---|---|---|
| O-01 | `npm run plan:check` | `PASS: plan manifest gate — 2 plans validated`; options manifest PASS: open-source repos 1, API docs 4, validation commands 2, completion commands 2, review gate "owner-approval" | 0 | VERIFIED |
| O-02 | Relative-link resolution over `plans/users-groups-agency-plan.md` | 10 relative links, 0 broken (also `plans/README.md` 7/0; `plans/agency-foundation-phase1.plan.md` 24/0) | 0 | VERIFIED |
| O-03 | File-presence/hash checks | the three `research/cloudflare-os-*.md`, `docs/USERS_AND_GROUPS.md`, `docs/ONBOARDING.md`, Phase 1 plan/spec/migration present; sha256 pins as in U-01 | 0 | VERIFIED |
| O-04 | `git rev-parse HEAD` | exit 128, `fatal: your current branch 'master' does not have any commits yet` | 128 | VERIFIED — no local commit pins; use sha256 |
| O-05 | Upstream `cloudflare/cloudflare-os` at `f348329` | not fetched; no approved-root checkout | n/a | **UNVERIFIED** |
| O-06 | "36 plans" count reported by R3; research notes' external `file:line` citations | not re-counted / not re-read upstream | n/a | **UNVERIFIED** (as reported by the research notes) |

The "Validation method (this plan)" bullet in §10 says "every relative link resolves; research claims are traceable to the three research notes and their source citations" — that statement is now backed by O-01/O-02 and limited by O-05/O-06; propose rewording to "every relative link resolves (verified 2026-12-29: 10 relative links, 0 broken); research claims are traceable to the three research notes, whose external citations are recorded at commit `f348329` and were not re-verified against upstream in this session."

### U-06 — Skills/roles line (light; insert in §10)

Add one sentence: "Process skills used for this decision record: none of the workspace `.dsh/skills` (`cloudflare-deploy-access`, `critical-security-audit`) were applied to the options analysis; the canonical Loop 1 planning runbook and `schema-first` skill were not available in this profile at decision time (`docs/plan-redefinition/00-quick-plan.md` §1). The record therefore rests on the three research notes, the owner's decisions and the repo plan standard (`plans/README.md`)." No role-identity table is needed beyond the decision owner already recorded.

### U-07 — Optional: label §3.3 target flows by serving slice

Not required. If added, one column/line per flow: "Add Jeremy" → Phase 1 (partly: hosted service + hosted page; desktop UI/agent in Phase 2/later); "Share with my Agency" → Phase 3; "Remove Jeremy" → Phase 1 (API only) / Phase 2 (UI); "Customer side" → Phase 3. This prevents a reader from mistaking target behaviour for delivered behaviour. Keep it short; do not add sequence diagrams.

---

## 5. Manifest amendment draft (light)

`plans/users-groups-agency-plan.manifest.json` is already `planType: "options"` with `planReview.gate: "owner-approval"` and passes `npm run plan:check` (O-01). Proposed changes (provisional field names, pending WS3):

| Field | Proposed change |
|---|---|
| `status` (`approved`) | Keep as the recorded owner approval (2026-12-28). Do **not** add a delivery status here; the delivery state lives in `services/account-service/release-record.json`. |
| `openSourceRepos[0].commit` | Add full hash `f348329877d85e98087aa80f5ff984f1d20b2b67`, `verified: false`, `commitSource: "research note header"`. |
| `apiDocs` | Keep 4 entries; replace `…/tree/main/plans` with the commit-pinned URL; add `sha256` pins for the two local `path` entries; add the three research notes if not already covered (currently only people-sharing is listed; propose adding workshops + plans); add `verified: false` for the GitHub URLs. **WS1↔WS2 conflict:** WS1 §4.3 extends `apiDocs[]` in place; WS2 §6.2/O-7 adds a separate `pinnedApiDocs[]` block and keeps `apiDocs` minimal (and WS2 O-4 recommends options plans carry `research` index + `pinnedApiDocs` only). This draft follows WS2's recommendation for options: keep `apiDocs` minimal and add `pinnedApiDocs[]` (snippet below); lead/WS3 to settle one shape for both plans. |
| `validationMethod` / `completionValidation` | Add to `checks`: "options plan authorizes no code; each slice has its own detailed plan, manifest gate and independent review"; keep commands. |
| `planReview` | Keep `gate: "owner-approval"`; add `decisionRecord: {approvedAt: "2026-12-28", decisions: "9.1-9.4, 9.5B, 9.6-9.12", approver: "Jason (owner)"}` if WS3 introduces the field. |
| `relatedBoard` | Keep `G-179`, `["T-791","T-793"]`; optionally add `amendmentContext: {goalId: "G-182", taskId: "T-801"}` after board confirmation. |
| `deliveryNote` (optional, not a plan approval) | `{ "phase1Plan": "plans/agency-foundation-phase1.plan.md", "delivery": "built and deployed 2026-12-29 UTC; under active security hold; not accepted", "releaseRecord": "services/account-service/release-record.json" }` — distinguishes the decision (approved) from the delivery (on hold). |

Illustrative provisional snippet (not gate-tested):

```json
{
  "openSourceRepos": [
    {
      "name": "cloudflare/cloudflare-os",
      "url": "https://github.com/cloudflare/cloudflare-os",
      "commit": "f348329877d85e98087aa80f5ff984f1d20b2b67",
      "shortCommit": "f348329",
      "license": "Apache-2.0",
      "usage": "Read-only reference for workspace/gadget/blueprint structure, sharing and role semantics, and plan invariants. Patterns only; no code copied.",
      "verified": false,
      "commitSource": "research note header; upstream not re-verified in session"
    }
  ],
  "research": {
    "index": "research/agency-foundation-phase1/research.md",
    "provenance": "research/agency-foundation-phase1/provenance.json",
    "openQuestions": "research/agency-foundation-phase1/open-questions.json",
    "gates": { "documentationGate": { "decision": "MISSING", "reviewer": null, "checkedAt": null } },
    "note": "MISSING — authored in PC-01 (shared index proposed; lead to confirm slice path). Per WS2 §1.2 the bundle also carries provenance.json and open-questions.json; most implementation artefacts are recorded 'not applicable — decision record, see agency-foundation-phase1'."
  },
  "pinnedApiDocs": [
    { "title": "Cloudflare OS source and plans (reference)", "kind": "external", "url": "https://github.com/cloudflare/cloudflare-os", "version": "commit f348329877d85e98087aa80f5ff984f1d20b2b67 (2026-12-24), as stated in research notes", "readAt": "2026-12-28", "status": "UNVERIFIED" },
    { "title": "Cloudflare OS plans directory", "kind": "external", "url": "https://github.com/cloudflare/cloudflare-os/tree/f348329877d85e98087aa80f5ff984f1d20b2b67/plans", "version": "same commit", "readAt": "2026-12-28", "status": "UNVERIFIED" },
    { "title": "People, sharing and invitation research evidence", "kind": "in-repo research note", "path": "research/cloudflare-os-people-sharing.md", "version": "sha256 b46802eb…23f71", "readAt": "2026-12-28", "status": "VERIFIED" },
    { "title": "Users, Groups & Agency direction", "kind": "in-repo doc", "path": "docs/USERS_AND_GROUPS.md", "version": "sha256 c0229e25…6b910", "readAt": "2026-12-28", "status": "VERIFIED" }
  ],
  "design": { "diagrams": [ { "id": "D-1", "type": "flowchart", "workflow": "decision logic: problem to option to decision to slice plan", "anchor": "plans/users-groups-agency-plan.md#1-recommendation-in-one-page" } ], "invariants": [] },
  "roles": [ { "role": "decision owner", "identity": "human:Jason" }, { "role": "planner / author", "identity": "agent:lead" } ],
  "deliveryNote": { "phase1Plan": "plans/agency-foundation-phase1.plan.md", "delivery": "built and deployed; active security hold; not accepted", "releaseRecord": "services/account-service/release-record.json" }
}
```

**Notes:** the `research` and `pinnedApiDocs` shapes follow WS2 §6.2; `design.diagrams[]` follows WS1 §4.3, carries the decision-flow diagram id (D-1), and the plan's diagram gets that id in a caption so the manifest resolves it. `research.index` is a planned path — it must not be recorded as existing until authored. WS2 O-4 recommends options plans carry only `research` + `pinnedApiDocs`; the draft includes `design`/`roles` only if the owner wants the decision-flow diagram and identity recorded in the manifest (WS1 options profile marks A3/A9 SHOULD). `deliveryNote` and `securityHold` are not in WS1 §4.3's or WS2 §6.2's lists; leave them for WS3/lead to accept or drop (the truthful delivery status can instead live only in the release record and plan header).

---

## 6. What this draft does not do / open questions

- Does not edit the options plan, manifest, research notes, `plans/README.md`, gate, schema or board; does not re-open decisions 9.1–9.12; authorizes no code; does not lift or re-state the T-800 hold as resolved.
- **Owner decisions:**
  1. Confirm the **options reduced profile** (WS1 D5 option (a)): A1 MUST; A2/A3/A4/A6/A7/A8/A9/A10 SHOULD with explicit "no schema change / no interface fixed / no runtime validation" where nothing changes; A5/A11/A12 MUST as scoped in §3.
  2. Approve the U-04 status correction (decision record vs delivery note) — this is the most important concrete change because the current header is stale.
  3. Approve the decision-logic diagram (U-02) as part of the decision record, or leave the options plan prose-only with the index added.
  4. Whether to add the optional "serving slice" labels to §3.3 (U-07).
  5. Same external-commit verification decision as the Phase 1 draft: record `verified: false` or add a reproducible verification step.
  6. **WS1↔WS2 conflicts (lead/owner/WS3):** pinning shape — WS1 extends `apiDocs[]` in place, WS2 adds `pinnedApiDocs[]` (this draft follows WS2 for options, and shows both for the Phase 1 plan); research artefact list union (WS1 seven vs WS2 eleven incl. `provenance.json`, `open-questions.json`, `sources/`); entry-id convention (`R-nn` draft labels vs WS2 provenance ids). These do not block the owner's profile decision (lighter/options reduced profile) but must be settled before the manifest is hand-edited.
- **Reconciliation:** the draft now follows WS1 §3/§4.1/§4.3 (profiles, artefact ids A1–A12, `design`, `roles`) and WS2 §1.2/§6.2 (`research`, `pinnedApiDocs`); final field names are WS3's and must be aligned with the WS2/WS3 drafts and the lead's owner-review summary. The shared-vs-separate research index path for the two plans needs a lead ruling.

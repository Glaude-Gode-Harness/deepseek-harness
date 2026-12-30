# Research index — Users, Groups & Agency options plan (reduced bundle)

**Slice / planId:** `users-groups-agency` · **planType:** `options` (owner decision record; not an implementation plan; authorizes no code by itself).
**Plan:** [`plans/users-groups-agency-plan.md`](../../plans/users-groups-agency-plan.md) · **Manifest:** [`plans/users-groups-agency-plan.manifest.json`](../../plans/users-groups-agency-plan.manifest.json).
**Owner decision:** 2026-12-28 (UTC) — Option B staged; decisions 9.1–9.4, 9.5B, 9.6–9.12 approved.
**Reduced-profile amendments applied:** 2026-12-29 UTC under P-27 / G-182 / T-803 (approved decisions in `docs/plan-redefinition/06-approved-decisions.md`).
**Bundle kind:** **reduced index** (options/decision profile, owner decision D-10). It indexes the shared research notes **in place** rather than duplicating them. The implementation slice's full derivation bundle is the companion Phase 1 bundle at [`research/agency-foundation-phase1/research.md`](../agency-foundation-phase1/research.md); this options record does not author a second implementation bundle and does not define or change any schema, migration or interface.

---

## 1. What this bundle is (and is not)

- This options record's job is to record a decision and its reasons with provenance. Its minimum evidence is: a research index with verified pointers (this file), the owner decisions recorded in the plan, and a citation appendix for the repository claims made by the plan (plan §10).
- **No schema is defined or changed by this decision record; no interface is fixed; no runtime validation is claimed.** Entity schemas, the OpenAPI contract, the SQL migration/rollback and acceptance tests belong to the Phase 1 slice: `spec/schemas/agency-foundation-phase1/`, `spec/account-service-api.json`, `services/account-service/migrations/`, `plans/agency-foundation-phase1.plan.md`.
- The bundle artefacts that a full implementation profile requires are recorded below as **not applicable here** or **MISSING**, with the reason — not omitted silently.
- No drive-letter host paths are recorded in this bundle. The three shared `research/cloudflare-os-*.md` notes were sanitised in place by the Phase 1 amendment (source-metadata lines only; file names kept) and are indexed in place.

---

## 2. Source register

Status legend: **VERIFIED** = the file exists in this repository and was read for this record; **UNVERIFIED** = named/recorded but not re-checked against the external source in this repository session; **MISSING** = no artefact exists. Read date is the UTC date the local note/document is dated or was read; no per-file read timestamp exists beyond the note dates.

| Id | Source | What it establishes | Pin | Read date | Status |
|---|---|---|---|---|---|
| R1 | [`research/cloudflare-os-workshops.md`](../cloudflare-os-workshops.md) | "Workshop" is the application name; real model Workspace → Gadget → Blueprint; single-user ownership; no ownership-transfer RPC; the 5 `workshop-*` packages are layers of one app | GitHub URL + commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24) recorded in the note; sha256 `d1ac86b1b8859c09b84a377d25a45954c54821f6867aeb3739e4a51a2a60482b` (measured 2026-12-29 UTC after in-place sanitisation) | note dated 2026-12-28 | **VERIFIED (file)**; upstream commit **UNVERIFIED** |
| R2 | [`research/cloudflare-os-people-sharing.md`](../cloudflare-os-people-sharing.md) | Users are server-side; no stored named groups; roles `build`/`use`; share links are reusable capability URLs, not invitations; no invitation flow; adopt/adapt/reject mapping; Apache-2.0 licence | same commit; sha256 `a50c79f9a6f199631e33530e069a49e914336045d1b7398f6772883bd44a7c0d` (measured 2026-12-29 UTC) | note dated 2026-12-28 | **VERIFIED (file)**; upstream commit **UNVERIFIED** |
| R3 | [`research/cloudflare-os-plans.md`](../cloudflare-os-plans.md) | 36 Cloudflare OS `plans/*.md` at mixed maturity; ownership invariants; instruction template §5; worked examples §5.4; evidence index §8 | same commit; sha256 `cf9481ca21bab02eef47e036f0f157aeaf9de19378de105651092807e5a68431` (measured 2026-12-29 UTC) | note dated 2026-12-28 | **VERIFIED (file)**; the "36 plans" count is **UNVERIFIED** (as reported by R3; not re-counted upstream) |
| R4 | [`docs/USERS_AND_GROUPS.md`](../../docs/USERS_AND_GROUPS.md) | Approved product direction: roles, invitation lifecycle, invariants, indicative model/API | sha256 `c0229e251a498b892de9753cd46112a5da3ec2e830ab2acf19bd479f5726b910` (measured 2026-12-29 UTC) | read 2026-12-29 UTC | **VERIFIED (file)** |
| R5 | [`docs/ONBOARDING.md`](../../docs/ONBOARDING.md) | Existing phone-OTP boundary relied on by decision 9.5B: existing `glaude-harness-signup` Worker routes (`/api/verify/start`, `/api/verify/check`) and Twilio Verify via the Identity MCP server; local profile ledger | sha256 `81ee4e50ba57fd5a39b4b36e449525abd5e56f3d958ef68d662b6c817c50521a` (measured 2026-12-29 UTC) | read 2026-12-29 UTC | **VERIFIED (file)** |
| R6 | Downstream delivery of the decisions: [`plans/agency-foundation-phase1.plan.md`](../../plans/agency-foundation-phase1.plan.md), `spec/account-service-api.json`, `services/account-service/migrations/0001_init.sql`, `services/account-service/release-record.json` | The slice plan and contract that carry the decisions; recorded delivery state (built/deployed 2026-12-29 UTC; active security hold T-800; not accepted) | verified counts/state in the plan citation appendix C-07, C-08 and C-09; these files are amended concurrently by the Phase 1 slice — re-measure before relying on a digest | read 2026-12-29 UTC | **VERIFIED (files exist)**; live deployment state is recorded history, not re-verified live in this session |
| E1 | `https://github.com/cloudflare/cloudflare-os` | Upstream reference repository (Apache-2.0) | commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24) as recorded in the research notes; earlier `23385a19a025e05826f20e38e958a1ccd71633bb` (2026-12-15) superseded and not relied on | note read date 2026-12-28 | **UNVERIFIED** in this session — not fetched; no approved-root checkout read |
| E2 | `https://github.com/cloudflare/cloudflare-os/tree/f348329877d85e98087aa80f5ff984f1d20b2b67/plans` | Plans directory (commit-pinned tree URL replaces the old branch URL `…/tree/main/plans`) | same commit | — | **UNVERIFIED** in this session |
| E3 | Provider docs named by the direction/Phase 1 plan: Twilio Verify (`https://www.twilio.com/docs/verify/api`), Twilio SendGrid v3 Mail Send (`https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send`), Cloudflare Workers (`https://developers.cloudflare.com/workers/`), Cloudflare D1 (`https://developers.cloudflare.com/d1/`), Cloudflare API D1 (`https://developers.cloudflare.com/api/resources/d1/`) | Named provider endpoints; URLs copied from the Phase 1 manifest, not read or pinned for this options record | no version, commit or read date recorded | — | **UNVERIFIED** for this record (not fetched/read; no pin) |

---

## 3. Decision → source → downstream artefact map

| Decision (2026-12-28) | Source evidence | Where it landed |
|---|---|---|
| 9.1 Option B staged (Milestone 1 = Agency + invitations; Milestone 2 = share-to-group) | R2 §2/§4 (no groups, no invitation flow), R3 §2.2/§5.4, R1 | [`plans/agency-foundation-phase1.plan.md`](../../plans/agency-foundation-phase1.plan.md) scope; roadmap plan §5 |
| 9.2 first shareable resource = DSH Workspace | R1 (workspace as owned container), R2 | Phase 3 (not built; no grant schema exists) |
| 9.3 W1 vocabulary — no "Workshop" entity | R1 §"What a workshop is" | Phase 1 plan §2/§3; `groups.type CHECK ('agency')` in migration; no `workshops` table |
| 9.4 co-owners allowed; at least one owner; last owner transfers first | R3 §5.4 (context-collection-sharing ownership invariants) | Phase 1 plan REQ-011/012/013; `group_members.role`; owner-invariants test |
| 9.5B phone-only identity; email delivery only; bound-phone OTP | R5 (existing verify route), R2 §4.2 | Phase 1 plan REQ-001–007, REQ-016–025; `users.phone_e164 UNIQUE`; `group_invitations.target_phone_e164`; spec auth/invite routes |
| 9.6 admin authority (customers only; no re-share) | R2 §3.2/§3.8 role semantics | Phase 1 plan REQ-010/011; `requireGroupAccess` allowed roles; roster-privacy test |
| 9.7 agent confirmation before mutations | R3 §5.5 (approvals belong to the user) | Not implemented in Phase 1 (no agent tools; Phase 1 plan §1/§3) — future slice |
| 9.8 IdP-synced groups deferred | R3 §5.3 (gmail-group-sharing invariants) | Not in scope (plan §3, §10); Phase 1 plan non-goals |
| 9.9 no public/view-only/admin console in v1 | R2 (share-link risk), R3 (restricted-data-sharing rejection) | Phase 1 plan §3 non-goals; no links/grants table; contract has no such route |
| 9.10 derived credentials/pending asks | R3 (skill-collections/membership-keyed grants) | Not in Phase 1 (T-790 separate) |
| 9.11 invited customers start Free | owner decision + existing 50-free model (R5: local plan/limits) | `users.plan DEFAULT 'free'` in migration; policy settings |
| 9.12 instruction conversion + plan review | R3 §5.2 template | [`docs/AGENCY_INSTRUCTIONS.md`](../../docs/AGENCY_INSTRUCTIONS.md); Phase 1 plan; tracked review-gate results under `.review/` (historical only — a fresh independent review is required under the amended checklist) |

---

## 4. Pinned references and provenance pointers

- **Upstream reference:** `cloudflare/cloudflare-os` at commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24), as recorded in the research-note headers. The manifest records the full hash in `openSourceRepos[0].commit`. Reference by URL and commit only; **no local checkout/host path is recorded**. The earlier reading `23385a19a025e05826f20e38e958a1ccd71633bb` (2026-12-15) is superseded and not relied on. **UNVERIFIED** in this session: no fetch was performed and no approved-root checkout was read, so the commit is recorded from the notes, not re-checked against upstream (open question U-01).
- **Licence:** Cloudflare OS is Apache-2.0 (R2 §8; research notes). No Cloudflare OS code was copied into this repo; patterns and ideas only. If code is ever reused, include the licence, attribution and change markers.
- **Shared research notes:** R1–R3 are indexed **in place** under `research/` (not copied into this bundle). Their source-metadata lines were sanitised by the Phase 1 amendment (host paths removed, filenames kept); their evidence, line-number citations and `[inference]`/`[unknown]` labels are unchanged.
- **Where provenance for implementation lives:** the companion Phase 1 bundle `research/agency-foundation-phase1/` (see §5) carries the machine-readable provenance register, open-questions register, capability/qualification artefacts and pinned local docs for the implementation slice; entity schemas live under `spec/schemas/agency-foundation-phase1/`. This options record does not duplicate them; it references the files and the three shared notes.
- **Decisions:** the owner approval (Option B staged; decisions 9.1–9.4, 9.5B, 9.6–9.12) is recorded in the plan header and §9 and in the manifest `planReview` (`gate: "owner-approval"`). Those decisions are the authoritative record; the research notes are evidence, not instructions.

---

## 5. Artefact applicability (options reduced profile)

| Research artefact | Status for this options record | Where / why |
|---|---|---|
| `research/users-groups-agency-plan/research.md` (this index) | **PRESENT** | Reduced bundle/index for the options record |
| [`provenance.json`](provenance.json) (machine-readable register) | **PRESENT (reduced)** | Reduced provenance register for the options record: sources + `DEC-…`/`CON-…`/`CAP-…`/`REJ-…` entries with status, locator, evidence ref and downstream pointers, matching this index §2–§3. The implementation provenance register lives in the Phase 1 bundle (see below) |
| [`open-questions.json`](open-questions.json) | **PRESENT (reduced)** | Machine-readable copy of the open questions/UNVERIFIED items in §7 (ids `U-01`…, probes and owners); implementation open questions live in the Phase 1 bundle |
| `01-landscape.md` | **NOT APPLICABLE** — decision record; the research covers one upstream OSS project's sharing model/plans, not a vertical market landscape | No vertical-landscape claim is made by this decision |
| `02-oss.md` | **SHARED NOTES** — R1–R3 are the OSS prior-art reading (licence, commit, file:line evidence, adopt/reject mapping) and remain in place under `research/` | No reformatted copy here; avoid indexing the same notes twice |
| `03-specs/openapi.yaml` | **NOT APPLICABLE here** — this decision record defines no interface/schema; the implementation contract is `spec/account-service-api.json` (OpenAPI 3.1, owned by the Phase 1 slice) | No schema or interface is fixed by this record |
| `03-specs/schemas/*.json` | **NOT APPLICABLE here** — entity JSON Schemas are owned by the Phase 1 slice (`spec/schemas/agency-foundation-phase1/`) | This record changes no entities |
| `03-specs/arazzo.yaml` | **NOT APPLICABLE here** — no multi-step API workflow is authored by the options record | Phase 1 owns any workflow contract |
| `04-capabilities.md` | **NOT APPLICABLE here** — capability verification belongs to the implementation slice; this record relies on the research notes and the existing phone-OTP boundary (R5) | Provider capability claims are UNVERIFIED in this record (see §2 E3) |
| `05-qualification.md` | **NOT APPLICABLE as a separate file here** — adopt/adapt/reject reasoning is recorded in plan §2, §6 ("Rejected Cloudflare OS patterns") and §9; the notes' own qualification sections are R1–R3 | No separate qualification file is authored for the decision record |
| `sources/` snapshots | **MISSING / not authored** — no external source was fetched or snapshotted in this session; upstream and provider docs are UNVERIFIED | See U-01, U-03 |

**Shared Phase 1 bundle (companion slice, authored by the Phase 1 amendment; not edited by this record):** [`research/agency-foundation-phase1/research.md`](../agency-foundation-phase1/research.md) with its `provenance.json`, `open-questions.json`, `01-landscape.md`, `02-oss.md`, `03-specs/openapi.yaml`, `03-specs/arazzo.yaml` (status file; Arazzo **MISSING** as recorded there), `03-specs/schemas/README.md`, `04-capabilities.md`, `05-qualification.md`, `pinned/*` (UNVERIFIED requirement stubs), and `sources/README.md` — **on disk and checked 2026-12-29 UTC** (U-06 resolved). That bundle records its own MISSING/UNVERIFIED items honestly; this options index does not restate them as verified. The safe-to-plan boundary for the implementation slice is in the Phase 1 bundle; this record's boundary is §8.

---

## 6. File digests measured for this record (2026-12-29 UTC)

Commands: `Get-FileHash -Algorithm SHA256` and node `crypto.createHash('sha256')` over the listed files; the same digests are recorded in the plan's citation appendix C-03.

| File | sha256 |
|---|---|
| `research/cloudflare-os-workshops.md` | `d1ac86b1b8859c09b84a377d25a45954c54821f6867aeb3739e4a51a2a60482b` |
| `research/cloudflare-os-people-sharing.md` | `a50c79f9a6f199631e33530e069a49e914336045d1b7398f6772883bd44a7c0d` |
| `research/cloudflare-os-plans.md` | `cf9481ca21bab02eef47e036f0f157aeaf9de19378de105651092807e5a68431` |
| `docs/USERS_AND_GROUPS.md` | `c0229e251a498b892de9753cd46112a5da3ec2e830ab2acf19bd479f5726b910` |
| `docs/ONBOARDING.md` | `81ee4e50ba57fd5a39b4b36e449525abd5e56f3d958ef68d662b6c817c50521a` |

Downstream files amended concurrently by the Phase 1 slice (re-measure before relying on a digest): `plans/agency-foundation-phase1.plan.md`, `spec/account-service-api.json`, `services/account-service/migrations/0001_init.sql`, `plans/agency-foundation-phase1.manifest.json`.

---

## 7. Open questions and UNVERIFIED items

| Id | Question | Probe that answers it | Status |
|---|---|---|---|
| U-01 | Is `cloudflare/cloudflare-os` commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24) the exact revision the three notes describe, and does the earlier `23385a1…` remain superseded? | Fetch or open the approved-root checkout, run `git rev-parse HEAD` / `git log -1`, diff against the note headers; record the output. | open — **UNVERIFIED** in this session (no fetch/checkout) |
| U-02 | Is the "36 plans" count in R3 still accurate at the pinned commit? | List `plans/*.md` at the pinned commit and count. | open — **UNVERIFIED** (as reported by R3) |
| U-03 | Do the provider docs named by the direction/Phase 1 plan (Twilio Verify, SendGrid v3 Mail Send, Cloudflare Workers/D1/API) support the capabilities the decision relies on, at a pinned version? | Read the vendor docs at a recorded version/read date, record URL + section + capability status in the Phase 1 research bundle. | open — **UNVERIFIED** for this decision record (not relied on as pinned capability claims; the decision relies on owner decisions and the recorded existing phone-OTP boundary R5) |
| U-04 | What are the per-file read dates/versions for the external sources beyond the notes' document date (2026-12-28)? | Record read timestamps/versions when the notes are refreshed; upstream verification (U-01). | open — **UNVERIFIED** |
| U-05 | Does the live deployment still match the recorded Phase 1 delivery state (deployed, under active security hold, not accepted)? | Read `services/account-service/release-record.json` (recorded state) and, only when authorized and the hold permits, a non-messaging live check; do not redeploy or lift the hold. | open — recorded state verified by file read; **not re-verified live** in this session |
| U-06 | Are the companion Phase 1 bundle artefacts (`research/agency-foundation-phase1/research.md`, provenance, open-questions, pinned docs) on disk with stable digests? | `Test-Path` / read the shared bundle; re-check before relying on the pointer. | **RESOLVED for presence** — `research/agency-foundation-phase1/research.md`, `provenance.json`, `open-questions.json` and the bundle files are on disk (checked 2026-12-29 UTC). The bundle is authored concurrently by the Phase 1 amendment; its own MISSING/UNVERIFIED items (external docs not fetched, landscape not researched, Arazzo not authored) remain recorded there. Re-check its digests before relying on them |

---

## 8. Safe to plan / explicitly still unknown

**Safe to plan from this record:** the product model, options, trade-offs, invariants and approved decisions 9.1–9.12 (owner decision 2026-12-28), the workspace/gadget/blueprint vocabulary and the absence of stored groups/invitations in Cloudflare OS (R1–R3, read locally), and the existing phone-OTP boundary (R5). **Explicitly still unknown:** the upstream commit's live state and the notes' line-level accuracy against it (U-01), the "36 plans" count (U-02), provider capability pins (U-03), per-file read dates (U-04), and live deployment state (U-05). The companion Phase 1 bundle is present on disk (U-06) and records its own unknowns; this options record does not claim them resolved. Nothing in this record should be read as a claim that Milestones 2+ are built, that the Phase 1 delivery is accepted, or that the T-800/T-792 security hold is lifted.

*This reduced index is a provenance pointer for an owner decision record. It is not an implementation plan and does not authorize code; each build slice still requires its own detailed plan, manifest gate and independent review.*

**Provenance pointers:** [`provenance.json`](provenance.json) (sources, `DEC-`/`CON-`/`CAP-`/`REJ-` entries, open questions) and [`open-questions.json`](open-questions.json) — the machine-readable companions of §2, §3 and §7. The manifest records `research.index` = `research/users-groups-agency-plan/research.md` and `research.provenance` = `research/users-groups-agency-plan/provenance.json`.

# Research index — agency-foundation-phase1

**Slice / plan id:** `agency-foundation-phase1` (equals the manifest `planId` and the plan filename stem).
**Plan:** `plans/agency-foundation-phase1.plan.md` (amended revision 2 by `agency-plan-agent`; repaired as revision 3, 2026-12-29 UTC, by `plan-repair-agent`; status `in_review` awaiting the round-2 independent review).
**Manifest:** `plans/agency-foundation-phase1.manifest.json` (plan standard 2.0).
**Compiled:** 2026-12-29 UTC by `agency-plan-agent` (T-803 / task-14) from the three prior research notes authored 2026-12-28 by the `researcher-sharing`, `researcher-workshops` and `researcher-plans` subagents, plus this session's reads of the repository artifacts listed in the source register. **This is a compilation and derivation index, not new external research.** Revision-3 refresh by `plan-repair-agent` (T-803 plan-standard repair pass).
**Machine-readable mirror:** `research/agency-foundation-phase1/provenance.json` (register) and `research/agency-foundation-phase1/open-questions.json` (open questions). This file is the human entry point; the two must agree.

> **Status honesty.** External documentation was **not fetched** in this session; the RS-1 market landscape was **not researched**; the Arazzo workflow spec was **not authored**; the independent documentation gate and schema gate have **not** been run. Those items are recorded `MISSING`/`UNVERIFIED` with open-question ids and probes below. Nothing in this bundle states an unverified item as fact. The T-792 security hold is active and T-800 remediation is in progress / not complete; **this bundle neither remediates nor lifts the hold**.

## 1. Artefact list

| # | Artefact | Path | Status |
|---|---|---|---|
| 1 | Research index (this file) | `research/agency-foundation-phase1/research.md` | present |
| 2 | Provenance register | `research/agency-foundation-phase1/provenance.json` | present (machine-readable; validated by the plan gate) |
| 3 | Open questions | `research/agency-foundation-phase1/open-questions.json` | present (20 open questions, each with a probe; the register is this file and is referenced by `provenance.json` entries via `openQuestion`) |
| 4 | Landscape (RS-1) | `research/agency-foundation-phase1/01-landscape.md` | **MISSING content** — file present, states honestly that the 5-leader landscape was not researched (`OQ-agency-foundation-phase1-11`) |
| 5 | Open-source prior art (RS-2) | `research/agency-foundation-phase1/02-oss.md` | present — `cloudflare/cloudflare-os` @ `f348329877d85e98087aa80f5ff984f1d20b2b67`, Apache-2.0, patterns only, from the three sanitized notes; upstream re-check `OQ-agency-foundation-phase1-01` |
| 6 | Contract pointer (RS-3) | `research/agency-foundation-phase1/03-specs/openapi.yaml` | present as a **research-derived pointer** (not a second contract copy; authoritative contract is `spec/account-service-api.json`, OpenAPI 3.1.0 v0.1.0, 16 paths / 19 operations / 32 component schemas) |
| 7 | Entity schema derivation map (PL-2) | `research/agency-foundation-phase1/03-specs/schemas/README.md` | present — maps entity → authoritative JSON Schema under `spec/schemas/agency-foundation-phase1/` → OpenAPI component → table → provenance ids (no duplicate copies, D-2) |
| 8 | Arazzo workflow spec (RS-4) | `research/agency-foundation-phase1/03-specs/arazzo.yaml` | **MISSING** — applicable (multi-step journeys exist) but not authored; status file with probe `OQ-agency-foundation-phase1-12`; hand-authoring without a generator/validator rejected (`REJ-010`) |
| 9 | Capability table (RS-5) | `research/agency-foundation-phase1/04-capabilities.md` | present — 10 capabilities: 5 `VERIFIED` (`CAP-001`, `CAP-004`, `CAP-008`, `CAP-009`, `CAP-010`), 5 `UNVERIFIED` (`CAP-002`, `CAP-003`, `CAP-005`, `CAP-006`, `CAP-007`) |
| 10 | Qualification / constraints (RS-6) | `research/agency-foundation-phase1/05-qualification.md` | present — adopt/adapt/reject, licence position, safe-to-plan/unknown statement, gaps, error-envelope deviation |
| 11 | Source snapshots | `research/agency-foundation-phase1/sources/README.md` | present as status register — **external snapshots MISSING** (not fetched); local sources registered in `provenance.json` `sources[]` |
| — | Pinned doc stubs (supporting) | `research/agency-foundation-phase1/pinned/README.md` + `cloudflare-workers.md`, `cloudflare-d1.md`, `cloudflare-api-d1.md`, `twilio-verify.md`, `sendgrid-mail-send.md` | present as **UNVERIFIED requirement stubs**, not vendor snapshots |

**Declared in manifest `research.artifacts[]`:** `landscape` → `research/agency-foundation-phase1/01-landscape.md`; `oss` → `research/agency-foundation-phase1/02-oss.md`; `openapi` → `research/agency-foundation-phase1/03-specs/openapi.yaml`; `schemas` → `research/agency-foundation-phase1/03-specs/schemas/README.md`; `arazzo` → `research/agency-foundation-phase1/03-specs/arazzo.yaml`; `capabilities` → `research/agency-foundation-phase1/04-capabilities.md`; `qualification` → `research/agency-foundation-phase1/05-qualification.md`; `sources` → `research/agency-foundation-phase1/sources/README.md`.
**External-dependency register:** `research/agency-foundation-phase1/external-dependencies.json` — canonical owner of external-contract facts (`sourceRef`, `versionPin`, `retrievedAt`, `capabilityIds`, `status`); `apiDocs[]` and capability rows derive from it.

## 2. Source register (summary; full pins in `provenance.json` `sources[]`)

| Id | Type | Source | Pin / version | Read (UTC) |
|---|---|---|---|---|
| `SRC-01` | source-repo | `cloudflare/cloudflare-os` — https://github.com/cloudflare/cloudflare-os | commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24); older `23385a1…` superseded | 2026-12-28 (notes) |
| `LOCAL-01` | local-doc | `plans/users-groups-agency-plan.md` — owner-approved decisions 9.1–9.12 | owner-approved 2026-12-28; text amended 2026-12-29 (T-803) | 2026-12-29 |
| `LOCAL-02` | local-doc | `docs/USERS_AND_GROUPS.md` | no version field; direction record | 2026-12-29 |
| `LOCAL-03` | local-doc | `docs/ONBOARDING.md` | existing OTP boundary lines 109–125 | 2026-12-29 |
| `LOCAL-04` | local-doc | `spec/account-service-api.json` | OpenAPI 3.1.0; info.version 0.1.0; 16/19/32 | 2026-12-29 |
| `LOCAL-05` | local-doc | `services/account-service/migrations/0001_init.sql` | 8 tables + 8 indexes = 16 statements | 2026-12-29 |
| `LOCAL-06` | local-doc | `docs/APPLICATION_STRUCTURE.md` | approved structure contract | 2026-12-29 |
| `LOCAL-07` | local-doc | `settings/policy.json` | approved sender; masking; retention targets | 2026-12-29 |
| `LOCAL-09` | local-doc | `services/account-service/release-record.json` | securityHold active; cites the audit `docs/audits/security-structure-audit-2026-12-29.md` (the audit file is not registered as a source path because it intentionally contains host paths and secret-file names as audit evidence and is exempt from rewriting/scanning) | 2026-12-29 |
| `LOCAL-10` | local-doc | `research/cloudflare-os-people-sharing.md` | note 2026-12-28; sanitized 2026-12-29 | 2026-12-29 |
| `LOCAL-11` | local-doc | `research/cloudflare-os-plans.md` | note 2026-12-28; sanitized 2026-12-29 | 2026-12-29 |
| `LOCAL-12` | local-doc | `research/cloudflare-os-workshops.md` | note 2026-12-28; sanitized 2026-12-29 | 2026-12-29 |
| `LOCAL-13` | local-doc | `plans/agency-foundation-phase1.plan.md` | amended revision 2, 2026-12-29 | 2026-12-29 |
| `LOCAL-14` | local-doc | `services/account-service/test/api.test.mjs` | 12 tests; node:sqlite; no network | 2026-12-29 |
| `LOCAL-15` | local-doc | `services/account-service/deploy/deploy.test.mjs` | 19 tests | 2026-12-29 |
| `LOCAL-16` | local-doc | `services/account-service/src/index.js` | delivered revision snapshot | 2026-12-29 |
| `LOCAL-17` | local-doc | `services/account-service/VALIDATION.md` | completion validation record | 2026-12-29 |
| `LOCAL-18` | local-doc | `spec/desktop-shell-api.json` | specVersion 1.0.0; observedAt 2026-12-28; DSH 0.4.0-rc.1 | 2026-12-29 |
| `LOCAL-19` | local-doc | `docs/DEVELOPER_API.md` | no doc version; grounded in DSH 0.4.0-rc.1 | 2026-12-29 |
| `LOCAL-20` | local-doc | `docs/reference/ai-os-ui-shell/README.md` | no source version/commit/date (9 files) | 2026-12-29 |
| `LOCAL-21` | local-doc | `docs/AGENCY_INSTRUCTIONS.md` | downstream restatement | 2026-12-29 |
| `LOCAL-22` | local-doc | `settings/cloudflare.json` | non-secret parameter source | 2026-12-29 |
| `LOCAL-23` | local-doc | `package.json` | scripts; no dependencies | 2026-12-29 |
| `LOCAL-24` | local-doc | `plans/README.md` | plan standard 2.0; checklist 1.1 55 items; live-tool caching note | 2026-12-29 |
| `LOCAL-25` | local-doc | `.dsh/skills/planning-runbook/SKILL.md` | adopted 2026-12-29 | 2026-12-29 |
| `LOCAL-26` | local-doc | `.dsh/skills/schema-first/SKILL.md` | adopted 2026-12-29 | 2026-12-29 |
| `LOCAL-27` | local-doc | `spec/plan-manifest.schema.json` | plan standard 2.0; schemaVersion const 2.0 | 2026-12-29 |

## 3. Provenance entries (id → kind → status → source → downstream)

Every schema construct, API operation, decision and constraint in the plan cites one of these ids. Statuses: `VERIFIED` (source read and recorded), `INFERRED` (reasoned implication from a verified source; not a direct provider guarantee), `UNVERIFIED` (named but not pinned/checked; open question required), `MISSING` (no artefact; open question required). Entries that are not `VERIFIED` carry an `openQuestion` resolved in `open-questions.json` with a probe. The full claim text, locator, evidenceRef and downstream pointers are in `provenance.json`.

<!-- PROVENANCE_TABLE_START -->
| Id | Kind | Status | SourceRef | First downstream pointer |
|---|---|---|---|---|
| `DEC-001` | decision | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/user.schema.json` |
| `DEC-002` | decision | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `DEC-003` | decision | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/membership.schema.json` |
| `DEC-004` | decision | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/group.schema.json` |
| `DEC-005` | decision | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/user.schema.json` |
| `DEC-006` | decision | VERIFIED | `LOCAL-01` | `research/agency-foundation-phase1/research.md` |
| `DEC-007` | decision | VERIFIED | `LOCAL-07` | `spec/account-service-api.json` |
| `DEC-008` | decision | VERIFIED | `LOCAL-09` | `research/agency-foundation-phase1/research.md` |
| `DEC-009` | decision | VERIFIED | `LOCAL-16` | `plans/agency-foundation-phase1.plan.md` |
| `DEC-010` | decision | VERIFIED | `LOCAL-07` | `research/agency-foundation-phase1/research.md` |
| `DEC-011` | decision | VERIFIED | `LOCAL-17` | `research/agency-foundation-phase1/research.md` |
| `DEC-012` | decision | VERIFIED | `LOCAL-01` | `research/agency-foundation-phase1/02-oss.md` |
| `DEC-013` | decision | VERIFIED | `LOCAL-04` | `research/agency-foundation-phase1/05-qualification.md` |
| `CON-001` | constraint | INFERRED | `LOCAL-10` | `research/agency-foundation-phase1/research.md` |
| `CON-002` | constraint | INFERRED | `LOCAL-11` | `research/agency-foundation-phase1/research.md` |
| `CON-003` | constraint | INFERRED | `LOCAL-12` | `research/agency-foundation-phase1/research.md` |
| `CON-004` | constraint | INFERRED | `LOCAL-11` | `research/agency-foundation-phase1/research.md` |
| `CON-005` | constraint | VERIFIED | `LOCAL-03` | `research/agency-foundation-phase1/research.md` |
| `CON-006` | constraint | VERIFIED | `LOCAL-09` | `research/agency-foundation-phase1/research.md` |
| `CON-007` | constraint | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `CON-008` | constraint | VERIFIED | `LOCAL-23` | `research/agency-foundation-phase1/05-qualification.md` |
| `CON-009` | constraint | VERIFIED | `LOCAL-24` | `plans/agency-foundation-phase1.plan.md` |
| `CON-010` | constraint | UNVERIFIED | `LOCAL-13` | `research/agency-foundation-phase1/research.md` |
| `CON-011` | constraint | UNVERIFIED | `LOCAL-13` | `research/agency-foundation-phase1/research.md` |
| `CON-012` | constraint | MISSING | `LOCAL-23` | `research/agency-foundation-phase1/03-specs/arazzo.yaml` |
| `CON-013` | constraint | MISSING | `LOCAL-27` | `research/agency-foundation-phase1/research.md` |
| `CON-014` | constraint | VERIFIED | `LOCAL-16` | `plans/agency-foundation-phase1.plan.md` |
| `CAP-001` | capability | VERIFIED | `LOCAL-03` | `research/agency-foundation-phase1/04-capabilities.md` |
| `CAP-002` | capability | UNVERIFIED | `SRC-01` | `research/agency-foundation-phase1/04-capabilities.md` |
| `CAP-003` | capability | UNVERIFIED | `-` | `research/agency-foundation-phase1/04-capabilities.md` |
| `CAP-004` | capability | VERIFIED | `LOCAL-14` | `research/agency-foundation-phase1/04-capabilities.md` |
| `CAP-005` | capability | UNVERIFIED | `LOCAL-17` | `research/agency-foundation-phase1/04-capabilities.md` |
| `CAP-006` | capability | UNVERIFIED | `-` | `research/agency-foundation-phase1/04-capabilities.md` |
| `CAP-007` | capability | UNVERIFIED | `LOCAL-17` | `research/agency-foundation-phase1/04-capabilities.md` |
| `CAP-008` | capability | VERIFIED | `LOCAL-14` | `research/agency-foundation-phase1/04-capabilities.md` |
| `CAP-009` | capability | VERIFIED | `LOCAL-25` | `research/agency-foundation-phase1/04-capabilities.md` |
| `CAP-010` | capability | VERIFIED | `LOCAL-18` | `research/agency-foundation-phase1/04-capabilities.md` |
| `API-HEALTH` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-AUTH-OTP-START` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-AUTH-OTP-VERIFY` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-AUTH-LOGOUT` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-GET-ME` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-LIST-GROUPS` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-CREATE-GROUP` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-GET-GROUP` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-UPDATE-MEMBER-ROLE` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-REMOVE-MEMBER` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-LIST-INVITATIONS` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-CREATE-INVITATION` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-RESEND-INVITATION` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-REVOKE-INVITATION` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-PREVIEW-INVITATION` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-INVITE-OTP-START` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-ACCEPT-INVITATION` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-DECLINE-INVITATION` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `API-INVITE-PAGE` | api | VERIFIED | `LOCAL-04` | `spec/account-service-api.json` |
| `REJ-001` | rejected-option | INFERRED | `LOCAL-10` | `research/agency-foundation-phase1/05-qualification.md` |
| `REJ-002` | rejected-option | VERIFIED | `LOCAL-01` | `research/agency-foundation-phase1/05-qualification.md` |
| `REJ-003` | rejected-option | VERIFIED | `LOCAL-01` | `research/agency-foundation-phase1/05-qualification.md` |
| `REJ-004` | rejected-option | INFERRED | `LOCAL-12` | `research/agency-foundation-phase1/05-qualification.md` |
| `REJ-005` | rejected-option | VERIFIED | `LOCAL-01` | `research/agency-foundation-phase1/05-qualification.md` |
| `REJ-006` | rejected-option | VERIFIED | `LOCAL-13` | `research/agency-foundation-phase1/05-qualification.md` |
| `REJ-007` | rejected-option | VERIFIED | `LOCAL-13` | `research/agency-foundation-phase1/05-qualification.md` |
| `REJ-008` | rejected-option | VERIFIED | `LOCAL-01` | `research/agency-foundation-phase1/research.md` |
| `REJ-009` | rejected-option | VERIFIED | `LOCAL-16` | `research/agency-foundation-phase1/open-questions.json` |
| `REJ-010` | rejected-option | MISSING | `-` | `research/agency-foundation-phase1/03-specs/arazzo.yaml` |
| `REJ-011` | rejected-option | UNVERIFIED | `-` | `research/agency-foundation-phase1/05-qualification.md` |
| `REJ-012` | rejected-option | VERIFIED | `LOCAL-01` | `research/agency-foundation-phase1/02-oss.md` |
| `ENT-USER` | entity | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/user.schema.json` |
| `FLD-USER-ID` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/user.schema.json` |
| `FLD-USER-PHONE` | field | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/user.schema.json` |
| `FLD-USER-EMAIL` | field | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/user.schema.json` |
| `FLD-USER-DISPLAY-NAME` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/user.schema.json` |
| `FLD-USER-PLAN` | field | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/user.schema.json` |
| `FLD-USER-CREATED-AT` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/user.schema.json` |
| `FLD-USER-UPDATED-AT` | field | VERIFIED | `LOCAL-05` | `spec/schemas/agency-foundation-phase1/user.schema.json` |
| `ENT-OTP-START` | entity | VERIFIED | `LOCAL-03` | `spec/schemas/agency-foundation-phase1/otp-start.schema.json` |
| `FLD-OTP-START-ID` | field | VERIFIED | `LOCAL-05` | `spec/schemas/agency-foundation-phase1/otp-start.schema.json` |
| `FLD-OTP-START-PHONE` | field | VERIFIED | `LOCAL-03` | `spec/schemas/agency-foundation-phase1/otp-start.schema.json` |
| `FLD-OTP-START-PURPOSE` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/otp-start.schema.json` |
| `FLD-OTP-START-CREATED-AT` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/otp-start.schema.json` |
| `CON-OTP-STARTS-PHONE-INDEX` | constraint | VERIFIED | `LOCAL-13` | `services/account-service/migrations/0001_init.sql` |
| `ENT-SESSION` | entity | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/session.schema.json` |
| `FLD-SESSION-TOKEN-HASH` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/session.schema.json` |
| `FLD-SESSION-USER-ID` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/session.schema.json` |
| `FLD-SESSION-CREATED-AT` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/session.schema.json` |
| `FLD-SESSION-EXPIRES-AT` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/session.schema.json` |
| `FLD-SESSION-REVOKED-AT` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/session.schema.json` |
| `CON-SESSIONS-USER-INDEX` | constraint | VERIFIED | `LOCAL-13` | `services/account-service/migrations/0001_init.sql` |
| `ENT-GROUP` | entity | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/group.schema.json` |
| `FLD-GROUP-ID` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/group.schema.json` |
| `FLD-GROUP-TYPE` | field | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/group.schema.json` |
| `FLD-GROUP-NAME` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/group.schema.json` |
| `FLD-GROUP-CREATED-BY` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/group.schema.json` |
| `FLD-GROUP-CREATED-AT` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/group.schema.json` |
| `FLD-GROUP-UPDATED-AT` | field | VERIFIED | `LOCAL-05` | `spec/schemas/agency-foundation-phase1/group.schema.json` |
| `ENT-GROUP-MEMBER` | entity | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/membership.schema.json` |
| `FLD-MEMBER-GROUP-ID` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/membership.schema.json` |
| `FLD-MEMBER-USER-ID` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/membership.schema.json` |
| `FLD-MEMBER-ROLE` | field | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/membership.schema.json` |
| `FLD-MEMBER-STATUS` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/membership.schema.json` |
| `FLD-MEMBER-INVITED-BY` | field | VERIFIED | `LOCAL-05` | `spec/schemas/agency-foundation-phase1/membership.schema.json` |
| `FLD-MEMBER-JOINED-AT` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/membership.schema.json` |
| `FLD-MEMBER-UPDATED-AT` | field | VERIFIED | `LOCAL-05` | `spec/schemas/agency-foundation-phase1/membership.schema.json` |
| `CON-GROUP-MEMBERS-PK` | constraint | VERIFIED | `LOCAL-13` | `services/account-service/migrations/0001_init.sql` |
| `CON-GROUP-MEMBERS-USER-INDEX` | constraint | VERIFIED | `LOCAL-04` | `services/account-service/migrations/0001_init.sql` |
| `ENT-MEMBER` | entity | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/member.schema.json` |
| `FLD-MEMBER-MASKED-PHONE` | field | VERIFIED | `LOCAL-07` | `spec/schemas/agency-foundation-phase1/member.schema.json` |
| `FLD-MEMBER-MASKED-EMAIL` | field | VERIFIED | `LOCAL-07` | `spec/schemas/agency-foundation-phase1/member.schema.json` |
| `ENT-GROUP-INVITATION` | entity | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-ID` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-GROUP-ID` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-INVITER-ID` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-CHANNEL` | field | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-TARGET-PHONE` | field | VERIFIED | `LOCAL-01` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-TARGET-EMAIL` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-ROLE` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-TOKEN-HASH` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-EXPIRES-AT` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-STATUS` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-ACCEPTED-BY` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-ACCEPTED-AT` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-CREATED-AT` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-LAST-SENT-AT` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `FLD-INVITATION-SEND-COUNT` | field | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/invitation.schema.json` |
| `CON-INVITATIONS-PENDING-PARTIAL-UNIQUE` | constraint | VERIFIED | `LOCAL-13` | `services/account-service/migrations/0001_init.sql` |
| `CON-INVITATIONS-GROUP-INDEX` | constraint | VERIFIED | `LOCAL-04` | `services/account-service/migrations/0001_init.sql` |
| `CON-INVITATIONS-EXPIRES-INDEX` | constraint | VERIFIED | `LOCAL-13` | `services/account-service/migrations/0001_init.sql` |
| `ENT-INVITATION-PREVIEW` | entity | VERIFIED | `LOCAL-04` | `spec/schemas/agency-foundation-phase1/invitation-preview.schema.json` |
| `FLD-PREVIEW-MASKED-PHONE` | field | VERIFIED | `LOCAL-07` | `spec/schemas/agency-foundation-phase1/invitation-preview.schema.json` |
| `FLD-PREVIEW-MASKED-EMAIL` | field | VERIFIED | `LOCAL-07` | `spec/schemas/agency-foundation-phase1/invitation-preview.schema.json` |
| `ENT-GROUP-EVENT` | entity | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/group-event.schema.json` |
| `FLD-GROUP-EVENT-ID` | field | VERIFIED | `LOCAL-05` | `spec/schemas/agency-foundation-phase1/group-event.schema.json` |
| `FLD-GROUP-EVENT-GROUP-ID` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/group-event.schema.json` |
| `FLD-GROUP-EVENT-ACTOR-ID` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/group-event.schema.json` |
| `FLD-GROUP-EVENT-EVENT` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/group-event.schema.json` |
| `FLD-GROUP-EVENT-TARGET-USER-ID` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/group-event.schema.json` |
| `FLD-GROUP-EVENT-DETAIL` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/group-event.schema.json` |
| `FLD-GROUP-EVENT-AT` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/group-event.schema.json` |
| `CON-GROUP-EVENTS-GROUP-INDEX` | constraint | VERIFIED | `LOCAL-13` | `services/account-service/migrations/0001_init.sql` |
| `ENT-INVITATION-EVENT` | entity | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/invitation-event.schema.json` |
| `FLD-INV-EVENT-ID` | field | VERIFIED | `LOCAL-05` | `spec/schemas/agency-foundation-phase1/invitation-event.schema.json` |
| `FLD-INV-EVENT-INVITATION-ID` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/invitation-event.schema.json` |
| `FLD-INV-EVENT-GROUP-ID` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/invitation-event.schema.json` |
| `FLD-INV-EVENT-ACTOR-ID` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/invitation-event.schema.json` |
| `FLD-INV-EVENT-EVENT` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/invitation-event.schema.json` |
| `FLD-INV-EVENT-AT` | field | VERIFIED | `LOCAL-13` | `spec/schemas/agency-foundation-phase1/invitation-event.schema.json` |
| `CON-INVITATION-EVENTS-INVITATION-INDEX` | constraint | VERIFIED | `LOCAL-13` | `services/account-service/migrations/0001_init.sql` |
<!-- PROVENANCE_TABLE_END -->

## 4. Schema derivation map (summary)

| Entity | Authoritative JSON Schema | OpenAPI component | Tables | Provenance ids |
|---|---|---|---|---|
| User | `spec/schemas/agency-foundation-phase1/user.schema.json` | `#/components/schemas/User` | `users` | `ENT-USER`, `FLD-USER-*`, `DEC-001`, `DEC-005` |
| Group | `spec/schemas/agency-foundation-phase1/group.schema.json` | `#/components/schemas/GroupSummary` | `groups`, `group_members` | `ENT-GROUP`, `DEC-004`, `FLD-GROUP-*`, `FLD-MEMBER-*`, `CON-GROUP-MEMBERS-PK` |
| Membership | `spec/schemas/agency-foundation-phase1/membership.schema.json` | `#/components/schemas/Membership` | `group_members` | `ENT-GROUP-MEMBER`, `FLD-MEMBER-*`, `CON-GROUP-MEMBERS-PK` |
| Member | `spec/schemas/agency-foundation-phase1/member.schema.json` | `#/components/schemas/Member` | `group_members`, `users` | `ENT-MEMBER`, `FLD-MEMBER-*`, `FLD-USER-DISPLAY-NAME`, `DEC-010` |
| Invitation | `spec/schemas/agency-foundation-phase1/invitation.schema.json` | `#/components/schemas/Invitation` | `group_invitations` | `ENT-GROUP-INVITATION`, `DEC-002`, `FLD-INVITATION-*`, `CON-INVITATIONS-PENDING-PARTIAL-UNIQUE` |
| InvitationPreview | `spec/schemas/agency-foundation-phase1/invitation-preview.schema.json` | `#/components/schemas/InvitationPreview` | `group_invitations` | `ENT-INVITATION-PREVIEW`, `CON-007`, `DEC-002`, `FLD-PREVIEW-MASKED-*` |
| OtpStart | `spec/schemas/agency-foundation-phase1/otp-start.schema.json` | none — internal | `otp_starts` | `ENT-OTP-START`, `FLD-OTP-START-*`, `CON-OTP-STARTS-PHONE-INDEX` |
| Session | `spec/schemas/agency-foundation-phase1/session.schema.json` | none — internal | `sessions` | `ENT-SESSION`, `FLD-SESSION-*`, `CON-SESSIONS-USER-INDEX` |
| GroupEvent | `spec/schemas/agency-foundation-phase1/group-event.schema.json` | none — internal | `group_events` | `ENT-GROUP-EVENT`, `FLD-GROUP-EVENT-*`, `CON-GROUP-EVENTS-GROUP-INDEX` |
| InvitationEvent | `spec/schemas/agency-foundation-phase1/invitation-event.schema.json` | none — internal | `invitation_events` | `ENT-INVITATION-EVENT`, `FLD-INV-EVENT-*`, `CON-INVITATION-EVENTS-INVITATION-INDEX` |

Full table/column/constraint crosswalk: `spec/schemas/agency-foundation-phase1/JUSTIFICATION.md`; derivation detail: `research/agency-foundation-phase1/03-specs/schemas/README.md`. Migration: `services/account-service/migrations/0001_init.sql`; rollback: `services/account-service/migrations/0001_init.rollback.sql`; engine evidence: `spec/schemas/agency-foundation-phase1/README.md` and plan §27.

## 5. Capability summary

`CAP-001` existing signup-Worker OTP routes (VERIFIED) · `CAP-002` Twilio Verify payload contract (UNVERIFIED, `OQ-…-05`) · `CAP-003` SendGrid 202 semantics (UNVERIFIED, `OQ-…-06`) · `CAP-004` node:sqlite executes/enforces the schema (VERIFIED) · `CAP-005` production D1 dialect parity (UNVERIFIED, `OQ-…-03`) · `CAP-006` Cloudflare Workers runtime/bindings docs (UNVERIFIED, `OQ-…-02`) · `CAP-007` Cloudflare API D1 endpoints/quirk (UNVERIFIED, `OQ-…-04`) · `CAP-008` hosted page CSP/textContent (VERIFIED) · `CAP-009` adopted repo skills exist with matching frontmatter (VERIFIED) · `CAP-010` local Harness/desktop docs exist with stated grounding, not relied on by Phase 1 (VERIFIED existence only). Full table: `research/agency-foundation-phase1/04-capabilities.md`.

## 6. Prior-art constraints relied on (INFERRED from the pinned notes)

`CON-001` Cloudflare OS has no stored named groups and no invitation flow; share links are not invitations; roles build/use; revoke at next check (`research/cloudflare-os-people-sharing.md`) · `CON-002` ownership invariants from `context-collection-sharing.md` (`research/cloudflare-os-plans.md`) · `CON-003` "Workshop" is the app name; real model User → Workspace → Gadget; no transfer RPC (`research/cloudflare-os-workshops.md`) · `CON-004` `plans/` = 36 markdown files at mixed maturity, as reported at commit f348329. Upstream re-verification is `OQ-agency-foundation-phase1-01`; these entries are labelled `INFERRED` and are **not** provider guarantees. Adopted as design input only; no code copied.

## 7. Pinned API docs

The single pinned list is the manifest top-level `apiDocs[]` (contract + external entries). Summary:

| Doc | Kind | Pin | Local | Status |
|---|---|---|---|---|
| AI OS Account Service API — `spec/account-service-api.json` | contract | OpenAPI 3.1.0; info.version 0.1.0; 16 paths / 19 operations / 32 schemas | authoritative file | VERIFIED (parsed; route coverage test B-01) |
| AI OS Desktop (Native) Developer API Contract — `spec/desktop-shell-api.json` | contract | specVersion 1.0.0; observedAt 2026-12-28; DSH 0.4.0-rc.1; bundle 0.1.0; not OpenAPI; **not relied on by Phase 1** | authoritative file | VERIFIED existence/pin |
| AI OS Desktop app descriptor JSON Schema — `spec/desktop-app-manifest.schema.json` | contract | no version field; **not relied on by Phase 1** | authoritative file | UNVERIFIED pin |
| Cloudflare Workers documentation — https://developers.cloudflare.com/workers/ | external | `unversioned` — not fetched | `research/agency-foundation-phase1/pinned/cloudflare-workers.md` | UNVERIFIED (`OQ-…-02`) |
| Cloudflare D1 documentation — https://developers.cloudflare.com/d1/ | external | `unversioned` — not fetched | `research/agency-foundation-phase1/pinned/cloudflare-d1.md` | UNVERIFIED (`OQ-…-03`) |
| Cloudflare API — D1 — https://developers.cloudflare.com/api/resources/d1/ | external | `unversioned` — not fetched | `research/agency-foundation-phase1/pinned/cloudflare-api-d1.md` | UNVERIFIED (`OQ-…-04`) |
| Twilio Verify API — https://www.twilio.com/docs/verify/api | external | `unversioned` — not fetched | `research/agency-foundation-phase1/pinned/twilio-verify.md` | UNVERIFIED (`OQ-…-05`) |
| Twilio SendGrid v3 Mail Send — https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send | external | `unversioned` — not fetched | `research/agency-foundation-phase1/pinned/sendgrid-mail-send.md` | UNVERIFIED (`OQ-…-06`) |
| Existing phone-OTP / local-preview onboarding boundary — `docs/ONBOARDING.md` | external (repo doc) | existing OTP boundary lines 109–125 | `docs/ONBOARDING.md` | VERIFIED (read) |
| Developer API guide — `docs/DEVELOPER_API.md` | external (repo doc) | no document version; grounded in DSH 0.4.0-rc.1; **not relied on by Phase 1** | `docs/DEVELOPER_API.md` | UNVERIFIED pin |
| Preserved AI OS UI Shell reference — `docs/reference/ai-os-ui-shell/README.md` | external (repo doc) | no source version/commit/date; **not relied on by Phase 1** | `docs/reference/ai-os-ui-shell/README.md` | UNVERIFIED (`OQ-…-10`) |

## 8. Open questions

20 open questions `OQ-agency-foundation-phase1-01` … `-20` are listed with question, probe, owner, blocking flag and resolved-entry mapping in `research/agency-foundation-phase1/open-questions.json`. Highlights: `-01` upstream Cloudflare OS re-check; `-02`..`-06` external doc pins; `-03` D1 dialect parity; `-07`/`-08` live D1/Worker state; `-11` landscape MISSING; `-12` Arazzo MISSING; `-13` independent documentation/schema gates MISSING (blocking); `-14` JSON Schema semantic validator MISSING; `-15` no live provider call (blocking on owner go-ahead); `-16` accept-drift leftover-user risk (no code change, D-11); `-17` live checklist 1.1/55 served after the 2026-12-29 UTC DSH Host restart (resolved; 43 at start is historical; round-1 review recorded fail with 5 blockers; round 2 pending); `-18` no local git commit (SHA-256 pins used); `-19` retention purge not implemented; `-20` vault and credential entry complete (`vaultReady: true`; both refs configured; metadata only; owner entry completed 2026-12-29), with deployment readiness still open (blocking: approved host wrapper/runner run, approved D1 host route, remaining AUD-02 sweep/retirement, rotation, profile-link relocation; direct-shell dry-run remains NOT READY exit 2 by design).

## 9. Hold and readiness

The delivered Phase 1 revision is **deployed and live-verified** (recorded history in `services/account-service/VALIDATION.md`) and remains under an **active security hold** (`services/account-service/release-record.json` `securityHold.status: "active"`; audit `docs/audits/security-structure-audit-2026-12-29.md`). Acceptance task T-792 must not be accepted as done; remediation task T-800 is in progress and not complete. Vault/credential state (read-only metadata, re-checked 2026-12-29 ~08:40 UTC): the vault is initialized (`vault/watchdog-schema.json` present, 768 B, written 2026-12-29 07:05:47 UTC; `vault_status` ok:true, schemaDigest `2b20d825ccb55622906b03604733cd8dfdeaf836a6fcc10c6812cb3d5bc15b06`, roles `coder`/`planner`/`researcher`/`watchdog`, audit `n=3`); the owner has entered/confirmed **both** required credential refs in the Host credential seam — `CLOUDFLARE_API_TOKEN` configured=true (source=file) and `CLOUDFLARE_ACCOUNT_ID` configured=true (source=file); masked values are not recorded; `deploymentAccess.vaultReady` is now `true` (owner entry completed 2026-12-29). A direct-shell deploy `--dry-run` still reports `Vault readiness: READY` / `Overall readiness: NOT READY` and exits `2` because the refs are present in the credential seam but not in the process environment; the approved host wrapper/runner is the sole injector for a run; the Watchdog runner/Cloudflare adapter are inactive and the approved D1 host route is pending; `--apply` remains blocked by the hold. `npm run security:gate` reports 0 workspace-blocking and 14 owner/host-blocked findings (all OUT-OF-TREE-LINK profile link edges); strict `npm run security:check` exits 1 on those 14 owner/host items. The in-repo generated extension config was disposed (`docs/audits/disposal-record-2026-12-29.md`) and the scanner now covers `extensions/` and `sidecar/`. The research bundle and amended plan neither remediate nor lift the hold.

## 10. Scope and rejected options (summary)

Adopted: phone-only identity (decision 9.5B), invitation hygiene (pending not membership, token+OTP, single-use, 7-day expiry, hash-only), roles owner/admin/customer with co-owners and last-owner protection, Agency-only vocabulary, Free start plan, no sharing/public links in v1. Rejected options with reasons: `REJ-001` Cloudflare OS share links / one-step redemption · `REJ-002` email-first identity · `REJ-003` IdP-synced groups (deferred) · `REJ-004` Cloudflare OS Workshop/Workspace as our entity · `REJ-005` reusable/unbounded invite links · `REJ-006` plaintext OTP/token storage · `REJ-007` Durable Objects/Dynamic Workers/RPC · `REJ-008` sharing grants/public links/view-only/admin console in v1 · `REJ-009` moving user creation into the accept batch in this amendment (D-11) · `REJ-010` hand-authored Arazzo without validator · `REJ-011` invented external doc pins · `REJ-012` copying Cloudflare OS code. Full reasoning: `research/agency-foundation-phase1/05-qualification.md`.

## 11. Evidence index

- This session's executed commands and real outputs for every cited command/path/count: `plans/agency-foundation-phase1.plan.md` §27 (citation verification appendix).
- Plan-standard and gate: `docs/PLAN_STANDARD.md`, `plans/README.md`, `spec/plan-manifest.schema.json`, `scripts/plan-gate.mjs`.
- Contract: `spec/account-service-api.json`; schemas: `spec/schemas/agency-foundation-phase1/`; migration + rollback: `services/account-service/migrations/`.
- Delivered service evidence: `services/account-service/VALIDATION.md`, `services/account-service/deployment-result.json`, `services/account-service/release-record.json`, `.review/` (historical results only — **not** hand-edited). Round-1 independent review of the amended plan (revision 2, live checklist 1.1/55) recorded decision fail with 5 blockers at `.review/gate-result-agency-foundation-plan-v2-round1.json`; revision 3 repairs them and round 2 is pending at `.review/gate-result-agency-foundation-plan-v2.json`.
- Prior-art notes (sanitized in place 2026-12-29; 9 host-path mentions replaced by repository URL + commit; 0 remain): `research/cloudflare-os-people-sharing.md`, `research/cloudflare-os-plans.md`, `research/cloudflare-os-workshops.md`.
- Owner decisions: `plans/users-groups-agency-plan.md`; approved plan-standard decisions: `docs/plan-redefinition/06-approved-decisions.md` (T-803 / G-182 / T-802).

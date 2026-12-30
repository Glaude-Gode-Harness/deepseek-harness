# Status / scope parity audit — 2026-12-29

**Owner correction:** 2026-12-29 (America/Los_Angeles) / 2026-12-30 UTC.
**Trigger:** finding **F-GROUPS-STATUS-001**.
**Scope:** all `docs/**/*.md` plus `README.md` in this workspace (40 files). Search terms: `not implemented`, `not in scope`, `not included`, `not approved`, `no group(s)`, `no invitation`, `no hosted`, `not available`, `not yet implemented`, `does not implement`.

## Authority

- [plans/users-groups-agency-plan.md](../../plans/users-groups-agency-plan.md) — **approved by owner Jason on 2026-12-28**: Option B staged; decisions 9.1–9.4, 9.5B, 9.6–9.12. Agency is a membership container and share principal; roadmap hosted account service → desktop Groups → share-to-group.
- [plans/agency-foundation-phase1.plan.md](../../plans/agency-foundation-phase1.plan.md) — Phase 1 hosted account-service history: built/deployed, under T-800 security hold, not accepted; desktop Groups UI and agent tools were outside that Phase 1 slice.
- [services/account-service/release-record.json](../../services/account-service/release-record.json) and [services/account-service/src/index.js](../../services/account-service/src/index.js) — hosted Agency groups/memberships authority, under hold.

## Findings

| Finding | File / old wording | Authority contradiction | Disposition |
| --- | --- | --- | --- |
| **F-GROUPS-STATUS-001** | `docs/USERS_AND_GROUPS.md` status said “Design direction — not implemented” / no groups in this bundle; `README.md` repeated “Not implemented.” | `plans/users-groups-agency-plan.md` approved 2026-12-28, decisions 9.1–9.12 approves Agency groups as a membership container/share principal and puts desktop Groups on the roadmap. `docs/AGENCY_INSTRUCTIONS.md` says only that the Phase 1 hosted slice did not include desktop Groups UI or agent tools — not that groups were rejected. | Corrected. Both docs now carry: “Current implementation status only. Approved scope: see users-groups-agency-plan.md (approved 2026-12-28, decisions 9.1–9.12). Agency groups are approved; this bundle currently does not implement them.” Followed by the local-preview prototype note and verification reference. Knowledge record K-758. |
| **F-GROUPS-STATUS-002** | `docs/AGENCY_INSTRUCTIONS.md:31` said “No hosted users/groups/memberships/invitations/accept page exists yet.” | Contradicted by the delivered Phase 1 account-service history (`plans/agency-foundation-phase1.plan.md`, `services/account-service/release-record.json`, `services/account-service/src/index.js`), which has hosted users/Agency groups/memberships/invitations and is deployed under the T-800 hold/not accepted. | Corrected to a labeled pre-build status note with the Phase 1 plan/release record and approved-scope reference. |

## Reviewed — no authority contradiction

| Location / class | Wording | Disposition |
| --- | --- | --- |
| `docs/ai-os-desktop-ui-flow.md:3` | “DOCUMENTED FOR LATER — per the owner … Not implemented in the current pass.” | Labeled `Status note only — not scope authority.`; deferred owner UI direction (G-183/T-814), not a rejection of an approved capability. |
| `docs/WATCHDOG.md` section 5 | “Not implemented yet” implementation-gap list. | Added status-note label; lists current gaps, does not bound approved scope. |
| `docs/ONBOARDING.md` | Paid “not available in this slice”; hosted DSH web profile not implemented; local preview web profile is a surface filter. | Added document-level status-note label. No owner-approved decision record approves a separately hosted paid web profile; these are implementation status notes. |
| `docs/DEVELOPER_API.md` | Separately hosted paid web profile not implemented; local preview surface does not replace deliverables system. | Added document-level status-note label. Status/deliverables architecture descriptions, not owner scope decisions. |
| `README.md` paid hosted web-profile note | Fully isolated web profile not implemented. | Labeled `Status note only — not scope authority.` No decision record approves the hosted paid web profile yet. |
| `docs/PROJECT_UPDATES.md`, `docs/updates/*.md` | “planned — NOT IMPLEMENTED” artifact-state definitions and planned items. | Added state-definition label. Update-artifact states report delivery, not scope authority. |
| `docs/PLAN_STANDARD.md` | “not approved as written”, review verdicts. | Process verdict language, not feature scope. No change. |
| `docs/plan-redefinition/*.md` | Drafts quoting old “no groups” text and stale metadata. | Historical planning drafts/analysis, not live status documents. No change; live correction is in `docs/USERS_AND_GROUPS.md` and `README.md`. |
| `docs/reviews/unity-wheeliecity-runbook-review.md` | Cinemachine technical wording. | Technical review finding, not product scope. No change. |
| `docs/audits/security-structure-audit-2026-12-29.md` | Credential ref not available; remediation notes. | Technical audit status, not product scope. No change. |
| `docs/USERS_AND_GROUPS.md:162` | “no group data without a valid token” API privacy rule. | Normative privacy rule, not a status claim. No change. |
| `docs/AGENCY_INSTRUCTIONS.md:22` | “This slice does not implement the desktop Groups UI or agent tools.” | Delivery boundary for the Phase 1 hosted slice, matched by `plans/agency-foundation-phase1.plan.md`; approved scope remains the options plan. No contradiction. |

## Verification of local typed groups implementation (not a scope claim)

The earlier “finishing typed Agency and Agents groups now” was an implementation claim and is verified separately:

- **Storage/schema:** `lib/profiles.js` validates `groups[]` with `type: "agency" | "agents"`, `ownerUserId`, timestamps/creator; account `memberships[]` carry `groupId`, role `owner|admin|customer`, status `active|suspended`; ledger enforces at least one active owner and the group owner remains an active owner.
- **Host route:** `index.js` exposes admin-only `create_group`, `set_group_member`, `remove_group_member`, `delete_group` through the existing profile route; snapshot returns groups only to an active admin.
- **Client UI:** `client.js` User Manager has New group with Agency/Agents selector, group rows with type/member roles, and per-user Add to group / role select / Remove controls.
- **Tests:** `node --test test/platform-accounts.test.mjs` — **13/13 pass** (includes typed group create, Agents type, membership roles, owner preservation, non-admin denial, admin-only reset/no bootstrap escalation, disabled-group-owner rejection, and parallel OTP attempt cap); `node scripts/verify.mjs` — **PASS**; `npm run check` — **exit 0** (30 profile/account tests, 50 game tests, security gate PASS; plan gate validates 5 plans).
- **Live UI:** User Manager opened; New group form visible; Group type selector changed from **Agency** to **Agents** live. No group/user was created; live ledger still revision 4 with David only, 0 groups.
- **Independent re-review:** security reviewer — no remaining BLOCKER or IMPORTANT; UI reviewer — no remaining BLOCKER or IMPORTANT. Fixes verified: admin-only reset/no bootstrap, disabled group-owner rejection, parallel OTP attempt cap, fail-closed admin controls, protected owner row, delete confirmation, action-specific notices, search clear after create, web-surface Agents switcher hidden.

Scope boundary: this verifies a **local-preview prototype** in `aios_profiles`. It does not verify or claim hosted membership sync, cross-device invitations, share-to-group, agent tools, or the approved hosted Agency authority. The hosted account-service is under the T-800 security hold/not accepted.

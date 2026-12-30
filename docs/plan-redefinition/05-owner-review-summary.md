# Owner review package — redefining "plan"

**Status:** DRAFTS COMPLETE — awaiting owner review. No live plan, standard, schema, gate, checklist, skill, plugin or setting was changed.
**Date:** 2026-12-29 UTC (2026-12-28 America/Los_Angeles)
**Board:** P-27 / goal G-182 / task T-802 (this phase)
**Author / coordinator:** lead; drafts produced by four subagents (`plan-definition-agent`, `research-schema-agent`, `enforcement-agent`, `plan-amendment-agent`).

---

## 1. What is in this package

| File | Lines | What it is |
|---|---:|---|
| [00-quick-plan.md](00-quick-plan.md) | 132 | The quick plan: why, the holes, the proposed definition, the workstreams, guardrails, owner checkpoints and the short decision list. |
| [01-plan-definition-and-template.draft.md](01-plan-definition-and-template.draft.md) | 452 | Normative definition of a plan + what is NOT a plan; profiles (implementation/options/instruction); 12 required artifacts matrix; role/independence/revision rules; proposed rewrite of `plans/README.md`; open decisions. Carries marked D16 pending-decision notes; §4.3/§7 remain the WS3 pre-02 fallback until the owner picks. |
| [plan-template.draft.md](plan-template.draft.md) | 507 | Fill-in plan template with headings, tables, four Mermaid placeholders, manifest checklist and pre-submission self-check. Shape note pending D16; currently on WS3 pre-02 shapes. |
| [02-research-and-schema-provenance.draft.md](02-research-and-schema-provenance.draft.md) | 804 | Research bundle + provenance pointer standard; schema-first sequence and gates; pinned API/Harness docs and capability verification; proposed manifest blocks and layout; honest assessment of what Phase 1 has/misses; handoff checklist items. |
| [03-enforcement-amendments.draft.md](03-enforcement-amendments.draft.md) | 1,683 | Draft amendments to `spec/plan-manifest.schema.json` (schemaVersion 2.0), `scripts/plan-gate.mjs` checks + negative tests, review-gate checklist (12 new blockers `REP-018`–`REP-029` in `repository_engineering_rule`, no new bucket), plan-review and completed-work-review skill text, how to make the canonical runbooks/skills loaded by agents; gap matrix; adoption sequence; 16 decisions. Includes a WS2 reconciliation section (§1.5). |
| [04-amendment-agency-foundation-plan.draft.md](04-amendment-agency-foundation-plan.draft.md) | 879 | Draft amendments to the Phase 1 plan + manifest: 12 amendment items (AM-01…AM-12), 5 Mermaid diagrams (context, create/invite, OTP+atomic accept, invitation state machine, roles/last-owner), module map + requirement trace, research/provenance draft, schema gaps, behaviour matrix, journey map, task cards, citation appendix with executed rows and UNVERIFIED rows, manifest draft. |
| [04-amendment-users-groups-plan.draft.md](04-amendment-users-groups-plan.draft.md) | 230 | Options plan: reduced-profile recommendation, 7 amendments (research pointers, decision-logic diagram, pinned references, status-header correction, citation appendix, skills, serving-slice labels) and a light manifest section. |

Suggested reading order: **00 → 01 §2/§4/§7 → 02 §0/§1/§2/§4/§7 → 03 §0/§1.4–1.5/§4/§7/§8 → 04 §1/§5/§14; then this summary.** The template is a reference, not required reading for the first pass.

---

## 2. Verified findings from drafting (facts, not proposals)

These came out of inspecting the real files, not from assumptions:

1. **No research bundle exists.** `research/` contains three Cloudflare OS notes (dated 2026-12-28, pinned to `cloudflare/cloudflare-os@f348329…`; older `23385a1…` declared superseded) but no `research/<slice>/research.md` index and none of the required bundle artifacts (landscape, OSS, OpenAPI, JSON schemas, Arazzo, capabilities, qualification, provenance register, open questions). The existing notes contain **9 host-path mentions** that must be sanitized before being moved into a bundle.
2. **Nothing is pinned.** Phase 1's manifest `apiDocs` lists Cloudflare Workers/D1, Twilio Verify and SendGrid with title + URL only — no version, commit, read date or section; no capability table. Under the proposed rules they are UNVERIFIED.
3. **The contract exists; its derivation does not.** `spec/account-service-api.json` is OpenAPI 3.1.0 v0.1.0, 16 paths / 19 operations / 32 schemas / 13 error responses — but contains no provenance annotations, no per-entity JSON Schema, and no Arazzo. Its `info.description` ("Not yet implemented") and `servers[0].description` ("not yet deployed") are stale against the deployed service.
4. **The migration has no justification or rollback.** `services/account-service/migrations/0001_init.sql` = 8 tables + 8 indexes (16 statements); there is no rollback file and no schema-gate record tying columns/constraints to research. The plan's §5 SQL block has 15 statements (missing `idx_group_invitations_expires`) relative to the migration.
5. **The plan text and code disagree on accept atomicity (REQ-023 drift).** The plan says user creation is inside the atomic accept batch; the code calls `ensureUserForAccept` before the batch. A failed/racing accept can leave a user row with no membership or session. Draft 04 flags this as an owner decision: amend the plan wording or change the code after the security hold.
6. **Stale counts/status.** Live `review_gate_contract` has **43 items**, but the plan, manifest and VALIDATION still say 39. The recorded Phase 1 plan/completed gate results (32 checks each) omit the new SEC-007/008 and REP-016/017 blockers and now fail strict re-check. The plan is deployed and under the T-792 security hold; the draft never claims remediation or acceptance is complete.
7. **Harness docs exist locally but are unpinned/unlisted in plans.** `spec/desktop-shell-api.json` (specVersion 1.0.0, grounding observed 2026-12-28, DSH 0.4.0-rc.1, bundle 0.1.0; not OpenAPI), `docs/DEVELOPER_API.md`, the two app/UI manifest schemas, and `docs/reference/ai-os-ui-shell/*` all exist; none appears in any plan's `apiDocs`.
8. **Schema-first tooling gap.** No repo dependencies or JSON Schema/OpenAPI/Arazzo validators are installed; the draft proposes `node:sqlite` as the real engine proof plus an optional Wrangler D1 execute step, and records the D1-parity limitation; one-off validators only if recorded.
9. **Live gates still pass.** After the drafts were written: `npm run check` exit 0; `npm run security:gate` PASS with 0 workspace-blocking findings and 15 owner/host-blocked findings (the same 14 profile link edges + uninitialized vault); no draft contains a drive-letter absolute path or secret-file reference.

---

## 3. What the four drafts agree on

- **Definition:** a plan is an evidence-linked, buildable specification package (not prose), with the 12 required artifacts: research + provenance; schema-first data contracts; logic/how-it-works with diagrams; detailed file structure/module map + parameter/credential source; pinned API docs (incl. Harness); machine-readable interfaces; behaviour specs + acceptance tests/commands; journey map; skills resolution; task cards + completion gates; validation/completion + citation verification appendix; independent plan review under an amended checklist.
- **Manifest:** `schemaVersion "2.0"`; required for implementation plans alongside T-800's three blocks: `research`, `schemas` (or WS2's richer `schemaRefs`), `design`, `behaviourSpecs`, `journeyMap`, `skills`, `taskGates`, `citationAppendix`, `relatedBoard`; pinned `apiDocs`. Old 1.0 manifests fail closed and must be amended.
- **Gate:** dependency-free plan-gate checks; document/schema gates; every cited command/path/count executed and recorded (citation appendix); negative tests for missing/drifted artifacts; no code until the plan gate passes.
- **Review gate:** no new bucket — 12 new blockers `REP-018`–`REP-029` in `repository_engineering_rule` (9 apply to both plan and completed work; `REP-019/024/029` plan-only); `checklist.json` schema_version 1.1; changes to the plan-review and completed-work-review skills; plugin version 1.3.0; `gate-result.schema.json`, roster and gate engine unchanged.
- **Profiles:** implementation = full standard; options/decision = reduced MUST set; instruction = lightest.
- **Names:** no top-level `roles[]` (identities stay in plan §15 and review records; `planReview.reviewerIdentity`). Citation appendix is an h3 accepted by the gate's `^#{1,4}` heading regexes. Diagrams: hybrid — Mermaid fenced block with `%% D-n` marker or `.mmd`/`.mermaid`/`.md` file.

---

## 4. Conflicts to reconcile / owner decisions

These are the points where the drafts are deliberately alternatives rather than one answer. My recommendation is in bold where I have one; none is adopted until you decide.

| # | Question | Positions in drafts | Lead note |
|---|---|---|---|
| D-1 | Research/schema/pinned-API block shape | WS2 is richer: `research{index, provenance, openQuestions, gates}`, 11 artifacts with conditional applicability, provenance IDs `CON-/DEC-/CAP-/ENT-/FLD-/API-/REJ-`, `schemaRefs{entities, migrations, schemaGate}`, separate `pinnedApiDocs[]`. WS3 originally had simpler `research/schemas/design/apiDocs`. WS3 §1.5 now recommends adopting WS2's substantive shapes and folding them into its schema, while keeping WS3's checklist IDs, 2.0, no new bucket. WS1 aligned to WS3's names before WS2 landed and has added marked pending-decision notes (D16) instead of mixing shape sets. | **Adopt WS2's substantive research/schemaRefs shapes, folded into WS3's schema; keep WS3's IDs and checklist range; one reconciliation pass before adoption.** |
| D-2 | Where authoritative entity JSON Schemas live | WS1: `spec/schemas/<slice>/`; WS2: research bundle's `03-specs/schemas/*.json` are research artifacts too | **Research bundle carries research-derived specs; authoritative implementation schemas under `spec/schemas/<slice>/`; manifest `schemaRefs` points to authoritative and cross-references the research copy.** |
| D-3 | Pinned API docs: separate `pinnedApiDocs[]` or folded into `apiDocs[]` | WS2 recommends separate; WS3 folds `kind/versionPin/commit/localPath/retrievedAt/capabilities` into top-level `apiDocs` (≥1 `contract`) | **One pinned `apiDocs[]` list (WS3 shape) to avoid two lists to keep in sync; the report can carry the equivalent `pinnedApiDocs` view if desired.** |
| D-4 | Research artifact count/bundle | WS1 lists 7; WS2 lists 11 (adds provenance register, open questions, `sources/`, etc., conditional applicability) | **Adopt WS2's 11-artifact bundle with conditional applicability** (e.g. Arazzo only when workflows exist), so the quick plan's 7 become the minimum subset. |
| D-5 | Research location/naming | `research/<slice>/` (WS1/WS2/WS4 agree in principle); shared vs separate index for the options plan is open (WS4) | **Per-slice `research/<slice>/`; options plan gets its own reduced bundle or explicit shared pointer — your choice.** |
| D-6 | Checklist: new bucket vs existing | WS2 proposed 7 items REP-018–024; WS3 proposes 12 items REP-018–029 in `repository_engineering_rule`, no new bucket | **Adopt WS3's 12 items in the existing bucket** (no schema/roster/engine change); fold WS2's clauses into them. |
| D-7 | `schemaVersion` | 2.0 single const; old 1.0 fails closed | **Accept 2.0.** |
| D-8 | Canonical runbooks/skills availability | WS3 recommends pinned adapted copies of `planning-runbook` and `schema-first` in repo `.dsh/skills/` + reference from plan-review + resolution in manifest; alternatives: reference-only, plugin registerSkills, `pm_skills` only, board gate | **Adopt copied, pinned, adapted skills in repo `.dsh/skills/` and reference them from the plan-review skill; owner confirms copy policy.** |
| D-9 | Diagram mode | WS1/WS3 hybrid (Mermaid fenced block with `%% D-n` or file); Mermaid-only was a WS1 decision note | **Hybrid accepted; Mermaid required format.** |
| D-10 | Options plan profile | WS1/WS4: reduced profile + status-header correction (U-04) + light manifest | **Accept reduced profile; review U-04 status wording in 04-users-groups.** |
| D-11 | REQ-023 drift | Plan says user creation in atomic batch; code does `ensureUserForAccept` before batch | **Owner decision: amend the plan wording, or fix code after the security hold. Do not leave contradictory.** |
| D-12 | Template home | `plans/` treats every `*.md` except README and policy-review as a plan requiring a manifest; WS1 proposes `docs/templates/plan-template.md` | **Accept `docs/templates/` (outside `plans/`).** |
| D-13 | Existing plans under the new gate | WS1 D13: no grandfathering; existing plans amended (WS4) or marked | **Accept — old plans must be amended; recorded old gate results must be regenerated, never hand-edited.** |
| D-14 | Citation appendix scope/sampling | Every cited command/path/count executed (WS1/WS3) vs reviewer samples a subset (WS4) | **Both: author executes every cited claim; reviewer re-runs a sample + rejects missing appendix (canonical PL-9).** |
| D-15 | Stale facts to fix in the same pass | spec description "Not yet implemented"/"not yet deployed"; plan/manifest/VALIDATION "39" → 43; plan §5 SQL 15 vs migration 16 statements; research notes host-path mentions; unpinned external docs; missing rollback | **Include as amendment items, not silent rewrites; mark UNVERIFIED where not checked.** |
| D-16 | Which drafts are authoritative when they disagree | WS1/WS3 aligned names before WS2 landed; WS3 §1.5 reconciles toward WS2 but pending | **Before implementation, do one lead+team reconciliation pass and regenerate the affected draft sections; the final package must be internally consistent.** |

More granular decision lists live in the drafts: 01 §9 (13 items), 02 §9 (O-1…O-12), 03 §7 (D1–D16), 04 assumptions/open questions. This table pulls out the ones that affect adoption.

---

## 5. What the Phase 1 amendments would add (summary of 04)

- **AM-01** status/hold/authority wording (deployed, T-792 hold, remediation not complete).
- **AM-02** research index and provenance — real files listed; missing bundle items marked.
- **AM-03** schema-first data contracts + machine-readable interfaces: cite the OpenAPI contract and migration; add per-entity JSON Schema, justification/derivation mapping, rollback, schema-gate record; fix stale spec description.
- **AM-04** system logic and how it works: 5 Mermaid diagrams (D-1…D-5), 15 invariants, 12 failure modes; extends plan §7.
- **AM-05** file structure and module map: `services/account-service` tree, scripts, settings, docs, skills; requirement→file trace.
- **AM-06** pinned API docs/capabilities: real docs/unpinned status recorded; marks what needs fetching.
- **AM-07** behaviour specs + acceptance tests mapped to real tests and exact commands.
- **AM-08** journey map J-01…J-24.
- **AM-09** skills/role identities resolution.
- **AM-10** task cards PC-01…PC-10 with completion gates (board cards not created — draft only).
- **AM-11** validation, completion and citation verification appendix: 20 executed rows + 30 file hashes + 12 UNVERIFIED rows (no invented results).
- **AM-12** manifest amendment summary (draft; not applied).
- **Gaps register** G1–G15 (WS2) / §14 (WS4): missing research bundle, missing provenance, missing per-entity JSON Schema/rollback, missing Arazzo, unpinned docs, missing schema gate, `ensureUserForAccept` drift, stale counts, host-path mentions, etc.

---

## 6. What happens after your review

1. You mark decisions in section 4 (or say "accept recommendations" / adjust).
2. One reconciliation pass makes the four drafts internally consistent (D-1…D-16).
3. On approval, implement: `spec/plan-manifest.schema.json` v2.0; `scripts/plan-gate.mjs` checks + negative tests; review-gate checklist `REP-018`–`REP-029`, skills, plugin 1.3.0; `plans/README.md` + template; adopt the canonical runbooks/schema-first skills; then amend the Phase 1 plan/manifest + options plan and the real research bundle (sanitizing the notes), diagrams, schema justifications/rollback, citations.
4. Run `npm run check`, `npm run plan:check`, the plan-gate hardening tests, review-gate plugin tests and the security scanner; record a completed-work review; independent plan review of the amended Phase 1 plan; re-review the Phase 1 delivery under the amended checklist; only then decide T-792 acceptance (still on security hold).
5. Vault enablement remains a separate queued owner step (Host restart + `vault_init` approval; dependency-hygiene now injects `userQuestions` after the seam fix).

## 7. Verify that nothing live changed

- Only files under `docs/plan-redefinition/` were written by this phase. The live `plans/`, `spec/`, `scripts/`, `.dsh/skills/`, `settings/`, profile, review-gate plugin and dependency-hygiene plugin were not edited by the draft workstreams (the earlier T-800 remediation changes remain as previously recorded).
- `npm run check` after the drafts: exit 0. `npm run security:gate`: PASS, workspace-blocking 0, 15 owner/host-blocked pre-existing findings. No draft contains a drive-letter absolute path or secret-file reference (the 31 raw regex hits were all `https://` URL false positives).
- No secret value was read or printed; no deployment/messaging was run.

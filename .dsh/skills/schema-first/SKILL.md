---
name: schema-first
description: Enforce the Schema-First sequence — research the target environment, gate the research artifact, generate the schema from it, gate the schema against it, and only then plan and code. Use when a feature, table, API contract or database needs design before implementation.
when_to_use: A new feature or database needs a schema first; a schema exists but no research artifact justifies it; or someone proposes tables from memory of a vendor's docs.
whenToUse: A new feature or database needs a schema first; a schema exists but no research artifact justifies it; or someone proposes tables from memory of a vendor's docs.
---

# Schema-First — adopted copy for this repository

**This is a pinned, adapted copy of the canonical Harness `schema-first` skill.** The canonical source is the Harness skill library `.project-office/skills/schema-first/SKILL.md`; the pin and adaptation note are in the footer. The repository's normative plan standard is [`docs/PLAN_STANDARD.md`](../../../docs/PLAN_STANDARD.md) (artefacts **A2** schema-first data contracts and **A5/A6** pinned API docs and machine-readable interfaces); the review gate enforces it through `REP-020` and `REP-024`.

A schema is a claim about how a target environment behaves. Make the claim answerable to an artefact, or do not make it.

## The order

1. **Research.** Read the target's own documentation — vendor docs, the installed plugin, the existing repo. Write the research bundle under `research/<slice>/` (where `<slice>` is the manifest `planId`): the index `research/<slice>/research.md` and the provenance register `research/<slice>/provenance.json` — source URLs or repo paths, the version/commit those describe, a UTC read date, the locator/section read, syntax limits, required environment variables and scopes. A summary with no URL/path, version pin and read date is not research. Open unknowns are recorded as open questions, never stated as fact.
2. **Documentation gate.** Someone other than the researcher opens the artefact and checks that each constraint cites a source they can follow and that the constraint is specific enough to reject a wrong schema. The decision is recorded (`.review/` result) and reflected in the manifest's `research` gate record. Pass, or return to step 1.
3. **Schema.** Draft the authoritative entity JSON Schema at `spec/schemas/<slice>/<entity>.schema.json` (JSON Schema 2020-12), the SQL migration and its rollback. Every table, column, key and constraint carries a comment naming the research entry that justifies it — `-- @prov <id>` in SQL, `$comment: "PROV: <ids>"` in JSON Schema, `x-provenance`/`x-research-index` in OpenAPI, `[PROV: <ids>]` in the plan. An unjustified column is either removed, or added to the research artefact with a source first — never silently kept. Research-derived spec copies may live under `research/<slice>/03-specs/`; the manifest `schemaRefs` points at the authoritative files and cross-references the research entries.
4. **Schema gate.** A reviewer who did not write the schema checks each claim against the research artefact, then validates the schema against a real engine and reports that engine's own output (command, output/exit code, evidence path). The decision is recorded (`.review/` result) and reflected in the manifest's `schemaGate` record. Pass, or return to step 3.
5. **Plan and code.** Only now create tasks. The approved schema is the source of truth; a change to it re-enters at step 3. No API, page or component is specified before its schema exists, and contracts are frozen before handlers (contract-first).

## What a gate reads

Both gates read files, not prose:

- The research index and provenance register under `research/<slice>/` (and the bundle artefacts they cite).
- The schema file itself, comment by comment, plus the migration and its rollback.
- The engine's own error text, for syntax and dialect checks.

A gate that "reviewed and approved" without a command or a file read is not a gate.

## This workspace's real inventory

The canonical skill's first draft named tooling an installation did not have. Use what this session actually exposes, and record the exact command that ran; never claim a capability the session cannot verify.

| Intended capability | Actually available (verify in the session) |
| --- | --- |
| Cloudflare doc search / code execution | `web_search` + `web_fetch`; `pm_cloudflare` for zones, DNS and Pages |
| Fetch developer docs | `web_search`, `web_fetch`; pinned local copies under `research/<slice>/pinned/` |
| Complex schema reasoning | The model itself, with the research artefact cited |
| Cloudflare D1 create/query | Not assumed available through `pm_cloudflare` (no `d1` action). Use the `wrangler` or `cf-cli` skill, the repo's reviewed deployment tooling, or record the step as manual. Local dialect validation uses the service's real engine adapter (existing pattern: the account-service `node:sqlite` test harness, `npm run account:test`) with the engine output recorded |
| Postgres validation | `supabase_sql` against a test project, schema and RLS in one pass (when that MCP is configured) |
| Manifest/schema gate | `npm run plan:check` (`scripts/plan-gate.mjs`, dependency-free) validating `plans/<slice>.manifest.json` against `spec/plan-manifest.schema.json` |

Roles are not agents. `Research`, `Plan`, `Watchdog`, `Review`, `Coding` and `Project manager` are labels a roster assigns to sessions for display. To actually separate authorship from review, spawn a subagent or run the phase in a distinct session, and record the split on the task (`pm_task` owner) and in the plan's roles table, with actual identities (agent/session id or `human:<name>`).

## Test databases

Prefer no test database. When one is required:

- Provision it, record the identifier in the task detail, and add the teardown line in the same edit that creates it.
- Teardown is part of the schema gate passing, not a follow-up card.
- Do not leave a test database running across a round boundary. If you must, say so in the handoff.

## Refusals

Refuse, and name the gate that failed, when:

- The schema was generated before the research artefact existed.
- A constraint cannot be traced to a source URL/path, version pin and read date someone actually read.
- The author of the schema is also its reviewer.
- The gate result would be stale — the environment constraints changed after the schema was drafted.
- A schema or interface is asserted in a plan while its file, migration, rollback or engine evidence is absent, empty or contradicted.

---

**Pin and adaptation note.** Adopted by owner decision D-8 of the plan-standard redefinition (P-27 / G-182 / T-803), together with the adopted `planning-runbook` skill. Source: Harness skill library `.project-office/skills/schema-first/SKILL.md` at commit `15e6ddb8bf5c85e927ef3d292edf817be19add90` (the copied working-tree file adds only the `whenToUse` frontmatter alias; no other uncommitted change). Adaptations for this repository: (a) the canonical `research/environment-constraints.json` artefact and `docs/schema-first/SYSTEM.md` reference are replaced by this repo's `research/<slice>/research.md` + `provenance.json` bundle and `docs/PLAN_STANDARD.md`; (b) authoritative schemas are at `spec/schemas/<slice>/<entity>.schema.json`, with research-derived copies under `research/<slice>/03-specs/`; (c) the gate records and manifest blocks follow `spec/plan-manifest.schema.json` (schemaVersion 2.0) and the review-gate checklist `REP-020`/`REP-024`; (d) the inventory table is mapped to the tools this workspace actually uses (the D1 validation pattern is the service's `node:sqlite` harness); (e) the canonical source in the Harness skill library is not edited by this copy. This copy must be re-pinned if the canonical skill changes.

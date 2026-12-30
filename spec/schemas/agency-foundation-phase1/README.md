# Per-entity JSON Schemas — agency-foundation-phase1 (authoritative, D-2)

**Location:** `spec/schemas/agency-foundation-phase1/` — authoritative per-entity JSON Schemas (draft 2020-12) for the Agency Foundation Phase 1 slice. Research-derived derivation links live at `research/agency-foundation-phase1/03-specs/schemas/README.md`; `JUSTIFICATION.md` is the table/column/constraint → provenance crosswalk; `consistency-check.mjs` is the dependency-free consistency and rollback check.

## Entities

| Entity | Schema file | Mirrors OpenAPI component | SQL table(s) |
|---|---|---|---|
| User | `spec/schemas/agency-foundation-phase1/user.schema.json` | `#/components/schemas/User` | `users` |
| Group | `spec/schemas/agency-foundation-phase1/group.schema.json` | `#/components/schemas/GroupSummary` | `groups`, `group_members` |
| Membership | `spec/schemas/agency-foundation-phase1/membership.schema.json` | `#/components/schemas/Membership` | `group_members` |
| Member | `spec/schemas/agency-foundation-phase1/member.schema.json` | `#/components/schemas/Member` | `group_members`, `users` |
| Invitation | `spec/schemas/agency-foundation-phase1/invitation.schema.json` | `#/components/schemas/Invitation` | `group_invitations` |
| InvitationPreview | `spec/schemas/agency-foundation-phase1/invitation-preview.schema.json` | `#/components/schemas/InvitationPreview` | `group_invitations` |
| OtpStart | `spec/schemas/agency-foundation-phase1/otp-start.schema.json` | none — internal throttle record (not exposed) | `otp_starts` |
| Session | `spec/schemas/agency-foundation-phase1/session.schema.json` | none — internal session record (never returned) | `sessions` |
| GroupEvent | `spec/schemas/agency-foundation-phase1/group-event.schema.json` | none — internal append-only audit record | `group_events` |
| InvitationEvent | `spec/schemas/agency-foundation-phase1/invitation-event.schema.json` | none — internal append-only audit record | `invitation_events` |

Every property carries `"$comment": "PROV: <provenance ids>"`; root `$comment`s list the entity/decision/constraint ids. The six contract-exposed schemas mirror the OpenAPI components field-for-field (properties, required list, enums, consts, patterns, nullable types, `additionalProperties: false`); internal schemas describe the stored row shape and say so.

## Validation evidence (honest)

- **Engine (`node:sqlite`, Node v24.6.0):** `npm run account:test` runs the full suite against the real forward migration through a SQLite D1 adapter — 12/12 pass. `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` additionally applies the forward migration to an in-memory `node:sqlite` database, asserts 8 tables + 8 indexes, applies `services/account-service/migrations/0001_init.rollback.sql`, and asserts 0 tables + 0 indexes remain.
- **Structural consistency:** the same script compares each contract-exposed JSON Schema with its OpenAPI component (resolving `$ref`/`$defs`, ignoring `$comment`/`$schema`/`$id`/`title`/`$defs`) and checks every `PROV:` citation resolves in `research/agency-foundation-phase1/provenance.json`.
- **Not executed (MISSING):** full JSON Schema 2020-12 semantic validation — no `ajv`/validator is installed and the repository forbids new runtime dependencies (`OQ-agency-foundation-phase1-14`); production Cloudflare D1 parity — docs not pinned and D1 not re-queried (`OQ-agency-foundation-phase1-03`; recorded D1 apply in `services/account-service/VALIDATION.md` §3).
- **Independent gates:** documentation gate and schema gate are **MISSING** (decisions `MISSING` in the manifest while `status: "in_review"`); the author of these files is not an independent reviewer (`OQ-agency-foundation-phase1-13`).

## Rollback

`services/account-service/migrations/0001_init.rollback.sql` drops the 8 indexes and 8 tables of the new `aios-account-service` D1 only, indexes first then tables in reverse creation order. It is destructive by design and documented in its header (stop traffic, export if data must be kept, then apply). It does not touch the signup Worker/D1 or the forward migration.

# 05 — Qualification, constraints, licence position and open questions (RS-6)

## Safe to plan / explicitly still unknown

**Safe to plan (verified in this session against repo artifacts):** the approved owner decisions 9.1–9.12 (phone-only identity, invitation hygiene, roles/ownership, Agency-only vocabulary, Free start plan, no sharing/public links in v1); the frozen OpenAPI 3.1.0 contract `spec/account-service-api.json` (16 paths / 19 operations / 32 component schemas / 13 shared error responses); the delivered migration `services/account-service/migrations/0001_init.sql` (8 tables + 8 indexes = 16 statements) and its rollback `services/account-service/migrations/0001_init.rollback.sql`; the delivered Worker/tests/deployment tooling and their green local suites; the active T-792 security hold with T-800 remediation in progress; the vault is initialized and both required credential refs are configured (`vaultReady: true`; metadata only; source=file; owner entry/confirmation completed 2026-12-29), while the approved host wrapper/runner run, the approved D1 host route and the remaining AUD-02 sweep/retirement, rotation decision and profile-link relocation are pending.

**Explicitly still unknown (do not state as fact):** every external doc pin (Cloudflare Workers, D1, API D1, Twilio Verify, SendGrid) and the provider behaviour behind them (`CAP-002`, `CAP-003`, `CAP-005`, `CAP-006`, `CAP-007` — `UNVERIFIED`); production D1 parity with `node:sqlite`; the upstream Cloudflare OS commit re-check; the RS-1 market landscape (MISSING); a validated Arazzo workflow spec (MISSING); independent documentation-gate and schema-gate results (MISSING); the round-2 independent plan review under the live 55-item review-gate checklist (live after the 2026-12-29 DSH Host restart; round 1 recorded fail with 5 blockers; round 2 pending); the approved host wrapper/runner live run and the approved D1 host route; the remaining AUD-02 host-side sweep/retirement, rotation decision and profile-link relocation (blocking remediation completion); live D1/Worker state and no-real-send claims (recorded history, not re-checked); and the accept-drift leftover-user risk (`OQ-agency-foundation-phase1-16`, no code change in this amendment).

## Adopt / adapt / reject

| Decision | What | Reason |
|---|---|---|
| **Adopt** | One authoritative server-side authorization point; every protected request re-checks session and role; honest non-disclosing failure states; lazy expiry with event; owner-preservation invariant; append-only audit events; role-scoped roster visibility | `CON-001`, `CON-002`; `DEC-002`, `DEC-003`; tests 5, 6, 7, 11 |
| **Adopt** | Existing verified SMS OTP boundary (`glaude-harness-signup` `/api/verify/start` and `/check`) instead of calling Twilio directly or generating codes | `CON-005`, `CAP-001`; decision 9.5B |
| **Adapt** | Cloudflare OS "revoke at the next check" → every request checks the session hash, `revoked_at IS NULL`, `expires_at > now`; invitation status checked on every read/send/accept | `INV-05`, `INV-09`, `INV-12`; tests 3, 7, 8 |
| **Adapt** | Cloudflare OS ownership invariants → co-owners allowed, last active owner cannot be removed/demoted (409), ownership transfer = promote then step down, enforced by conditional SQL in a D1 batch | `DEC-003`; `INV-01`..`INV-04`; test 6 |
| **Reimplement** | The entire invitation lifecycle: phone-bound, email-delivered, hashed single-use token, 7-day expiry, `pending → accepted/declined/revoked/expired`, resend rotates token, OTP to the bound phone before accept, atomic accept+membership+session | Cloudflare OS has no invitation flow (`CON-001`); `DEC-002`; tests 7, 8, 9 |
| **Reject** | Cloudflare OS share links / one-step or reusable redemption as invitations | `REJ-001`, `REJ-005`; links are capability URLs and must not grant before phone OTP |
| **Reject** | Email-first identity / email OTP sign-in | `REJ-002`; owner decision 9.5B |
| **Reject** | IdP-synced groups (Google/Microsoft) for v1 | `REJ-003`; owner decision 9.8 (defer) |
| **Reject** | Cloudflare OS Workshop/Workspace as our Agency entity | `REJ-004`; `CON-003`; decision 9.3 (W1) |
| **Reject** | Storing plaintext OTP codes or plaintext invitation/session tokens | `REJ-006`; `INV-08`; only SHA-256 hashes stored; events contain no token/code/hash |
| **Reject** | Durable Objects / Dynamic Workers / RPC for this slice | `REJ-007`; a single Worker + D1 batch meets the approved scope |
| **Reject** | Sharing grants, public/agency links, view-only/snapshot shares, admin console in v1 | `REJ-008`; decision 9.9; Milestone 2 |
| **Reject (this amendment)** | Moving user creation into the accept batch / changing product code under the hold | `REJ-009`; owner decision D-11: amend the REQ-023 wording, record the leftover-user risk (`OQ-agency-foundation-phase1-16`), no code change |
| **Reject** | Hand-authoring an Arazzo file with no generator/validator | `REJ-010`; recorded `MISSING` in `03-specs/arazzo.yaml` (`OQ-agency-foundation-phase1-12`) |
| **Reject** | Inventing external doc versions/sections/read dates | `REJ-011`; recorded `UNVERIFIED` with probes (`OQ-agency-foundation-phase1-11`) |
| **Reject** | Copying Cloudflare OS code | `REJ-012`; patterns/invariants only |

## Licence position

- `cloudflare/cloudflare-os` is Apache-2.0. The work is patterns and invariants only; **no code was copied**, so no attribution is triggered now. If code is later copied, Apache-2.0 attribution (NOTICE/LICENSE, changed-file notices) is required and the owner signs the licence position. Source pin: commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (as recorded by the research notes; upstream re-check `OQ-agency-foundation-phase1-01`). Human signoff belongs to the owner; the agent does not sign licence positions.
- Twilio Verify and SendGrid are used via API under their terms (owner-approved sender `jason@glaudegode.com`, from name `Glaude Gode`; transactional only). No live provider call in this session.

## Error-envelope deviation (deliberate, not changed)

The approved contract uses `{ok:false, error}` for errors, not the runbook-05 envelope `{code, class, retryable, message, request_id, details}`. The frozen contract is the authority for this slice and its behaviour was **not** changed in this amendment (`DEC-013`, `CON-007`). Any change to the error envelope is a contract change requiring the contract-first step and re-review.

## Harness docs not relied on

`spec/desktop-shell-api.json` (specVersion 1.0.0; observedAt 2026-12-28; DSH 0.4.0-rc.1; bundle 0.1.0; not OpenAPI), `docs/DEVELOPER_API.md`, `spec/desktop-app-manifest.schema.json`, `spec/developer-ui-action-manifest.schema.json` and `docs/reference/ai-os-ui-shell/*` (9 files; no source version/commit/date) exist locally. None is relied on by this standalone Worker slice (Phase 2 desktop Groups UI would); they are pinned in `apiDocs[]` with truthful `UNVERIFIED` status where no version exists (`CAP-010`).

## Gaps (must not be paper-filled)

| Gap | Status | Probe / owner |
|---|---|---|
| RS-1 market landscape | MISSING `01-landscape.md` content | `OQ-agency-foundation-phase1-11` |
| Arazzo 1.0.1 workflow spec + drift check | MISSING `03-specs/arazzo.yaml` is a status file | `OQ-agency-foundation-phase1-12` |
| Independent documentation gate and schema gate results | MISSING (decisions `MISSING` in the manifest while `in_review`) | `OQ-agency-foundation-phase1-13` |
| Full JSON Schema 2020-12 semantic validator | MISSING (no dependency allowed); structural consistency check + node:sqlite engine evidence executed | `OQ-agency-foundation-phase1-14` |
| External doc pins (5 vendor/Cloudflare docs) | UNVERIFIED requirement stubs under `pinned/` | `OQ-…-02`..`-06` |
| Per-column `@prov` comments inline in `0001_init.sql` | Not added: the delivered migration is unchanged in this amendment (its hash is pinned in the delivery records); per-construct citations are in `spec/schemas/agency-foundation-phase1/JUSTIFICATION.md` and the schema `$comment`s | Reviewer/owner if inline comments become required |
| Real SMS/email/invitation; live D1/Worker re-query; leftover-user negative test; DB fault injection; rollback negative DB test (positive rollback round-trip is run) | Declared gaps in `services/account-service/VALIDATION.md` §7 and plan §23 | `OQ-…-07`, `-08`, `-15`, `-16` |
| Retention purge job | Not implemented; policy targets only | `OQ-agency-foundation-phase1-19` |
| Vault and deployment readiness | Vault initialized and both required credential refs configured (`vaultReady: true`; metadata only; source=file; owner entry/confirmation completed 2026-12-29); approved host wrapper/runner run, approved D1 host route, and remaining AUD-02 sweep/retirement, rotation decision and profile-link relocation still pending; direct-shell `--dry-run` exits 2 by design (refs injected only by the approved host wrapper for a run) | `OQ-agency-foundation-phase1-20` |

## Open questions

The authoritative list with ids, probes, owners, blocking flags and resolved-entry mappings is `research/agency-foundation-phase1/open-questions.json` (`OQ-agency-foundation-phase1-01` … `-20`); `provenance.json` entries reference those ids via `openQuestion`.

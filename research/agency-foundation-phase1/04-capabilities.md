# 04 — Capability verification (RS-5)

Every capability the plan relies on is one row and one provenance entry (`CAP-…`). **No unnamed "the API supports it".** Status: `VERIFIED` = proven in this session by a runtime command/capture or a read repo artifact; `UNVERIFIED` = named but not pinned/not exercised (open question with probe); `MISSING` = absent. `UNVERIFIED` capabilities are **not** relied on as plan-time facts; where the delivered implementation calls a provider, the call is implemented against the recorded boundary and the provider contract itself stays unverified.

| Id | Capability | Needed for | Status | Basis / evidence | Open question |
|---|---|---|---|---|---|
| `CAP-001` | Existing `glaude-harness-signup` Worker exposes `POST /api/verify/start` and `POST /api/verify/check` for SMS OTP; account service calls them via `verifyBaseUrl` and never generates/returns/stores the code | REQ-003, REQ-004, REQ-022 | **VERIFIED** | repo-verified: `docs/ONBOARDING.md` lines 109–125; `settings/cloudflare.json` `verifyBaseUrl`; source adapter `createDefaultVerifier` | — |
| `CAP-002` | Twilio Verify accepts the SMS send/check payloads behind that route and returns a verified result | REQ-003, REQ-004, REQ-022 | **UNVERIFIED** | doc not read; no pinned doc, no live call. Tests inject a fake verifier. `pinned/twilio-verify.md` records the requirements stub | `OQ-agency-foundation-phase1-05` |
| `CAP-003` | SendGrid v3 Mail Send accepts the invitation email from the approved sender and returns HTTP 202 | REQ-017, REQ-019 | **UNVERIFIED** | doc not read; no pinned doc, no live send. Tests inject a fake sender. `pinned/sendgrid-mail-send.md` records the requirements stub | `OQ-agency-foundation-phase1-06` |
| `CAP-004` | Node v24.6.0 built-in `node:sqlite` executes the 16-statement migration and enforces CHECK, PRIMARY KEY, UNIQUE and the partial unique index | schema gate (local engine) | **VERIFIED** | runtime-verified: `npm run account:test` (12/12 pass) runs the migration through `services/account-service/test/helpers.mjs`; `consistency-check.mjs` applies and rolls back the migration | — |
| `CAP-005` | Production Cloudflare D1 supports the same SQL dialect features/limits as `node:sqlite` | schema gate (production engine) | **UNVERIFIED** | D1 docs not pinned; D1 apply recorded in `services/account-service/VALIDATION.md` §3 (16 statements, 8 tables, 8 indexes) but **not re-queried** in this session | `OQ-agency-foundation-phase1-03` |
| `CAP-006` | Cloudflare Workers runtime/fetch handler, D1 binding and `workers.dev` routing semantics as documented | REQ-030 | **UNVERIFIED** | Workers docs not fetched; delivered `wrangler.jsonc` + recorded deployment evidence in `VALIDATION.md` §3; `pinned/cloudflare-workers.md` stub | `OQ-agency-foundation-phase1-02` |
| `CAP-007` | Cloudflare API D1 REST endpoints behave as the deployment tooling expects (and the token quirk is understood) | REQ-030 deployment tooling | **UNVERIFIED** | docs not fetched; quirk (401/10000 on D1 REST with minted token) recorded in `VALIDATION.md` §5 and the deploy skill; tooling fails closed | `OQ-agency-foundation-phase1-04` |
| `CAP-008` | Hosted invitation page is self-contained HTML/CSS/JS with CSP and security headers, escapes via `textContent`, does not reflect the token | REQ-026 | **VERIFIED** | runtime-verified: API test 10 (`npm run account:test`) | — |
| `CAP-009` | Pinned adapted skills `planning-runbook` and `schema-first` exist as real `SKILL.md` files with matching frontmatter names | plan standard A9 | **VERIFIED** | repo-verified: `.dsh/skills/planning-runbook/SKILL.md`, `.dsh/skills/schema-first/SKILL.md` | — |
| `CAP-010` | Local Harness/desktop developer docs exist and state their grounding (`spec/desktop-shell-api.json` specVersion 1.0.0, observedAt 2026-12-28, DSH 0.4.0-rc.1, bundle 0.1.0); NOT relied on by Phase 1 runtime behaviour | Phase 2 desktop UI later | **VERIFIED** (existence + stated grounding only) | repo-verified: parsed `spec/desktop-shell-api.json`; `docs/DEVELOPER_API.md` header; `docs/reference/ai-os-ui-shell/README.md` (no source version) | `OQ-agency-foundation-phase1-10` (ui-shell source pin) |

## Register projection

The canonical external-contract facts live in `research/agency-foundation-phase1/external-dependencies.json`; this table is a projection.

| Capability | Register row(s) |
|---|---|
| `CAP-001` | `EXT-ONBOARDING` |
| `CAP-002` | `EXT-TWILIO-VERIFY` |
| `CAP-003` | `EXT-SENDGRID` |
| `CAP-005` | `EXT-CF-D1` |
| `CAP-006` | `EXT-CF-WORKERS` |
| `CAP-007` | `EXT-CF-API-D1` |
| `CAP-010` | `EXT-DSH-DOCS`, `EXT-UI-SHELL` |
| `CON-005` | `EXT-ONBOARDING` |

## Not relied on / not exercised

- **Real SMS/email/invitation:** never sent or exercised live (`settings/policy.json` `jeremyInvitation.goAheadGiven` is `false`; `OQ-agency-foundation-phase1-15`). Provider correctness beyond the injected fakes is a declared gap (`services/account-service/VALIDATION.md` §7).
- **Live D1 / live Worker checks:** recorded in `services/account-service/VALIDATION.md` §4 and `deployment-result.json`, not re-executed in this session (`OQ-agency-foundation-phase1-07`, `-08`).
- **Cloudflare OS upstream pin:** recorded from the three sanitized research notes at commit `f348329877d85e98087aa80f5ff984f1d20b2b67`; not re-opened in an approved-root checkout (`OQ-agency-foundation-phase1-01`; entries `CON-001`..`CON-004` are `INFERRED`).

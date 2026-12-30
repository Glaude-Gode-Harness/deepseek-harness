# Agency Foundation — implementation instruction for DeepSeek/DSH

**Status:** ready to execute — owner directive to continue to 100% completion (2026-12-29 UTC), following the owner-approved options plan and the passed independent plan review. No change to approved decisions 9.x or to the frozen contract without explicit owner approval and re-review.
**Plan:** [`plans/agency-foundation-phase1.plan.md`](../plans/agency-foundation-phase1.plan.md) (approved to build; review passed: 24 pass, 8 advisory policy items routed to the Glaude Policy Advisor, 0 blocking).
**Plan review result:** [`.review/gate-result-agency-foundation-phase1.json`](../.review/gate-result-agency-foundation-phase1.json).
**Manifest:** [`plans/agency-foundation-phase1.manifest.json`](../plans/agency-foundation-phase1.manifest.json) — `npm run plan:check` must pass.
**Authoritative API contract:** [`spec/account-service-api.json`](../spec/account-service-api.json) (OpenAPI 3.1, v0.1.0, 16 paths / 19 operations).
**Policy settings:** [`settings/policy.json`](../settings/policy.json) (editable defaults; not legal advice); advisor note: [`plans/policy-review-agency-foundation.md`](../plans/policy-review-agency-foundation.md); role: [`agents/glaude-policy-advisor.md`](../agents/glaude-policy-advisor.md).
**Board:** P-27 · G-179 · T-794 (plan/review) · T-792 (build) · T-793 (approved options).
**Approved sender:** SendGrid, from name **Glaude Gode**, address **jason@glaudegode.com** (owner-provided 2026-12-29 UTC). No secret value is stored in this repo.
**Structure & credentials:** [`docs/APPLICATION_STRUCTURE.md`](APPLICATION_STRUCTURE.md) is the approved structure contract (layout, repository-relative path resolution, parameter source [`settings/cloudflare.json`](../settings/cloudflare.json), relocation and review-scope rules). Credentials come **only** from the DSH Host credential service / owner-only Vault **by reference** (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`); the owner enters values in the secure Host window; no agent or tooling reads a host secret/parameter file, and a stray secret/parameter file is swept into the vault and retired, never replicated (SEC-007/SEC-008).
**Security hold (T-800, 2026-12-29 UTC):** the delivered Phase 1 revision is under a security hold pending the remediation recorded in [`docs/audits/security-structure-audit-2026-12-29.md`](audits/security-structure-audit-2026-12-29.md) (plan §16–§18); remediation is in progress (vault setup, credential entry, parameter source and repo-resident deployment tooling under `services/account-service/deploy/`). T-792 must not be accepted as done until remediation is complete and independently verified.

---

## 1. Problem & intent

An agency owner needs to add a customer to an **Agency** group so the customer can join the platform. Accounts today exist only as local DSH profiles in one host (`aios_profiles.json`) with no cross-device groups, memberships or invitations. This slice builds the **hosted authority**: a new standalone Cloudflare Worker + D1 (`aios-account-service`) that owns **phone-verified users**, **Agency groups**, **memberships**, and **email-delivered, phone-bound, single-use invitations** with a hosted acceptance page.

The customer's account identity is a **verified phone number — the only way**. Email is a delivery/contact channel only; there is no email-first identity and no email OTP sign-in.

**Intent-first boundary:** in a later slice the owner says "add Jeremy to my Agency"; the agent shows the Agency, phone, delivery email, role and expiry, confirms, and calls this service. The service allows or denies; the desktop UI and agent never decide. This slice does **not** implement the desktop Groups UI or agent tools.

---

## 2. Current boundary (facts)

- Local profiles: the DSH host's `aios_profiles.json` storage file (in the DSH profile's storage domain, resolved at run time from platform/host configuration — no literal host path is recorded here per REP-016), `docs/ONBOARDING.md`; `aios_preview_` keys and the 50-free entitlement are local preview, not hosted identity.
- Real SMS OTP exists via the verified `glaude-harness-signup` Worker: `POST /api/verify/start {channel:'sms',destination}` and `POST /api/verify/check {channel:'sms',destination,code}`. Twilio credentials live in that Worker's Secrets Store binding. This plan reuses that route and **does not change that Worker**.
- SendGrid Secrets Store bindings `SENDGRID_API_KEY` and `SENDGRID_APPROVED_SENDER` exist in store `f0b62e98acb644849608c9e214d42bb9`. Bind them **by reference** to the new Worker; approved sender address `jason@glaudegode.com`.
- Status note only — not scope authority. The original pre-build boundary said no hosted users/groups/memberships/invitations/accept page existed; that is superseded by the delivered Phase 1 account-service (`plans/agency-foundation-phase1.plan.md`, `services/account-service/release-record.json`), which is built/deployed under the T-800 security hold and not accepted. Approved scope remains `plans/users-groups-agency-plan.md` (approved 2026-12-28, decisions 9.1–9.12). `services/account-service/migrations/0001_init.sql` is a **superseded email-keyed draft**; the phone-keyed schema below replaced it. Cloudflare OS is a pattern reference only; no code copied.
- Nothing in this slice changes any existing Cloudflare Worker/D1; only new resources are created.

---

## 3. Product requirements (authoritative text: plan §4)

Implement all 32 requirements of the plan. Summary of the musts:

- **REQ-001–007 (identity/auth/sessions):** phone-only identity; US phone normalization to `+1XXXXXXXXXX`; OTP start/verify through the existing verified signup Worker route (no code generated/returned/stored by this service); 3 starts per phone per rolling 15 minutes in D1 `otp_starts`; sessions = ≥256-bit random token, SHA-256 hash only stored, 30-day TTL, Bearer or HttpOnly `aios_session` cookie, logout revokes, every request re-checks expiry/revocation; identity is never client-asserted.
- **REQ-008–015 (groups/membership):** create Agency (name 1–80 chars, no control chars; caller owner; group+owner atomic); list own active groups; detail with roster only for owner/admin (customers see own membership only; non-member 404); roles owner/admin/customer with **co-owners allowed**; only an owner grants/removes owner or admin roles; admin may invite/remove **customers** and view the roster; **at least one active owner** at all times (last owner cannot be removed or demoted; batch guard; transfer = promote another owner then step down); append-only `group_events` and `invitation_events`, no tokens/hashes/OTP/secrets in events.
- **REQ-016–025 (invitations):** create with inviter owner/admin, invited phone, delivery email, role (`customer` default; `admin` owner-only); ≥256-bit random token, SHA-256 hash only stored; 7-day expiry; single-use; bound to group + phone + delivery email + role; 409 on duplicate active phone or duplicate pending invitation; **no account-existence oracle**; email via SendGrid from **Glaude Gode \<jason@glaudegode.com\>**; `Sent` only when provider returns 202; failed send leaves invitation pending and returns the one-time `inviteUrl` for copy-link fallback; list (owner/admin) with masked contacts and no token; resend rotates token (old token stops working) for pending/expired only; revoke; preview (masked, generic 404 / 410); accept OTP sends only to the **bound phone**; accept verifies OTP then, in **one atomic D1 batch**, conditionally moves pending→accepted, creates/matches user by phone, inserts membership with invitation role, writes events, creates session; second accept 410; decline without OTP.
- **REQ-026–029 (page/errors/limits):** self-contained mobile-first HTML/CSS/JS accept page at `GET /invite/:token`; untrusted strings through `textContent`, never `innerHTML`; CSP `default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`; `nosniff`, `no-referrer`, `no-store`; JSON errors `{ok:false,error}` with the contract's status codes; bodies ≤8 KB JSON objects; no permissive CORS; no secret/PII/token/OTP in logs or errors.
- **REQ-030–032 (deployment/tests/docs):** new Worker `aios-account-service`, new D1 `aios-account-service`, migration in repo; bindings `DB`, `SENDGRID_API_KEY`, `SENDGRID_APPROVED_SENDER`; env `VERIFY_BASE_URL` (default existing signup Worker URL), optional `PUBLIC_ORIGIN`; tests with `node:test` + `node:sqlite` + fake OTP/email (no network); service README documents endpoints/bindings/limits.

**Policy settings (owner-directed; see `settings/policy.json`):** transactional email only, no marketing, owner/admin-initiated, invitations include inviter/Agency, expiry, a "why you received this" line and no roster; real invitation to Jeremy or anyone requires explicit owner go-ahead (`jeremyInvitation.goAheadGiven:false`). SMS transactional only. Mask phone (last 4) and email (local part) in previews/rosters/lists; full phone only in authenticated `/api/me`. Retention targets: otp_starts 24h; sessions 30-day TTL + 7d purge; users 30 days after verified closure; invitations 7-day link + 90 days post-terminal; events 24 months; **no purge job is built in this slice** (the frozen contract has no delete endpoint). Hosted page: no third-party assets; system fonts only. Marketplace: no submission. Cloudflare OS patterns only, no code copied.

---

## 4. Entities and server-enforced invariants

Schema in plan §5 (phone-keyed): `users`, `otp_starts`, `sessions`, `groups`, `group_members`, `group_invitations`, `group_events`, `invitation_events`. Key rules:

- `users.phone_e164` unique; `users.email` is nullable contact only and never authenticates.
- `groups.created_by` is provenance; authority is the `group_members` role.
- `group_members(group_id, user_id)` unique; role `owner|admin|customer`, status `active|suspended`; never zero active owners.
- Invitations are `pending → accepted | declined | revoked | expired`; partial unique index on pending `(group_id, target_phone_e164)`; `target_phone_e164` + `target_email` + role are immutable after creation.
- Acceptance uses the invitation's bound phone; the client cannot supply a different phone. Conditional update `WHERE status='pending' AND expires_at > now` inside a D1 batch; if changes=0 grant nothing and return 409/410.
- Tokens/OTP codes/hashes: never logged; only hashes stored; no grant written before OTP verification.

---

## 5. Roles and authority

| Operation | Owner | Admin | Customer | Non-member / anonymous |
|---|---|---|---|---|
| Create Agency | any authenticated user (becomes owner) | — | — | — |
| List own groups / own membership | yes | yes | yes | 401 |
| View roster / members | yes | yes | no (own membership only) | 404 |
| Invite customer; resend/revoke | yes | yes | no | 404 |
| Invite admin | yes | no | no | 404 |
| Remove customer | yes | yes | no | 404 |
| Remove/demote admin | yes | no | no | 404 |
| Grant/remove owner; transfer | yes (owner-preservation rules) | no | no | 404 |
| Change roles (PATCH member) | owner only | no | no | 404 |
| Accept invitation | — | — | — | token + OTP to bound phone |

No agent tools in this slice.

---

## 6. Interfaces (frozen contract)

Implement exactly [`spec/account-service-api.json`](../spec/account-service-api.json). 16 paths / 19 operations: health; auth otp start/verify/logout; `/api/me`; groups create/list/detail; member PATCH/DELETE; invitations create/list/resend/revoke; public invite preview/otp-start/accept/decline; hosted page. Field names, auth scopes, error codes are fixed. The plan's §6 route table matches the contract (verified). Any change requires updating the contract first, then re-review. Base URL: `https://aios-account-service.sparkling-sky-bb67.workers.dev`.

---

## 7. Work order (after plan approval)

1. **Contract:** already created and frozen (`spec/account-service-api.json`); validate JSON and route coverage in the test suite. Step 1 of the plan is complete.
2. Implement Worker in `services/account-service/` per plan Step 2–6: scaffold/routing; phone auth/sessions; groups/memberships; invitations + email; hosted acceptance page.
3. Replace the email-keyed draft migration with the phone-keyed schema; `wrangler.jsonc` with new Worker name, `DB`, Secrets Store bindings by reference, `VERIFY_BASE_URL` default, optional `PUBLIC_ORIGIN`.
4. Create the new D1 database `aios-account-service`; apply the migration only to that new database; create/deploy the new Worker `aios-account-service` (Cloudflare API or wrangler with an approved token; no token in repo). Do **not** touch `glaude-harness-signup` or its D1.
5. Write and pass tests (`npm run account:test`, to be added with the service); required matrix in plan §9.
6. Live checks without messaging: `/api/health` 200 db ok; `/api/me` without session 401; unknown invite token 404; malformed JSON 400. **No real SMS, email or invitation**; tests use fake providers.
7. Update `services/account-service/README.md` (endpoints, bindings, limits, approved sender) and manifest evidence if needed; record completion validation evidence; completed-work review; human acceptance.
8. Board: T-792 in progress → review with evidence; T-794 → review.

---

## 8. Acceptance criteria and validation

- `npm run plan:check` PASS; `npm run check` PASS.
- `npm run account:test` PASS covering at least: phone formats/identity-only; OTP start/verify/wrong/throttle/provider outage; sessions expire/revoke/401; groups create/list/name validation; roster privacy; authority matrix; last-owner conflict; co-owner transfer; invitations create/list/resend/revoke; duplicate conflicts; no existence oracle; single-use/expiry (clock)/rotation; accept OTP to bound phone, wrong code adds nothing, atomic accept creates user/membership/session/events, existing phone matched, replay 410, two concurrent accepts exactly one success; email success/failure copy-link; hosted page CSP/safe DOM/no token reflection; error/limits/security; audit events; **contract-route coverage** (contract 19 operations ↔ handler routes).
- Completion validation (plan §9): syntax checks; `npm run account:test`; `npm run plan:check`; `npm run check`; completed-work review recorded; live health 200, `/api/me` 401, invalid invite 404, malformed JSON 400; D1 migration applied; no real invitation/SMS/email; known coverage gaps stated (no live SMS/email, no full browser automation, no broad load test, no account recovery, no pen test); owner review. Only the human marks done.

---

## 9. Non-goals, rejected alternatives, accepted risks

**Not in this slice:** sharing grants/Milestone 2; desktop Groups UI; Host proxy/sign-in; agent tools/prompts; AI Gateway 50-free gate and customer API keys (T-790); billing; IdP sync; view-only/snapshot or public/agency links; shared collaborative workshop containers; templates; platform-admin console; email-first identity/email OTP; account recovery/phone change; group delete; linking hosted account to a local profile; CORS for arbitrary origins.

**Rejected:** share links as invitations; add-existing-account-only; one-step grant-before-OTP; membership caches as authority; per-member fan-out; global directory/existence oracle; ownerless continuation; build-collaborator-invite rule; Cloudflare runtime/UI machinery; copying Cloudflare OS code.

**Accepted risks:** phone-only recovery depends on controlling the phone (out of scope); D1 single-region; provider outages fail closed; no automatic retention purge yet; no live provider tests in this slice.

---

## 10. Owner decisions and policy settings

Approved 2026-12-28 (local) / 2026-12-29 UTC: **Option B staged**; decisions 9.1–9.4, **9.5B phone is the only identity**, 9.6–9.12. Owner later directed: policy items are advisory non-blockers routed to the Glaude Policy Advisor, preferences/licensing become settings; approved sender **jason@glaudegode.com**. The advisor note and settings are advisory recommendations, not legal advice; the owner can edit `settings/policy.json`. The 8 policy items remain recorded as advisory in the plan-review result (not human-signed).

---

## 11. Source map and unknowns

- Approved plan: `plans/agency-foundation-phase1.plan.md`; options/decisions: `plans/users-groups-agency-plan.md`; contract: `spec/account-service-api.json`; settings: `settings/policy.json`; policy review: `plans/policy-review-agency-foundation.md`; advisor role: `agents/glaude-policy-advisor.md`.
- Plan review: `.review/gate-result-agency-foundation-phase1.json` (pass; 24 pass, 8 advisory signoff items, 0 blocking).
- Research: `research/cloudflare-os-workshops.md`, `research/cloudflare-os-people-sharing.md`, `research/cloudflare-os-plans.md`; Cloudflare OS local copy at commit `f348329` (Apache-2.0, patterns only, no code copied).
- Existing OTP route: the `glaude-harness-signup` Worker source (`src/otp.js`, `src/index.js` in that Worker's own repository at its deployed revision — referenced by repository and commit, resolved at run time, not by a literal host path); signup Worker wrangler bindings (names only).
- Unknowns: exact deployed D1 region/placement; live provider behavior (not exercised in tests); final privacy notice text/URL (owner setting); retention purge scheduling (not in this slice).

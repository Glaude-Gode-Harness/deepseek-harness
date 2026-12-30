# Agency Foundation — Milestone 1, Phase 1: hosted account service + phone-verified invitations

**Status:** **DEPLOYED AND LIVE-VERIFIED** (2026-12-29 UTC) — recorded history of the delivered revision. **Plan amended:** revision 3, 2026-12-29 UTC, status `in_review` (manifest v2.0, `schemaVersion: "2.0"`). **Plan review passed** as recorded history (24 checks pass, 8 advisory policy items routed to the Glaude Policy Advisor, 0 blocking; `.review/gate-result-agency-foundation-phase1.json` — recorded under the historical 39-item checklist 1.0). The amended plan (revision 2) was independently reviewed under the live checklist 1.1 (55 items; plan-applicable 48, 35 blockers) and returned decision **fail** with 5 blockers — `REP-016`, `REP-026`, `REP-029`, `SEC-007`, `SEC-008` — recorded at `.review/gate-result-agency-foundation-plan-v2-round1.json`; revision 3 repairs them. **Round 2** (fresh independent reviewers `plan3-mechanics-reviewer`, `plan3-repository-reviewer`, `plan3-security-reviewer`, `plan3-policy-router`) reviewed revision 3 and returned decision **fail** with 2 blockers — `REP-029` (stale section 2 facts + mis-pointed gate-evidence C-ids; fixed in this corrected revision 3) and `SEC-008` (host-side AUD-02 copies not yet swept/retired; owner action) — recorded at `.review/gate-result-agency-foundation-plan-v2.json`. Round 3 will use freshly named independent reviewers and its result is to be recorded at `.review/gate-result-agency-foundation-plan-v2-round3.json` (not present yet); the recorded old plan/completed results are historical only, are **not** reused as approval of the amended text, and are **not** hand-edited. New Worker `aios-account-service` at https://aios-account-service.sparkling-sky-bb67.workers.dev, D1 `05fe7d28-4b05-4912-9084-609da347e014`, 16 migration statements, live health/401/404/400 checks pass. Completion evidence: `services/account-service/VALIDATION.md` and `services/account-service/deployment-result.json`. Independent completed-work review **passed** as recorded history (32 checks: 28 pass, 4 advisory policy signoffs outstanding, 0 blocking; `.review/gate-result-agency-foundation-phase1-completed.json`; release record `services/account-service/release-record.json`). No real SMS/email/invitation sent.
**Date:** 2026-12-28 (America/Los_Angeles; 2026-12-29 UTC); amended 2026-12-29 UTC.
**Security hold (T-792 acceptance / T-800 remediation, 2026-12-29 UTC):** by owner direction the Phase 1 delivery is under an active **security hold** pending the remediation recorded in [`docs/audits/security-structure-audit-2026-12-29.md`](../docs/audits/security-structure-audit-2026-12-29.md) (see §17–§18). The hold attaches to **acceptance of the T-792 delivery**; the remediation is tracked under **T-800** and is in progress / not complete (`services/account-service/release-record.json` `securityHold.status: "active"`; `deploymentAccess.vaultReady: true`). Preflight state (2026-12-29 ~08:40 UTC, read-only): the vault is initialized (`vault/watchdog-schema.json` present, 768 B, written 2026-12-29 07:05:47 UTC; `vault_status` ok, schemaDigest `2b20d825…`, roles `coder`/`planner`/`researcher`/`watchdog`, audit `n=3`); the owner has entered/confirmed both required credential refs in the Host credential seam (metadata only, never values; re-checked 2026-12-29 ~08:40 UTC): `CLOUDFLARE_API_TOKEN` configured=true (source=file) and `CLOUDFLARE_ACCOUNT_ID` configured=true (source=file); a direct-shell `node services/account-service/deploy/deploy.mjs --dry-run` still reports Vault readiness READY / Overall readiness NOT READY and exits `2` because the refs are present in the credential seam but not in the process environment — the approved host wrapper is the sole injector for a run; the Watchdog runner/Cloudflare adapter remain inactive and the approved D1 host route is pending; `--apply` remains blocked by the hold. The deployment, plan-review and completed-work review facts above remain the recorded history of the delivered revision; **T-792 must not be accepted as done until the remediation is complete and independently verified.** No redefinition-phase amendment (research index, schema contracts, logic diagrams, file map, pinned docs, test matrix, journey map, skills, task cards, citation appendix, manifest blocks) remediates, re-reviews or lifts the hold, and nothing in this amended plan states or implies that remediation is complete. The hold is lifted only when the owner-approved remediation is complete, independently verified, and the owner accepts. This amendment changes **no product code** and authorizes **no deployment, redeploy or messaging**.
**Owner / final acceptor:** Jason (human). **Author / planner:** `lead` (root agent, DSH session `session-1ddbc7b2-56a6-446e-9d92-6c1798362ef7`) for the original plan; **amendment revision 2 authored by `agency-plan-agent`** (T-803 / task-14) and **revision 3 repaired by `plan-repair-agent`** (plan-standard repair pass) under the owner-approved plan-standard redefinition (`docs/plan-redefinition/06-approved-decisions.md`), with the post-round-2 REP-029 correction by `lead`. **Plan review:** independent reviewer agents `mechanics-reviewer`, `repository-reviewer`, `security-reviewer`, `policy-router` (not the author) for the historical review — see §11.1 and §18. The fresh review under checklist 1.1 was run by separate fresh reviewers: round 1 returned decision **fail** with 5 blockers (recorded at `.review/gate-result-agency-foundation-plan-v2-round1.json`); round 2 (fresh reviewers `plan3-mechanics-reviewer`, `plan3-repository-reviewer`, `plan3-security-reviewer`, `plan3-policy-router`; not the author/repairer or lead) returned decision **fail** with 2 blockers (`REP-029`, `SEC-008`), recorded at `.review/gate-result-agency-foundation-plan-v2.json`; round 3 is **not yet done** and must use reviewers other than `agency-plan-agent`, `plan-repair-agent`, `lead` and the builder.
**Board:** P-27 · goal **G-179** · planning/review task **T-794** · build task **T-792** (deployed and live-verified; completed-work review passed as recorded history; under security hold; awaiting owner acceptance) · approved options plan **T-793** · plan-standard redefinition goal **G-182** / task **T-803** · plan-amendment task cards **PC-01..PC-10 = T-804..T-813** (created under G-179).
**Approved decisions (2026-12-28):** Option B staged; 9.1–9.4, **9.5B phone-verified identity (phone is the only way)**, 9.6–9.12. See [`plans/users-groups-agency-plan.md`](users-groups-agency-plan.md). The plan-standard redefinition decisions D-1..D-16 are in `docs/plan-redefinition/06-approved-decisions.md`; this revision applies them (AM-01..AM-12).
**Companion manifest:** [`plans/agency-foundation-phase1.manifest.json`](agency-foundation-phase1.manifest.json) (plan standard 2.0; `status: "in_review"`; `securityHold.status: "active"`; `planReview.resultPath: ".review/gate-result-agency-foundation-plan-v2.json"`). Gate: `npm run plan:check`.

**Environment / versions:** DSH `0.4.0-rc.1` (recorded, not re-checked this session); plugin `@local/dsh-aios-desktop-native@0.1.0`; Wrangler `4.173.0` on the host (recorded, not re-checked this session); Cloudflare account `fe3f4dc811744c3285d4bcf2f7e5b753`; workers.dev subdomain `sparkling-sky-bb67`; existing Secrets Store `f0b62e98acb644849608c9e214d42bb9`; existing verified signup Worker `glaude-harness-signup`; new service is a separate Worker. **No secret value is read or written by this plan.**

---

## 1. Problem & intent

A real agency owner needs a way to add a customer to an **Agency** group so the customer can be reached on the platform. Today accounts exist only as local profiles in one DSH host (`aios_profiles.json`), with phone OTP for onboarding and no cross-device directory, groups, memberships or invitations logic. A local-only group would not reach the customer.

This slice builds the **hosted authority** only: a new Cloudflare Worker + D1 account service that owns **phone-verified users**, **Agency groups**, **memberships**, **email-delivered, phone-bound, single-use invitations**, and a hosted acceptance page. The customer's account identity is a **verified phone number, the only way**; email is a delivery/contact channel only. No sharing grants, desktop UI, or agent tools are in this slice — they have their own detailed plans and reviews.

**Intent-first boundary for later phases:** the owner will say "add Jeremy to my Agency"; the agent will present Agency, phone, delivery email, role and expiry, ask for confirmation, then call this service. The service answers allow/deny; the UI/agent never decides. This plan does not implement the agent path or the desktop Groups UI.

---

## 2. Current boundary (facts)

- Local profiles: the DSH host's `aios_profiles.json` storage file (in the DSH profile's storage domain, resolved at run time from platform/host configuration; no literal host path is recorded in this plan per REP-016), `docs/ONBOARDING.md`; `aios_preview_` keys and 50-free entitlement are local preview, not hosted identity.
- Real SMS OTP exists through the verified `glaude-harness-signup` Worker: `POST /api/verify/start {channel:'sms',destination}` and `POST /api/verify/check {channel:'sms',destination,code}`; Twilio credentials live in the Worker's Secrets Store binding. The desktop plugin reaches it via the local Identity MCP (`lib/verification.js`, `lib/identity-mcp.js`). This plan reuses the same verified route; it does not change that Worker.
- Email sender: Secrets Store bindings `SENDGRID_API_KEY` and `SENDGRID_APPROVED_SENDER` exist in the same store (the signup Worker uses them for email OTP). This plan binds them by reference to the new Worker. **Owner-approved sender for Glaude Gode (2026-12-29 UTC): `jason@glaudegode.com`; invitation email from name: Glaude Gode.**
- The delivered migration is `services/account-service/migrations/0001_init.sql` — the **phone-keyed** schema (8 tables + 8 indexes; 16 statements; `C-07`), applied to the new D1 per `services/account-service/VALIDATION.md` §3. The earlier email-keyed draft (paused T-792) is retired and was never applied as-is.
- The hosted account service and hosted acceptance page are delivered and live-verified as recorded history (header; `services/account-service/VALIDATION.md` §3–4; accept-page test B-10 passes, 12/12), and are under the active T-792/T-800 security hold and not accepted. Phase 2 desktop UI / Groups plugin, sharing grants and agent tools remain out of scope. Cloudflare OS has no stored named groups or invitation flow; it is a pattern reference only (see options plan §2 and the research notes). No Cloudflare OS code is copied.
- Security/governance facts: no DSH sandbox/policy escalation; `npm run check` and `npm run plan:check` exist; T-793 approved this slice's scope; T-790 (AI Gateway 50-free gate + customer API keys) is separate and not in this plan.

---

## 3. Scope and non-goals

### In scope (this slice)

1. New standalone Worker **`aios-account-service`** in `services/account-service/` plus a **new D1 database** `aios-account-service` (migrations in repo). The live signup Worker/D1 and other Cloudflare resources are untouched.
2. **Phone-only identity**: US phone normalization to E.164; SMS OTP sign-in/creation via the verified Twilio Verify route; sessions; no email sign-in/OTP.
3. **Users**: id, verified phone (unique), display name, optional contact email, plan `free`, timestamps.
4. **Agency groups**: create/list/detail; owner/admin/customer memberships; **co-owners allowed**; at least one active owner; role changes and removal with owner-preservation rules; roster only for owner/admin.
5. **Invitations**: owner/admin creates an invitation for an invited phone + delivery email + role (customer; admin by owner only); email-delivered link; single-use, hashed, expiring (7 days), phone-bound; pending/accepted/declined/expired/revoked; resend rotates token; revoke; audit events; email failure leaves it pending with a copy-link fallback.
6. **Hosted acceptance page** at `GET /invite/:token`: preview, send OTP to the bound phone, enter code, optional display name, accept or decline; truthful states; self-contained HTML/CSS/JS with no inline untrusted HTML.
7. **Sessions**: 256-bit random tokens (hash stored), 30-day expiry, Bearer for API and HttpOnly Secure SameSite=Lax cookie for the hosted page; revoke on logout; every protected request re-checks.
8. **Validation**: unit/integration tests against a real SQLite D1 adapter with fake OTP verifier and fake email sender; deployment of the new Worker + D1; live checks limited to non-messaging endpoints; completion validation evidence.

### Explicitly out of scope (do not build here)

Sharing grants (Milestone 2), desktop Groups UI / Profile sign-in / Host proxy (Phase 2), agent tools or prompts, AI Gateway 50-free request gate / customer API keys / billing (T-790), IdP sync (Google/Microsoft), platform-admin console, view-only/snapshot or public/agency links, shared collaborative workshop containers, templates, email-first identity or email OTP sign-in, account recovery/phone change, linking the hosted account to a local DSH profile, CORS for arbitrary web origins, deletion of groups (owner delete/transfer is a later slice), re-sharing.

---

## 4. Requirements (testable)

Each requirement is server-enforced unless stated. "MUST" is normative.

### Identity, OTP and sessions

- **REQ-001 (phone-only identity).** Accounts are keyed only by verified phone. Email is stored as contact/delivery only and never authenticates. There MUST be no email OTP, email magic-link sign-in, or account creation by email.
- **REQ-002 (normalization).** Accept US phone input (10 digits or `+1` + 10 digits, common separators) and store E.164 `+1XXXXXXXXXX`; reject non-US/invalid with 400. One E.164 value per user (UNIQUE).
- **REQ-003 (OTP start).** `POST /api/auth/otp/start {phone}` sends one SMS OTP via the verified signup Worker route (`POST /api/verify/start`, channel `sms`, destination E.164). The service MUST NOT generate, return or store the code. It stores a rate-limit record only. Response: `{ok:true, expiresIn}`. Provider failure maps to 502/503; never a session.
- **REQ-004 (OTP verify / create).** `POST /api/auth/otp/verify {phone, code, displayName?}` checks the code via `POST /api/verify/check` (same E.164). On `verified:true`, create the user if absent (display name default email-local? no — default `""`; optional provided name validated 1–120 chars), create a session, return `{ok:true, sessionToken, expiresAt, user}`. Wrong/expired code: 400; provider outage: 502/503; no session. The provider owns the code, its expiry and attempt limit; the service does not cache a verification result.
- **REQ-005 (throttle).** OTP starts are limited to **3 per phone per rolling 15 minutes**, counted in D1 `otp_starts` (failed sends do not consume a slot); 4th returns 429. The provider's own limits may be stricter. Applies to sign-in and to invitation OTP starts.
- **REQ-006 (sessions).** Token = at least 256 random bits (base64url); store only its SHA-256 hex. TTL 30 days. `Authorization: Bearer <token>` or cookie `aios_session` (HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age). A request is authenticated only if the hash exists, `revoked_at IS NULL` and `expires_at > now`. `POST /api/auth/logout` revokes the caller's session and clears the cookie.
- **REQ-007 (identity is never client-asserted).** No endpoint accepts a `userId`/role/group membership claim as proof. Roles are read from `group_members`; the user comes from the session; the invited phone comes from the invitation row, never from the accept request body.

### Groups and memberships

- **REQ-008 (create Agency).** `POST /api/groups {type:'agency', name}` (auth) validates name 1–80 chars with no control characters; atomically inserts `groups` + owner membership; returns the group with `role:'owner'`. Type must be `agency`.
- **REQ-009 (list).** `GET /api/groups` (auth) returns the caller's groups with role, status, joinedAt; only active memberships.
- **REQ-010 (detail and roster privacy).** `GET /api/groups/:id` (auth): owner/admin receive member list (displayName, role, status, joinedAt, masked phone/email); customers receive only group name/type and their own membership (no roster); non-members and unknown IDs get 404. No member list leak through error text.
- **REQ-011 (roles).** Roles: `owner`, `admin`, `customer`. Owner may invite an admin or customer, remove admins/customers, change roles, and grant/remove owner; admin may invite/remove **customers** only; customer may only read own membership. Only an owner may grant or remove the owner role.
- **REQ-012 (owner invariants).** Owners are peers. No operation may leave an Agency with zero active owners: the last active owner cannot be removed or demoted (409 with a clear message). Ownership transfer is promote another active member to owner, then step down. A batch change that would remove every owner is rejected (single-row operations must still enforce the invariant transactionally). Owner membership cannot be removed through customer/admin removal paths.
- **REQ-013 (remove / role change).** `PATCH /api/groups/:id/members/:userId {role}` and `DELETE /api/groups/:id/members/:userId` enforce REQ-011/012, return 403 for insufficient role, 404 for unknown/non-member group, 409 for the last-owner/owner-preservation conflict. Removal deletes the membership and writes `group_events`.
- **REQ-014 (invitations are pending, not membership).** Creating an invitation MUST NOT add a member. Only acceptance adds a membership. Duplicate active target phone in the group → 409; duplicate pending invitation for the same group + phone → 409; an account with that phone already existing is not disclosed and does not change the response.
- **REQ-015 (audit).** Append-only `group_events` and `invitation_events` record group created, invitation created/sent/send_failed/resent/revoked/declined/expired, member joined/removed/role_changed, with actor (user id or null), target and time. Events contain no token, hash, OTP or secret. The event for a decision is written in the same D1 batch as the decision where applicable.

### Invitations

- **REQ-016 (create).** `POST /api/groups/:id/invitations {phone, email, role}`; caller active owner/admin; phone normalized; email validated; `role` defaults `customer`, may be `customer` or `admin`; only owner may set `admin`. Creates `group_invitations` with: random token ≥256 bits (base64url), **only SHA-256 hash stored**, expiry `now + 7 days`, target phone E.164, delivery email, inviter, role, status `pending`, channel `email`; writes `created` event. No account-existence oracle: same response whether the phone has an account or not.
- **REQ-017 (delivery).** Sends the accept link by email via SendGrid using Secrets Store bindings (`SENDGRID_API_KEY`, `SENDGRID_APPROVED_SENDER`), **from name "Glaude Gode" and the owner-approved sender address `jason@glaudegode.com`** (the address comes from the `SENDGRID_APPROVED_SENDER` binding; no secret value in repo). Invite URL base = `PUBLIC_ORIGIN` if set, else request origin; path `/invite/<token>`. `Sent` only when SendGrid returns 202 (accepted, not delivered); update `last_sent_at`, `send_count`, write `sent`. If send fails, the invitation remains pending and the response returns `delivery:'failed'` plus the `inviteUrl` for the copy-link fallback, with a truthful message. No send means no token in logs.
- **REQ-018 (list).** `GET /api/groups/:id/invitations` (owner/admin; 403 for customer, 404 for non-member) lazily expires pending rows with `expires_at <= now` (status `expired`, event), then lists invitations without token/hash: id, role, status, masked phone/email, expiresAt, createdAt, lastSentAt, sendCount, acceptedBy/at. Customer never sees this route.
- **REQ-019 (resend).** `POST /api/groups/:id/invitations/:invitationId/resend` (owner/admin): only `pending` or `expired`; rotates token (new random + new hash), resets expiry to 7 days, clears accepted fields, status `pending`, increments send count after a provider-accepted send, writes `resent` and `sent`/`send_failed`. The old token MUST stop working (preview/accept 404/410). Accepted/declined/revoked → 409.
- **REQ-020 (revoke).** `POST /api/groups/:id/invitations/:invitationId/revoke` (owner/admin): only pending/expired; status `revoked`, event `revoked`; preview/accept afterwards 410. Accepted/declined/revoked → 409.
- **REQ-021 (preview).** `GET /api/invite/:token`: hash token; unknown → 404 generic; pending and not expired → `{ok:true, group:{name}, inviter:{displayName}, role, maskedPhone, maskedEmail, expiresAt, status:'pending'}`; accepted/declined/revoked/expired → 410 with a specific but non-disclosing message. No roster, member count or account-existence information.
- **REQ-022 (accept OTP start).** `POST /api/invite/:token/otp/start` (no session): token must be pending and not expired; sends SMS OTP to **the invitation's bound phone only** via the verified signup Worker route; applies the 3/15-min throttle per phone; returns `{ok:true, expiresIn}`; no code returned/stored.
- **REQ-023 (accept).** `POST /api/invite/:token/accept {code, displayName?}`: token pending and not expired; the phone is the invitation's bound phone (never client-chosen); verify code via the verified signup Worker route. On verified: **first** the user is created or matched by the bound phone in `ensureUserForAccept` (optional display name applied when supplied; new user without a name gets `""`; display name validated 1–120, no control characters), **then** in **one atomic batch** (D1 `batch`) the service conditionally updates the invitation `pending → accepted` only if still pending and not expired, inserts the membership with the invitation's role if absent, writes `member_joined` + invitation `accepted` events, and inserts the session row guarded by the accepted transition. If the conditional update changes 0 rows, the request returns 410 and grants nothing (no membership, no session). **Amended wording (owner decision D-11, 2026-12-29):** the delivered code creates/matches the user **before** the accept batch, not inside it; therefore a failed or racing accept can leave a `users` row for the bound phone with no membership and no session (no access is granted; the invitation stays pending or is already accepted). This is recorded as a known risk/follow-up (`OQ-agency-foundation-phase1-16`); **no product code change** is made under the T-792 security hold. Return `{ok:true, sessionToken, expiresAt, user, membership, group}`; set the session cookie. Single-use: a second accept is 410.
- **REQ-024 (decline).** `POST /api/invite/:token/decline`: pending and not expired → status `declined`, event `declined`, 200; already used/expired/revoked → 410/409. No OTP needed; no membership created.
- **REQ-025 (token hygiene).** Tokens are ≥256-bit random, URL-safe; only SHA-256 hashes at rest; single-use; expiring; bound to group + invited phone + delivery email + role; comparisons use the stored hash, never a client-supplied hash; tokens/hashes are never logged, never included in events, and never returned after creation/resend except the one-time invite URL to the inviter. No token checking that writes a grant before OTP verification.

### Hosted page, errors, limits

- **REQ-026 (hosted page).** `GET /invite/:token` serves a self-contained mobile-first HTML page (inline CSS/JS): loading, preview (Agency, inviter, role, masked phone, expiry), **Send code**, code input, optional name, **Accept invitation**, **Decline**; states for invalid/expired/used link, sending, verifying, accepted ("You're in. You've joined …"), errors. Untrusted strings are inserted with `textContent`, never `innerHTML`. No third-party resources. CSP: `default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`.
- **REQ-027 (errors).** JSON errors `{ok:false, error}` with 400/401/403/404/409/410/413/429/500/502/503 as applicable. Unknown IDs and non-members are 404; insufficient role is 403; never reveal which check failed to an unauthorized caller. No stack traces, SQL, tokens, codes or PII in errors. Uncaught errors → 500 generic.
- **REQ-028 (request hygiene).** Bodies must be JSON objects ≤ 8 KB; wrong content type/JSON → 400/413/415; methods checked (405); unknown API path → 404. No permissive CORS headers in this slice (same-origin page; future desktop calls go through the Host). Route params decode safely; no path traversal.
- **REQ-029 (no secrets / PII in logs).** No secret values in repo, config, tests, plan, responses or logs. Phone numbers are PII: masked in previews/rosters; full E.164 only where needed server-side (invitations, users, throttle) and in explicit API inputs.

### Deployment, tests, docs

- **REQ-030 (new resource only).** A new Worker `aios-account-service`, new D1 `aios-account-service`, migration `services/account-service/migrations/0001_init.sql`; bindings `DB`, `SENDGRID_API_KEY`, `SENDGRID_APPROVED_SENDER` (Secrets Store by reference; approved sender address `jason@glaudegode.com`, owner-provided 2026-12-29 UTC), env `VERIFY_BASE_URL` (default verified signup Worker URL), optional `PUBLIC_ORIGIN`. No change to the signup Worker or its D1.
- **REQ-031 (tests).** Node built-in test runner + `node:sqlite` D1 adapter (`prepare/bind/first/all/run/batch`), injected fake OTP verifier and fake email sender (no network, no real SMS/email). Required coverage in §9.
- **REQ-032 (docs).** `services/account-service/README.md` documents endpoints, bindings, deploy/test commands and limits; `docs/USERS_AND_GROUPS.md` and the options plan are updated only if approved decisions change. Manifest updated with API docs and validation commands.

---

## 5. Schema-first data contracts (D1 / SQLite)

> Artefact **A2**. Authoritative per-entity JSON Schemas: `spec/schemas/agency-foundation-phase1/*.schema.json` (draft 2020-12; owner decision D-2); research derivation map: `research/agency-foundation-phase1/03-specs/schemas/README.md`; justification and storage↔API crosswalk: `spec/schemas/agency-foundation-phase1/JUSTIFICATION.md`; forward migration: `services/account-service/migrations/0001_init.sql`; rollback: `services/account-service/migrations/0001_init.rollback.sql`. Schema-first order was followed for the delivered slice (contract frozen before handlers, §8 Step 1) and is re-asserted here; the independent documentation gate and schema gate are **MISSING** while this plan is `in_review` (`OQ-agency-foundation-phase1-13`; `schemaRefs.schemaGate.decision: "MISSING"`).

No foreign keys are assumed enforced; application code checks references. All timestamps are ISO-8601 UTC strings. `schema` is applied to the **new** D1 only. The block below is the delivered migration (8 tables + 8 indexes = **16 statements**, including `idx_group_invitations_expires`, which the earlier 15-statement plan block omitted; plan §5 drift fixed under AM-03).

```sql
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  phone_e164 TEXT NOT NULL UNIQUE,
  email TEXT,
  display_name TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'paid')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otp_starts (
  id TEXT PRIMARY KEY,
  phone_e164 TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('signin', 'invite')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_starts_phone ON otp_starts (phone_e164, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL DEFAULT 'agency' CHECK (type IN ('agency')),
  name TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS group_members (
  group_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'customer')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  invited_by TEXT,
  joined_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_group_members_user ON group_members (user_id);

CREATE TABLE IF NOT EXISTS group_invitations (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  inviter_user_id TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email')),
  target_phone_e164 TEXT NOT NULL,
  target_email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'customer')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'revoked', 'expired')),
  accepted_by TEXT,
  accepted_at TEXT,
  created_at TEXT NOT NULL,
  last_sent_at TEXT,
  send_count INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_group_invitations_pending
  ON group_invitations (group_id, target_phone_e164) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_group_invitations_group ON group_invitations (group_id, created_at);
CREATE INDEX IF NOT EXISTS idx_group_invitations_expires ON group_invitations (expires_at);

CREATE TABLE IF NOT EXISTS group_events (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  actor_user_id TEXT,
  event TEXT NOT NULL,
  target_user_id TEXT,
  detail TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_group_events_group ON group_events (group_id, at);

CREATE TABLE IF NOT EXISTS invitation_events (
  id TEXT PRIMARY KEY,
  invitation_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  actor_user_id TEXT,
  event TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_invitation_events_invitation ON invitation_events (invitation_id, at);
```

**Entities, keys, constraints and justification** (full table/column/constraint crosswalk with provenance ids and requirements: `spec/schemas/agency-foundation-phase1/JUSTIFICATION.md`):

| Entity | Schema file (JSON Schema 2020-12) | Identity / keys | Migration / rollback | Provenance / justification | Engine validation |
|---|---|---|---|---|---|
| User | `spec/schemas/agency-foundation-phase1/user.schema.json` | `users.id` PK; `users.phone_e164` UNIQUE | `services/account-service/migrations/0001_init.sql` / `services/account-service/migrations/0001_init.rollback.sql` | `ENT-USER`, `FLD-USER-*`, `DEC-001` (9.5B phone-only), `DEC-005` (9.11 Free) | `npm run account:test` → 12/12; `consistency-check.mjs` |
| Group | `spec/schemas/agency-foundation-phase1/group.schema.json` | `groups.id` PK | same migration / rollback | `ENT-GROUP`, `DEC-004` (9.3 W1 Agency-only), `FLD-GROUP-*`, `FLD-MEMBER-*` | same |
| Membership | `spec/schemas/agency-foundation-phase1/membership.schema.json` | `group_members` PK `(group_id, user_id)` | same | `ENT-GROUP-MEMBER`, `DEC-003` (9.4/9.6 roles), `FLD-MEMBER-*`, `CON-GROUP-MEMBERS-PK` | same |
| Member (roster view) | `spec/schemas/agency-foundation-phase1/member.schema.json` | view over `group_members` + `users` | same | `ENT-MEMBER`, `FLD-MEMBER-MASKED-*`, `DEC-010` | same |
| Invitation | `spec/schemas/agency-foundation-phase1/invitation.schema.json` | `group_invitations.id` PK; `token_hash` UNIQUE; partial unique pending `(group_id, target_phone_e164)` | same | `ENT-GROUP-INVITATION`, `DEC-002`, `FLD-INVITATION-*`, `CON-INVITATIONS-PENDING-PARTIAL-UNIQUE` | same |
| InvitationPreview | `spec/schemas/agency-foundation-phase1/invitation-preview.schema.json` | view over `group_invitations` + `groups` + `users` | same | `ENT-INVITATION-PREVIEW`, `CON-007`, `DEC-002`, `FLD-PREVIEW-MASKED-*` | same |
| OtpStart (internal) | `spec/schemas/agency-foundation-phase1/otp-start.schema.json` | `otp_starts.id` PK | same | `ENT-OTP-START`, `FLD-OTP-START-*`, `CON-OTP-STARTS-PHONE-INDEX` | same |
| Session (internal) | `spec/schemas/agency-foundation-phase1/session.schema.json` | `sessions.token_hash` PK | same | `ENT-SESSION`, `FLD-SESSION-*`, `CON-SESSIONS-USER-INDEX` | same |
| GroupEvent (internal) | `spec/schemas/agency-foundation-phase1/group-event.schema.json` | `group_events.id` PK | same | `ENT-GROUP-EVENT`, `FLD-GROUP-EVENT-*`, `CON-GROUP-EVENTS-GROUP-INDEX` | same |
| InvitationEvent (internal) | `spec/schemas/agency-foundation-phase1/invitation-event.schema.json` | `invitation_events.id` PK | same | `ENT-INVITATION-EVENT`, `FLD-INV-EVENT-*`, `CON-INVITATION-EVENTS-INVITATION-INDEX` | same |

**Schema-first evidence (honest):**

- **Entity schemas:** ten JSON Schemas mirror `spec/account-service-api.json` components (`user`→User, `group`→GroupSummary, `membership`→Membership, `member`→Member, `invitation`→Invitation, `invitation-preview`→InvitationPreview) or describe internal records (`otp-start`, `session`, `group-event`, `invitation-event`); each carries `$comment: "PROV: …"` citations. Every entity is a manifest `schemaRefs.entities[]` entry.
- **Engine validation (executed):** `npm run account:test` → 12/12 pass against real `node:sqlite` (Node v24.6.0) through the D1 adapter; `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` applies the forward migration (8 tables + 8 indexes), applies the rollback (0 tables + 0 indexes remain), compares every contract-exposed JSON Schema field-for-field with its OpenAPI component (identical after `$ref` normalization) and resolves every `PROV:` citation against `research/agency-foundation-phase1/provenance.json`. Real outputs: §27.
- **Schema gate (independent):** `MISSING` (`schemaRefs.schemaGate.decision: "MISSING"`). The recorded D1 apply (16 statements, 8 tables, 8 indexes) in `services/account-service/VALIDATION.md` §3 was **not re-queried** (`OQ-agency-foundation-phase1-07`); D1 dialect docs are not pinned (`CAP-005`, `OQ-agency-foundation-phase1-03`); a full JSON Schema 2020-12 semantic validator is not installed and no dependency may be added (`OQ-agency-foundation-phase1-14`). None of these is claimed as passed.
- **Rollback scope:** `services/account-service/migrations/0001_init.rollback.sql` drops the 8 indexes then the 8 tables of the new `aios-account-service` D1 in reverse creation order (16 statements). Destructive by design: stop traffic (the hold already bars redeploy) and take an export first if any data must be kept; it does not touch the signup Worker/D1 and never edits `0001_init.sql`.
- **Drift recorded, not silently fixed:** `0001_init.sql` is unchanged (delivered content preserved; inline `@prov` comments not added); per-construct citations live in `JUSTIFICATION.md` and schema `$comment`s. REQ-023 wording was amended to the delivered behaviour (owner D-11) rather than changing code under the hold.

**Notes (schema invariants):**
- `groups.created_by` is provenance, not authority; the owner role lives in `group_members`. Co-owners are rows with `role='owner'`.
- There is no stored plaintext token or OTP anywhere. `otp_starts` contains only phone + purpose + time for throttling; `sessions.token_hash` and `group_invitations.token_hash` store SHA-256 hex only.
- Invitations are bound to the invited phone + delivery email; the accepting phone comes from `target_phone_e164`.
- `expired` is reached lazily by invitation reads/sends/accepts: pending rows with `expires_at <= now` are updated to `expired` and an event is appended. The partial unique index only constrains `pending`, so an expired row does not block a new invitation for the phone.
- The last-owner invariant, single-use/concurrent accept guard and lazy expiry are **application-enforced** (conditional SQL inside a D1 batch), not DB triggers; they are specified in §21 and tested by B-06/B-08.
- **Rollback round-trip evidence:** §27 row C-09; **migration statement count:** §27 row C-07.

---

## 6. API and authority

**Machine-readable contract (authoritative): [`spec/account-service-api.json`](../spec/account-service-api.json)** — OpenAPI 3.1, version 0.1.0; 16 paths, 19 operations. It fixes every route, request/response field, auth scope and error code. Handlers MUST implement that contract. Any change to routes, fields, scopes or error codes is a contract change and requires the contract spec to be updated first (Step 1) and the plan re-reviewed; the contract is not delegated to implementation. The table and shapes below are explanatory and MUST not diverge from it.

Base: `https://aios-account-service.sparkling-sky-bb67.workers.dev/`. JSON in/out unless noted. Auth = session (Bearer or cookie).

| Method & path | Auth | Purpose | Key success / errors |
|---|---|---|---|
| `GET /api/health` | none | Liveness + DB probe | 200 `{ok:true, db:'ok'}`; 503 DB down |
| `POST /api/auth/otp/start` | none | Send sign-in OTP to phone | 200 `{ok, expiresIn}`; 400 phone; 429 throttle; 502/503 provider |
| `POST /api/auth/otp/verify` | none | Verify OTP, create/find user + session | 200 `{ok, sessionToken, expiresAt, user}`; 400 code; 429; 502/503 |
| `POST /api/auth/logout` | session | Revoke current session | 200 |
| `GET /api/me` | session | Current user + active memberships | 200; 401 |
| `POST /api/groups` | session | Create Agency; caller owner | 201; 400 |
| `GET /api/groups` | session | Caller's active groups | 200 |
| `GET /api/groups/:id` | member | Detail; roster only owner/admin | 200; 401; 404 non-member |
| `PATCH /api/groups/:id/members/:userId` | owner only | Change role (owner-preservation rules) | 200; 403; 409 last owner |
| `DELETE /api/groups/:id/members/:userId` | owner/admin | Remove member | 200; 403; 404; 409 last owner |
| `POST /api/groups/:id/invitations` | owner/admin | Create email-delivered, phone-bound invite | 201 `{ok, invitation, inviteUrl, delivery}`; 400; 403; 409 |
| `GET /api/groups/:id/invitations` | owner/admin | List invites (no tokens) | 200; 403; 404 |
| `POST /api/groups/:id/invitations/:invitationId/resend` | owner/admin | Rotate token + resend | 200 `{ok, inviteUrl, delivery}`; 409; 404 |
| `POST /api/groups/:id/invitations/:invitationId/revoke` | owner/admin | Revoke pending/expired | 200; 409 |
| `GET /api/invite/:token` | token | Invitation preview | 200; 404 unknown; 410 used/expired/revoked |
| `POST /api/invite/:token/otp/start` | token | Send OTP to bound phone | 200; 404; 410; 429; 502/503 |
| `POST /api/invite/:token/accept` | token + OTP | Accept, create user/membership/session atomically | 200; 400 code; 409/410; 502/503 |
| `POST /api/invite/:token/decline` | token | Decline | 200; 409/410 |
| `GET /invite/:token` | token | Hosted HTML accept page | 200 text/html; CSP headers |

**Authority matrix**

| Operation | Owner | Admin | Customer | Non-member / anonymous | Agent |
|---|---|---|---|---|---|
| Create Agency | ✅ authenticated user becomes owner | — | — | — | none in this slice |
| List own groups / own membership | ✅ | ✅ | ✅ | 401 | none |
| View roster / members | ✅ | ✅ | ❌ (own membership only) | 404 | none |
| Invite customer; resend/revoke | ✅ | ✅ | ❌ | 404 | none |
| Invite admin | ✅ | ❌ | ❌ | 404 | none |
| Remove customer | ✅ | ✅ | ❌ | 404 | none |
| Remove/demote admin | ✅ | ❌ | ❌ | 404 | none |
| Grant/remove owner; transfer | ✅ (owner-preservation rules) | ❌ | ❌ | 404 | none |
| Accept invitation | — | — | — | ✅ token + OTP to bound phone | none |

**Field names and shapes are fixed by `spec/account-service-api.json`** (`components.schemas`: User, GroupSummary, GroupDetail, Member, Invitation, InvitationPreview, requests and responses, and the 400/401/403/404/405/409/410/413/415/429/500/502/503 errors). Examples: User `{id, phone, displayName, email, plan, createdAt}`; GroupSummary `{id, type:'agency', name, role, status, createdAt, joinedAt}`; Invitation `{id, role, status, maskedPhone, maskedEmail, expiresAt, createdAt, lastSentAt, sendCount, acceptedBy, acceptedAt}`. `services/account-service/README.md` documents and repeats the contract; it is not a substitute for it.

---

## 7. Flows and invariants

1. **Owner bootstrap.** Jason signs in with his phone: `/api/auth/otp/start` → SMS → `/api/auth/otp/verify` → session. No pre-created account needed; first verified phone creates the user. He creates an Agency; the caller becomes its first owner. He can later promote a customer/admin to co-owner.
2. **Invite.** Owner (or admin for customer) posts `{phone, email, role}`. Validate/authorize → expire stale pending invites for that group+phone → reject active member / duplicate pending → insert invitation with hashed token + pending → write event → email link via SendGrid → if 202 mark sent; otherwise leave pending, return copy link and failure note. Response does not say whether the phone already has an account.
3. **Accept.** Invitee opens `GET /invite/:token` → `GET /api/invite/:token` preview (no PII beyond masked contact) → `POST /api/invite/:token/otp/start` → SMS OTP to **bound phone** → `POST /api/invite/:token/accept {code, displayName?}` → verify through the signup Worker route → **ensure the user row** by the bound phone (`ensureUserForAccept`: create or match; optional display name) → **atomic batch:** conditional accept (pending & unexpired), membership insert with the invitation role, `member_joined` + `accepted` events, session insert guarded by the accepted transition → session cookie + response. Failure at any step grants no membership or session; a failed or racing accept can leave a `users` row created by `ensureUserForAccept` before the batch (known risk/follow-up, owner decision D-11; `OQ-agency-foundation-phase1-16`; no code change under the hold). Replay gives 410. Two concurrent accepts: exactly one changes the invitation (guarded update changes=1); the other returns 410 and adds nothing.
4. **Resend / revoke / expire.** Resend rotates the token and invalidates the old link; revoke/decline/expire invalidate the token; every read/accept re-checks status and expiry; pending rows past expiry are moved to `expired` and emit `expired`.
5. **Audit.** Every membership and invitation decision writes actor/time/target/detail (detail contains no tokens). Events are append-only and never updated/deleted by the service.
6. **Revocation.** `POST /api/auth/logout` marks the session revoked. (Sharing/group-grant revocation is Milestone 2 and not in this slice.)
7. **Fail closed.** Twilio outage, SendGrid failure, DB error, invalid token, wrong code, used/expired/revoked invitation, or missing role → no access; never a fabricated success.

---

## 8. Detailed work breakdown

| Step | Work | Files / resources | Acceptance evidence |
|---|---|---|---|
| 0 | Owner approval of this detailed plan; independent plan review passes; manifest gate passes | this plan, manifest, `.review/` result | plan review decision pass; `npm run plan:check` PASS |
| 1 | **Contract first (no handlers before this):** write/freeze `spec/account-service-api.json` (OpenAPI 3.1) fixing every route, request/response field, auth scope and error code; validate the JSON and operation coverage; update manifest apiDocs. | `spec/account-service-api.json`; manifest | valid JSON; 16 paths/19 operations with responses; plan table matches; `npm run plan:check` PASS |
| 2 | Worker scaffold implementing only the frozen contract: routing, JSON helpers, error mapping, health, request limits; phone normalization/validation; sessions, passwordless OTP client; migration file | `services/account-service/{wrangler.jsonc,src/index.js,migrations/0001_init.sql,README.md}` | syntax checks; contract-route coverage test; health test; normalization/auth tests |
| 3 | Auth + user core: `otp_starts` throttle, `POST /api/auth/otp/start|verify`, user create/find by phone, session create/verify/logout, `/api/me` | same | tests: auth happy/wrong/throttle/session/401 |
| 4 | Groups + memberships: create/list/detail, roster privacy, invite role rules, role change/remove, owner-preservation invariants, group events | same | tests: authority matrix, last-owner conflict, co-owner transfer, removal |
| 5 | Invitations: create/list/resend/revoke; token hashing/expiry/rotation; email delivery via SendGrid with copy-link fallback; invitation events; no existence oracle | same | tests: lifecycle, single-use, expiry (clock), rotation, email failure, duplicate/active conflicts |
| 6 | Hosted acceptance: preview, OTP start to bound phone, atomic accept, decline, HTML page (safe DOM, CSP), session cookie | same | tests: OTP/accept happy, wrong phone not possible, wrong code, replay, concurrency (two accepts), page/XSS |
| 7 | D1 schema migration (new database only), worker config with bindings by reference, deployment via Cloudflare API (or wrangler with an approved token; no token in repo) | new D1 `aios-account-service`; new Worker `aios-account-service` | D1 id/Worker URL recorded; migration applied; health live |
| 8 | Local tests: `node:sqlite` D1 adapter, fake OTP verifier, fake email; full matrix §9; `npm run account:test`; update `npm run check` to include the service tests if appropriate (keep plugin checks passing) | `services/account-service/test/*`, `scripts/`/package scripts | `npm run account:test` PASS; `npm run check` PASS |
| 9 | Live verification without messaging: `/api/health` 200 + db ok; `GET /api/me` without session 401; unknown invite token 404; malformed request 4xx; no real email/SMS/invite sent | live Worker URL | recorded outputs; no secrets |
| 10 | Docs + manifest update: `services/account-service/README.md`, HTTP examples, bindings, limits; update T-792/T-794; record completion evidence | docs, board | completed-work review; owner review |

**Out of order:** none. If plan review finds a blocker, fix the plan and re-review before Step 1.

---

## 9. Validation method

### Plan-time and while building

- `npm run plan:check` — manifest schema 2.0 validation plus cross-field, existence, provenance, diagram, behaviour, journey, skills, task-gate and citation-appendix checks (`scripts/plan-gate.mjs`); an implementation plan in `in_review` status is valid while awaiting its fresh independent review.
- `npm run check` — existing plugin checks + plan gate + `npm run security:gate`; must stay green.
- **Contract check:** `spec/account-service-api.json` parses (OpenAPI 3.1.0, v0.1.0, 16 paths / 19 operations / 32 component schemas); every operation has responses; the handler `ROUTE_MANIFEST` covers every path/method in the contract and no undocumented route is added (test B-01). `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` re-asserts the counts and that each entity JSON Schema mirrors its OpenAPI component.
- `node --check services/account-service/src/index.js` (and any added modules) — syntax.
- `npm run account:test` — `node --test services/account-service/test/api.test.mjs`: 12 tests against real `node:sqlite` with the fake OTP verifier/email; no network.
- `node --test services/account-service/deploy/deploy.test.mjs` — 19 deployment-tooling tests (config contract, dry-run default, fail-closed, upload metadata, live-check evaluation, CLI args); no npm script exists for it, so the explicit command is recorded in the manifest `validationMethod.commands` / `completionValidation.commands` (§13, §23).
- `npm run security:gate` — workspace-blocking security/structure findings must be 0 (owner/host-blocked items are reported separately and are not resolved by this amendment).
- **Real outputs** for every command cited here: §27 citation verification appendix.

### Required test matrix

| Area | Cases (at least) |
|---|---|
| Phone identity | Valid US formats → E.164; invalid/foreign rejected; email cannot sign in/create; no email OTP route |
| Auth | OTP start/verify happy; wrong code; provider failure/outage; 3-per-15-min throttle including failed sends not counting; user created once per phone; session works/expires/revoked; `/api/me` 401 without session |
| Groups | Create/list; name validation; caller becomes owner; customer sees no roster; non-member 404; admin cannot grant owner/remove owner; last owner cannot leave/demote; co-owner promotion then step-down; role change/remove rules |
| Invitations | Create (owner customer/admin; admin customer only); duplicate active member 409; duplicate pending 409; no existence oracle; list hides tokens; resend rotates (old token dies, new works); revoke; decline; expired by clock → 410 and new invite allowed; 7-day expiry; accepted/declined/revoked resend 409 |
| Accept | OTP to bound phone only; wrong code denies and adds nothing; atomic accept creates user/membership/session/events; display name rules; user with existing phone is matched; replay 410; two concurrent accepts → exactly one success; membership role equals invitation role |
| Email | Success path (fake sender 202); failure path leaves pending + inviteUrl + delivery failed; no token in event/log/response except one-time URL; no real network in tests |
| Page | HTML 200, CSP headers, no inline untrusted HTML; preview textContent; page states; invalid/expired link message; token not reflected into HTML |
| Security | No secret values in repo/config/logs/test output; errors generic; 404 vs 403 rules; oversized/invalid JSON; method/path handling; cookie flags; hash-only storage verified by inspecting SQLite rows |
| Audit | Every required event written with actor/time; append-only (no update/delete paths); no token/code in detail |

### Completion validation (after implementation, before the human accepts)

Commands (recorded with outputs in the completion evidence; the delivered revision's historical results are in `services/account-service/VALIDATION.md` and `services/account-service/deployment-result.json`):
1. `node --check services/account-service/src/index.js` and any new modules.
2. `npm run account:test` — full matrix PASS (12/12).
3. `node --test services/account-service/deploy/deploy.test.mjs` — deployment-tooling suite PASS (19/19).
4. `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` — schema/contract mirror, migration + rollback round-trip, provenance citations and research bundle checks PASS.
5. `npm run plan:check`, `npm run check` and `npm run security:gate` — PASS.
6. Completed-work review gate (`completed-work-review`) under the live checklist recorded; no blocking failures. The recorded historical completed-work result (`.review/gate-result-agency-foundation-phase1-completed.json`, 32 checks: 28 pass, 4 advisory, 0 blocking, checklist 1.0 at review time) is history only; a delivery re-review under checklist 1.1 is **not done**.
7. Live checks (no messaging): `GET https://aios-account-service.sparkling-sky-bb67.workers.dev/api/health` → 200 `{ok:true, db:'ok'}`; `GET /api/me` without session → 401; `GET /api/invite/<invalid>` → 404; a malformed JSON POST → 400. Record status/body without secrets. These were recorded in `services/account-service/deployment-result.json`; they were **not re-executed** in this amendment session (`OQ-08`).
8. Inspect the deployed D1: the migration applied; tables/indexes present. **Do not** create a real invitation, send SMS/email, or call Twilio/SendGrid in completion checks without the owner's explicit go-ahead. Not re-queried in this session (`OQ-07`).
9. Evidence files: `services/account-service/VALIDATION.md`, `services/account-service/deployment-result.json`, `services/account-service/release-record.json`, test output, manifest gate PASS, review gate results, board updates; owner review. Only the human marks done.

**Security hold:** while T-792 / T-800 is active, completion validation steps that require a live call, a redeploy or messaging are **not authorized**; `vaultReady` is `true` (vault initialized; both credential refs configured in the Host credential seam), but a direct-shell `--dry-run` still reports Overall readiness NOT READY because only the approved host wrapper injects the refs for a run, the Watchdog runner/D1 host route are pending, and `--apply` remains blocked by the hold (§17–§18). Nothing in this amendment re-opens T-792 acceptance.

**Known coverage gaps (declared):** no real SMS or SendGrid call in automated tests or the initial live smoke; no end-to-end browser automation of the hosted page (source + DOM-level tests only in this slice); no load/concurrency test beyond two simultaneous accepts; no phone-number change/SIM-swap or account recovery; no security penetration test; D1 is the source of truth (no cache). These limits must be stated in the completion report.

---

## 10. Risks, rejected alternatives and accepted risks

- **Phone-only identity** means account recovery depends on controlling the phone number; phone-change recovery is out of scope and must be stated; lost-number customers cannot sign in until a future recovery flow.
- **OTP/SMS cost and delivery**: Twilio Verify limits rate; repeated starts cost money; throttle 3/15min; errors shown truthfully; no code ever stored by the service.
- **Email is delivery only**: a leaked invite email link without the phone OTP cannot accept; a compromised phone can. The invite link + OTP are both required.
- **Concurrency**: atomic accept guarded by a conditional update inside a batch; tests cover two simultaneous accepts; D1 batch semantics relied on (not Durable Objects).
- **No existence oracle**: identical creation response for known/unknown phones; public preview reveals only group/inviter/role/masked contacts.
- **Email failure**: invitation remains pending; owner gets a one-time copy link; note that copy-link is the same capability delivered via another channel.
- **Token leakage**: tokens are never logged or stored in plaintext; the one-time invite URL is returned to the inviter (as in any email invite system) and can be copied.
- **Scope creep**: sharing, desktop UI, agent tools, IdP sync, billing, delete/transfer of groups are explicitly out. Do not add them in this slice.
- **Policy/legal (owner signoff, not resolved by the plan author):** retention of phone numbers, invitation records and events; consent to send SMS/email to customers (e.g., Jeremy); data residency/privacy notices; terms for open-source patterns (Apache-2.0 license attribution only if code is copied — none is planned). These are recorded as outstanding policy items in the plan review, not silently accepted.
- **Rejected alternatives**: email-first identity (owner chose phone-only); one-step share-key redemption with grant before verification; reusable/time-unbounded invite links; storing OTP codes or plaintext tokens; client-trusted user IDs/roles; public directory search; local-only group store as the real invite (not cross-device); Durable Objects/Dynamic Workers/RPC (not needed for this slice); multi-tenant agency schema in Cloudflare OS (single deployment; no groups).
- **No AI Gateway / 50-free gate** here; T-790 remains separate. No customer API keys in this slice.

---

## 11. Plan review gate

- **Reviewer:** independent reviewer(s), not the author or repairer; the review uses the `plan-review` skill and the `review_gate_contract` checklist. **Checklist history (truthful):** the historical Phase 1 plan review was recorded under **39 items at review time**; at the start of the plan-standard amendment the live contract reported **43 items** (checklist 1.0); **after the DSH Host restart on 2026-12-29 UTC the live `review_gate_contract` serves checklist 1.1 — 55 items** (plan-applicable **48**, **35** blockers; completed-work-applicable **45**, **39** blockers) including `REP-018`–`REP-029` (`C-14`). Round 1 was reviewed under that live 55-item checklist and returned decision **fail** with 5 blockers (`REP-016`, `REP-026`, `REP-029`, `SEC-007`, `SEC-008`), recorded at `.review/gate-result-agency-foundation-plan-v2-round1.json`; this revision 3 repairs them. **Round 2** (fresh reviewers `plan3-mechanics-reviewer`, `plan3-repository-reviewer`, `plan3-security-reviewer`, `plan3-policy-router`; 48 assigned/48 returned; not the author/repairer or lead) reviewed revision 3 and returned decision **fail** with 2 blockers: `REP-029` (stale section 2 facts + mis-pointed gate-evidence C-ids; fixed in this corrected revision 3) and `SEC-008` (host-side AUD-02 copies still not swept/retired - an owner/host action), recorded at `.review/gate-result-agency-foundation-plan-v2.json`; policy/legal items were routed to the owner. Where a checklist item does not apply to a standalone Worker + D1 service, the reviewer records `pass` with explicit "not applicable" evidence; no blocker is skipped.
- **Artifacts (fresh review):** the round-1 result is `.review/gate-result-agency-foundation-plan-v2-round1.json` (decision fail, 5 blockers; authoritative history for revision 2, not hand-edited). The round-2 result is `.review/gate-result-agency-foundation-plan-v2.json` (decision fail, 2 blockers: `REP-029`, `SEC-008`; recorded 2026-12-29; authoritative history for revision 3's first round, not hand-edited). The round-3 result path is `.review/gate-result-agency-foundation-plan-v2-round3.json` (manifest `planReview.resultPath`), **not present yet**; the historical plan result `.review/gate-result-agency-foundation-phase1.json` and completed result `.review/gate-result-agency-foundation-phase1-completed.json` remain untouched recorded history and are **not** reused as approval of the amended text. Decision = pass only when no blocker fails. Policy/legal items are recorded as `needs_policy_legal_verification` for the owner's authorized signoff; they are not silently resolved.
- **Rule separation:** the author writes the plan; reviewers judge it; the builder implements; completion review is independent; only the human accepts. Builders may not change acceptance criteria in this plan; any change requires owner approval and re-review. The revision-2 author is `agency-plan-agent`; the revision-3 repairer/author is `plan-repair-agent`; round-1 was judged by separate fresh reviewers (none of the author, repairer, lead or builder). Round-2 reviewers will be freshly named by the lead and must exclude `agency-plan-agent`, `plan-repair-agent`, `lead` and the builder.
- **Plan status:** `in_review` in the manifest while awaiting the round-3 independent review. An `in_review` implementation plan is valid for the manifest gate; the manifest becomes `approved` only after an independent review records a passing result at `planReview.resultPath` under the live checklist, and both research/schema gates record `pass`. No product code is written for the amended items before that; the delivered revision's code is unchanged.

### 11.1 Role identities and authorship (recorded 2026-12-29 UTC)

| Role | Actual identity | Authored / responsible for |
|---|---|---|
| Owner / final acceptor | **Jason** (human) | Approved the options plan and decisions 9.1–9.4, 9.5B, 9.6–9.12; mandated the detailed plan, independent plan review, completion validation and manifest gate; alone accepts finished work. |
| Planner / author | **lead** (root agent; DSH session `session-1ddbc7b2-56a6-446e-9d92-6c1798362ef7`) | Research synthesis, approved options plan, detailed Phase-1 plan, manifests, `scripts/plan-gate.mjs`, `spec/plan-manifest.schema.json`, `plans/README.md`, `spec/account-service-api.json`; authored the original plan. Revision 2 was authored by `agency-plan-agent`; revision 3 was repaired by `plan-repair-agent` (see §25). |
| Builder | **lead** (root agent; same session) for Phase 1 implementation, unless the build task names another builder agent on the board before code | Will author `services/account-service/**`, tests, service README and deployment config per this plan; must not alter acceptance criteria or the frozen contract. |
| Independent plan reviewers | **mechanics-reviewer**, **repository-reviewer**, **security-reviewer**, **policy-router** (subagents; agent ids as shown; not the author) | Each authored only its assigned check returns for the plan-review checklist; no plan or code edits. Plan review dispatched 2026-12-29 UTC. |
| Independent completion verifiers | **mechanics-reviewer**, **repository-reviewer**, **security-reviewer**, **policy-router** (re-dispatched for the completed-work review; none is the builder) | Verified completion evidence against the completed-work checklist; returns in `.review/returns-completed/`, merged result `.review/gate-result-agency-foundation-phase1-completed.json`. |
| Quality gate lead | **lead** (root agent; same session) | Merges reviewer returns (`review_team_merge`) and records/checks the gate result (`review_gate_record`, `review_gate_check`); authors no reviewer verdicts. |
| Release operator | **lead** (root agent; same session) | Deploys the Worker and D1 only after the owner go-ahead and a passing plan review; records the Worker URL and D1 id on the board. The owner approves release. |

Separation: the plan authors (`lead` for the original plan; `agency-plan-agent` for revision 2; `plan-repair-agent` for revision 3) are not reviewers; reviewer returns come only from the named reviewer agents (round 1 was judged by separate fresh reviewers; round 2 uses freshly named reviewers excluding all three and the builder). The builder may not change acceptance criteria (REP-013); any change requires owner approval and re-review. No combined duty requiring an owner-approved exception is proposed (REP-015). If the build is delegated to a different agent, that agent's id is recorded on the board task before code begins.

---

## 12. Owner decisions

- **Already approved (2026-12-28):** Option B staged; 9.1–9.4, 9.5B phone-only identity, 9.6–9.12. This plan follows those decisions and does not reopen them.
- **No new blocking owner decision is requested by this plan.** API routes, request/response field names, auth scopes and error codes are fixed by [`spec/account-service-api.json`](../spec/account-service-api.json) and are not delegated. Implementation may choose error copy and masked-contact formatting, and table/index names within the schema, but must not diverge from the contract or requirements. Anything that would change a 9.x decision (e.g. adding email sign-in, adding sharing, changing co-owner rules, sending a real invite to Jeremy) requires the owner's explicit approval first.

---

## 13. Plan manifest

Companion: [`plans/agency-foundation-phase1.manifest.json`](agency-foundation-phase1.manifest.json) (schema `spec/plan-manifest.schema.json`, plan standard 2.0). Gate: `npm run plan:check` (also part of `npm run check`).

The manifest is **schemaVersion `"2.0"`** and records: the common fields (`planId`, `title`, `planFile`, `planType: "implementation"`, `status: "in_review"`, `owner`, `createdAt`, `openSourceRepos`, `apiDocs`, `validationMethod`, `completionValidation`, `planReview`), the T-800 blocks (`applicationStructure`, `secretsAndCredentials`, `deploymentAccess`), the plan-standard blocks (`research`, `schemaRefs`, `design`, `behaviourSpecs`, `journeyMap`, `skills`, `taskGates`, `citationAppendix`, `relatedBoard`) and the optional `securityHold` block. Concretely:

- **Open-source repo location:** `cloudflare/cloudflare-os` — `https://github.com/cloudflare/cloudflare-os`, commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (full hash from the research-note header; no local checkout path is recorded — REP-016/REP-017; upstream re-check `OQ-agency-foundation-phase1-01`), license Apache-2.0, usage "patterns/invariants only; no code copied".
- **API docs (single pinned list, D-3):** `kind: "contract"` — `spec/account-service-api.json` (authoritative OpenAPI 3.1.0, v0.1.0, 19 operations), `spec/desktop-shell-api.json`, `spec/desktop-app-manifest.schema.json`; `kind: "external"` — Cloudflare Workers, Cloudflare D1, Cloudflare API — D1, Twilio Verify, Twilio SendGrid v3 Mail Send (all **UNVERIFIED**, requirement stubs under `research/agency-foundation-phase1/pinned/`), plus repo docs `docs/ONBOARDING.md` (VERIFIED), `docs/DEVELOPER_API.md` (pin UNVERIFIED, not relied on) and `docs/reference/ai-os-ui-shell/README.md` (pin UNVERIFIED, not relied on). Full table: §22.
- **Research block:** `index: "research/agency-foundation-phase1/research.md"`, `provenance: "research/agency-foundation-phase1/provenance.json"`, `openQuestions: "research/agency-foundation-phase1/open-questions.json"`, `artifacts[]` (9 declared kinds, including `external-dependencies`), `gates.documentationGate.decision: "MISSING"` (`OQ-agency-foundation-phase1-13`).
- **Schema refs:** `schemaRefs.entities[]` (10 entities → `spec/schemas/agency-foundation-phase1/*.schema.json`), `schemaRefs.migrations[]` (`services/account-service/migrations/0001_init.sql` + `services/account-service/migrations/0001_init.rollback.sql`), `schemaRefs.schemaGate.decision: "MISSING"`.
- **Design:** `design.workflows[]` (W1–W6), `design.diagrams[]` (D-1–D-6, Mermaid, anchored in §21), `design.fileStructure[]` (61 existing paths, `action: "modify"`), `design.moduleMap[]` (10 modules), `design.parameterSource: "settings/cloudflare.json"` (= `applicationStructure.parameterSource`), `design.credentialRefs: ["CLOUDFLARE_API_TOKEN","CLOUDFLARE_ACCOUNT_ID"]` (= `secretsAndCredentials.credentialRefs`).
- **Acceptance / journey / skills / cards:** `behaviourSpecs[]` B-01–B-13, `journeyMap[]` J-01–J-25, `skills[]` 9 entries covering the six required roles, `taskGates[]` PC-01–PC-10 → board task ids `T-804`–`T-813`, `relatedBoard: {goalId: "G-179", taskIds: [T-804..T-813]}` (set-equal to `taskGates[].boardTaskId`), `citationAppendix` reconciled by the gate against §27.
- **Security hold:** `securityHold: {status: "active", acceptanceTask: "T-792", remediationTask: "T-800", remediationComplete: false, accepted: false, audit: "docs/audits/security-structure-audit-2026-12-29.md", releaseRecord: "services/account-service/release-record.json"}`.
- **Validation method:** `npm run plan:check`, `npm run check`, `npm run account:test`, `node --test services/account-service/deploy/deploy.test.mjs`, `node spec/schemas/agency-foundation-phase1/consistency-check.mjs`, `npm run security:gate`; **completion validation** adds `node --check services/account-service/src/index.js` and the non-messaging live health curl; checks and evidence in §9 and §27.
- **Plan-review gate:** `gate: "plan-review"`; round 1 (`.review/gate-result-agency-foundation-plan-v2-round1.json`) recorded decision fail with 5 blockers; round 2 (`.review/gate-result-agency-foundation-plan-v2.json`) recorded decision fail with 2 blockers (`REP-029`, `SEC-008`); this corrected revision 3 fixes the REP-029 defects and awaits the owner's AUD-02 host sweep for SEC-008; round-3 `resultPath: ".review/gate-result-agency-foundation-plan-v2-round3.json"` (**not yet recorded**); `checklistVersion: "1.1"` (live, 55 items); `revision: 3`; `status: "in_review"` until the round-3 review passes.

---

## 14. Evidence map

- Approved options and decisions: [`plans/users-groups-agency-plan.md`](users-groups-agency-plan.md) (owner approval 2026-12-28; decisions 9.1–9.4, 9.5B, 9.6–9.12); [`plans/users-groups-agency-plan.manifest.json`](users-groups-agency-plan.manifest.json). Plan-standard redefinition decisions: `docs/plan-redefinition/06-approved-decisions.md` (T-803 / G-182).
- Research bundle: `research/agency-foundation-phase1/research.md` (index), `research/agency-foundation-phase1/provenance.json` (148 entries, 27 sources), `research/agency-foundation-phase1/open-questions.json` (20 probes), `01-landscape.md` (MISSING content), `02-oss.md`, `03-specs/openapi.yaml` (pointer), `03-specs/schemas/README.md`, `03-specs/arazzo.yaml` (MISSING status), `04-capabilities.md`, `05-qualification.md`, `sources/README.md`, `pinned/README.md` + 5 pinned stubs (`pinned/cloudflare-workers.md`, `pinned/cloudflare-d1.md`, `pinned/cloudflare-api-d1.md`, `pinned/twilio-verify.md`, `pinned/sendgrid-mail-send.md`), `research/agency-foundation-phase1/external-dependencies.json` (canonical external-contract register for `Cloudflare Workers documentation`, `Cloudflare D1 documentation`, `Cloudflare API — D1`, `Twilio Verify API`, `Twilio SendGrid v3 Mail Send`, `Existing phone-OTP / local-preview onboarding boundary`, `Developer API guide (Harness docs)` and `Preserved AI OS UI Shell reference`).
- Schemas and rollback: `spec/schemas/agency-foundation-phase1/` (`user.schema.json`, `group.schema.json`, `membership.schema.json`, `member.schema.json`, `invitation.schema.json`, `invitation-preview.schema.json`, `otp-start.schema.json`, `session.schema.json`, `group-event.schema.json`, `invitation-event.schema.json`; `JUSTIFICATION.md`; `README.md`; `consistency-check.mjs`); `services/account-service/migrations/0001_init.rollback.sql`.
- Direction and boundary: [`docs/USERS_AND_GROUPS.md`](../docs/USERS_AND_GROUPS.md); [`docs/ONBOARDING.md`](../docs/ONBOARDING.md) (local profiles, phone OTP via signup Worker/Identity MCP, preview key).
- Cloudflare OS reference and plan invariants: [`research/cloudflare-os-workshops.md`](../research/cloudflare-os-workshops.md); [`research/cloudflare-os-people-sharing.md`](../research/cloudflare-os-people-sharing.md); [`research/cloudflare-os-plans.md`](../research/cloudflare-os-plans.md).
- Existing verified OTP route: the `glaude-harness-signup` Worker source (`src/otp.js` and `src/index.js` in that Worker's own repository at its deployed revision — referenced by repository and commit, resolved at run time, not by a literal host path) implementing `/api/verify/start` and `/api/verify/check`; Secrets Store binding names in that Worker's `wrangler.jsonc` (no values).
- Plan gate: [`scripts/plan-gate.mjs`](../scripts/plan-gate.mjs); [`plans/README.md`](README.md); [`spec/plan-manifest.schema.json`](../spec/plan-manifest.schema.json).
- Machine-readable API contract: [`spec/account-service-api.json`](../spec/account-service-api.json) (OpenAPI 3.1; 16 paths, 19 operations; validated JSON).
- Board: G-179; T-794 (this plan + review); T-792 (build; deployed and live-verified as recorded history; under security hold; awaiting owner acceptance); T-793 (approved options plan); G-182 / T-803 (plan-standard redefinition); PC-01..PC-10 = T-804..T-813 (plan-amendment task cards).
- Historical review results (do not edit; historical only): `.review/gate-result-agency-foundation-phase1.json`, `.review/gate-result-agency-foundation-phase1-completed.json`; round-1 independent review of revision 2 under the live checklist 1.1/55: `.review/gate-result-agency-foundation-plan-v2-round1.json` (decision fail, 5 blockers); round-2 independent review of revision 3: `.review/gate-result-agency-foundation-plan-v2.json` (decision fail, 2 blockers: `REP-029`, `SEC-008`); round-3 fresh review target (not yet recorded): `.review/gate-result-agency-foundation-plan-v2-round3.json`.

---

## 15. Owner policy guidance, settings and approved sender (owner-directed, 2026-12-29 UTC)

- **Policy advisor.** Owner instruction: policy/legal verification questions are routed to a specialized **Glaude Gode Policy Advisor** for recommended guidance; they are non-blocking and preferences/licensing questions become settings. Role: [`agents/glaude-policy-advisor.md`](../agents/glaude-policy-advisor.md). Recommended guidance: [`plans/policy-review-agency-foundation.md`](policy-review-agency-foundation.md). Editable defaults: [`settings/policy.json`](../settings/policy.json) (`status: recommended-defaults`, `editable: true`; not legal advice; owner remains final authority).
- **Approved sender.** The approved email for Glaude Gode is **`jason@glaudegode.com`** (owner-provided 2026-12-29 UTC). Invitation email (REQ-017) is sent from name **Glaude Gode** and that address via the `SENDGRID_APPROVED_SENDER` binding; no secret value is stored in the repo or settings file.
- **Headline settings (full detail in `settings/policy.json`; owner may edit):**
  - Email: transactional account/invitation email only; no marketing; owner/admin-initiated; invitations include inviter/Agency, expiry, a "why you received this" line and no roster; a real invitation (including Jeremy's) still requires the owner's explicit go-ahead. No further emails unless an owner/admin explicitly resends; opt-out is ignore/decline.
  - SMS: transactional OTP only via Twilio Verify (sign-in or accept after the person requests a code to the bound phone); no marketing; 3 starts per phone per rolling 15 minutes.
  - Masking: phone shows at most the last 4 digits and email masks the local part in previews, rosters and management lists; full phone appears only in the authenticated `/api/me` user object. No full phone/email/OTP/token/hash in logs or errors.
  - Retention targets: `otp_starts` deleted after 24 hours; sessions expire at 30 days and rows deleted within 7 days after expiry/revocation; users deleted or irreversibly anonymized within 30 days after a verified closure request; invitations kept 90 days after a terminal state (pending links expire at 7 days); group/invitation events kept 24 months and append-only. **The scheduled purge job is NOT implemented in this slice** (the frozen contract has no delete endpoint); these are targets for implementation. Counsel-confirm flags are recorded for users, invitations, events and notice.
  - Privacy: Cloudflare Worker + D1, Twilio, SendGrid are the processors; US preference and actual region to be recorded on deployment; notice placement on the accept page, invitation email footer and service docs; the full notice URL is an owner setting to publish.
  - Workspace policy: owner authorizes the new standalone Worker + new D1 for this project; the live signup Worker/D1 remain untouched; the later desktop Groups plugin gets its own plan and policy review. Marketplace: no submission in this slice; publisher identity is owner-set before any future submission.
  - Assets: hosted page is self-contained, system fonts only, no third-party icons/images/scripts/styles; verify at completion. Licensing: Cloudflare OS patterns only (Apache-2.0, commit `f348329`), no code copied so no attribution is triggered now; Twilio Verify and SendGrid are used via API under their terms; attribution is required if code is later copied.
- **Policy items remain advisory in the review result.** The Policy Advisor gives recommendations and records settings; it does not mark the review's 8 policy items as human-signed/passed. The plan-review gate passed with 0 blocking failures; these settings let implementation proceed without a policy dead end. The owner can edit `settings/policy.json` at any time.

---

## 16. Application path structure and file/module map

Owner-approved T-800 remediation (§R-5 of [`docs/audits/security-structure-audit-2026-12-29.md`](../docs/audits/security-structure-audit-2026-12-29.md)). The approved structure contract is [`docs/APPLICATION_STRUCTURE.md`](../docs/APPLICATION_STRUCTURE.md); the manifest records it under `applicationStructure` (`structureDoc`, `approvedRoots: ["."]`, the core `layout`, `parameterSource`, `pathResolution`).

- **Approved root.** The workspace repository root only (the folder containing `package.json`, `plans/`, `spec/`, `scripts/`, `services/`, `docs/`, `settings/` and `.dsh/`), resolved from platform configuration at run time. It is never written as a literal host path in an artifact, plan, manifest, doc, skill, script or evidence file.
- **Core layout.**

| Path | Purpose |
|---|---|
| `plans/` | Approved plans and companion manifests (this plan, the options plan, the policy review note). |
| `spec/` | Machine-readable contracts and schemas: `account-service-api.json` (authoritative OpenAPI 3.1), `plan-manifest.schema.json`, desktop shell/developer contracts. |
| `scripts/` | Repository checks and gates: plan gate, verify, security & structure scanner, sidecar check. |
| `services/account-service/` | This slice's Worker: `src/`, `migrations/`, `test/`, `wrangler.jsonc`, docs/records and deployment tooling under `deploy/`. |
| `docs/` | Operator/developer documentation, the approved instruction, the structure contract and audit evidence under `docs/audits/`. |
| `settings/` | Non-secret configuration and editable policy settings: `settings/cloudflare.json` (parameter source of truth) and `settings/policy.json`. Never secret values. |
| `.dsh/skills/` | Workspace skills that govern planning and delivery: `cloudflare-deploy-access` and `critical-security-audit`. |

- **Path resolution rule.** Every path cited in an artifact is repository-relative (or a Markdown link relative to the citing file). Executable tooling resolves the repository root from its own location (not from the current directory and not from a host-specific absolute path) and resolves configured paths against that root. Host-only locations (DSH profile, credential store, storage domains) are named by role, not by path. URLs are allowed; drive-letter absolute host paths are not. The earlier revision embedded host paths at the local-profiles fact (§2), the Cloudflare OS reference (§13) and the signup Worker source (§14); those are replaced with generic / URL+commit references (audit AUD-04, REP-016).
- **Parameter source: [`settings/cloudflare.json`](../settings/cloudflare.json).** It is the single source of truth for Cloudflare deployment parameters and holds non-secret values only:

| Key | Meaning |
|---|---|
| `accountId` | Cloudflare account that owns the new resources (non-secret identifier). |
| `workersDevSubdomain` | `workers.dev` subdomain of that account. |
| `workerName` / `workerUrl` | New standalone Worker name and its deployed URL. |
| `d1Name` / `d1Id` | New D1 database name and id. |
| `secretsStoreId` | Existing Secrets Store holding `SENDGRID_API_KEY` / `SENDGRID_APPROVED_SENDER`, bound by reference. |
| `verifyBaseUrl` | Existing verified signup Worker base URL for `/api/verify/start` and `/api/verify/check` (that Worker is untouched). |
| `publicOrigin` | Public origin used to build invitation links; falls back to the request origin when unset. |
| `credentialRefs.cloudflareApiToken` / `credentialRefs.cloudflareAccountId` | Credential ref names (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`). |
| `vault.schemaPath` | Repository-relative vault schema path (`vault/watchdog-schema.json`). |
| `observability` | `false` — invocation logging stays off because invitation tokens travel in request URL paths. |

- **No literal duplication.** The plan, skills and deployment tooling refer to `settings/cloudflare.json` keys instead of hardcoding the account id, subdomain, store id or URLs. `services/account-service/wrangler.jsonc` carries the Worker bindings by reference and must agree with the config; `settings/policy.json` carries editable policy/retention defaults; `services/account-service/deployment-result.json` and `VALIDATION.md` record the deployed revision's facts. The values printed in the header of this plan are the delivered revision's recorded facts; the config is the run-time source.
- **Relocation rule.** Out-of-path files owned by the project are relocated into the approved structure, never symlinked, junctioned or referenced through `link:`/`file:` dependencies (REP-017). The deployment tooling now lives at `services/account-service/deploy/` (formerly an out-of-repo temporary script; audit AUD-10) and the temporary copy is retired. External open-source references are pinned by URL and commit. Pre-existing DSH profile plugin links predate this slice and are host/platform configuration; their relocation is an owner/host action, not a workspace edit, and is tracked in the audit.

### 16.1 Module responsibilities (manifest `design.moduleMap[]`)

Line references to `services/account-service/src/index.js` are snapshot line numbers of the delivered revision, not a stability promise. Every module below exists in the repository and is referenced by the manifest.

| Module / file | Responsibility (purpose, entry point/export) | Requirements served | Depends on | Tests |
|---|---|---|---|---|
| `services/account-service/src/index.js` | The Worker: constants (30-day session, OTP 3/15 min, 7-day invitation, 8 KB body cap, approved sender, default verify URL), `ROUTE_MANIFEST` (19 method+path entries), validation/masking/token/cookie helpers, provider adapters (`createDefaultVerifier`, `defaultSendEmail`, `resolveSecret`), health/auth/session handlers, group/member/invitation handlers, lazy `expireInvitations`, `ensureUserForAccept`, hosted page `INVITE_PAGE_HTML`, router (`fetch`), `defaultApp` export. | REQ-001–REQ-030 | `spec/account-service-api.json`, `services/account-service/migrations/0001_init.sql`, `settings/cloudflare.json` | B-01–B-12 |
| `services/account-service/migrations/0001_init.sql` | Forward DDL for the new D1: 8 tables + 8 indexes = 16 statements (ISO-8601 UTC TEXT timestamps; CHECK constraints; partial unique pending invitation index; `idx_group_invitations_expires`). Unchanged in this amendment. | REQ-001, REQ-005, REQ-006, REQ-008, REQ-011, REQ-014, REQ-015, REQ-016, REQ-018 | — | B-01, B-03, B-05–B-08; consistency-check |
| `services/account-service/migrations/0001_init.rollback.sql` | Rollback for the new database only: drops the 8 indexes then the 8 tables in reverse creation order (16 statements); destructive by design; does not touch the signup Worker/D1. | EVIDENCE | `services/account-service/migrations/0001_init.sql` | consistency-check rollback round-trip (C-09) |
| `services/account-service/test/api.test.mjs` | 12 acceptance tests on `node:sqlite` with fake OTP verifier and fake email sender; no network. Includes contract-route coverage (B-01). | REQ-031 | `services/account-service/src/index.js`, `services/account-service/test/helpers.mjs`, `spec/account-service-api.json` | B-01–B-12 |
| `services/account-service/test/helpers.mjs` | SQLite D1 adapter (`prepare/bind/first/all/run/batch` over `node:sqlite` `DatabaseSync`) that applies the migration, plus fake verifier/sender harness. | REQ-031 | `services/account-service/migrations/0001_init.sql` | B-01–B-12 |
| `services/account-service/deploy/deploy.mjs` | Deployment tooling: reads parameters from `settings/cloudflare.json`; dry-run default; `--apply` through the approved credential route only; refuses when vault/credential readiness is absent; never prints secret values; never touches the signup Worker/D1. | REQ-030, TOOLING | `settings/cloudflare.json`, `services/account-service/wrangler.jsonc` | deploy tests 19/19 |
| `services/account-service/wrangler.jsonc` | Worker name, D1 `DB` binding id, Secrets Store bindings `SENDGRID_API_KEY` / `SENDGRID_APPROVED_SENDER` by reference, `VERIFY_BASE_URL`; agrees with `settings/cloudflare.json`. | REQ-030 | `settings/cloudflare.json` | B-01; deploy tests |
| `settings/cloudflare.json` | Single source of truth for non-secret Cloudflare parameters (account, subdomain, worker/d1 names and ids, secrets store, verifyBaseUrl, publicOrigin, credentialRefs, vault schema path, observability off). | REQ-030 | — | deploy tests; B-01 |
| `spec/account-service-api.json` | Authoritative OpenAPI 3.1.0 contract (v0.1.0): 16 paths / 19 operations / 32 component schemas / 13 shared error responses; amended metadata + `x-provenance`/`x-research-index` annotations only in this revision. | REQ-030 | — | B-01; consistency-check |
| `spec/schemas/agency-foundation-phase1/consistency-check.mjs` | Dependency-free consistency check: contract counts, schema↔OpenAPI mirror, migration counts, plan §5 SQL == migration, node:sqlite forward+rollback round-trip, provenance citation resolution, research bundle presence, 0 host-path mentions in the sanitized notes. | TOOLING, EVIDENCE | `spec/account-service-api.json`, `spec/schemas/agency-foundation-phase1/user.schema.json`, `services/account-service/migrations/0001_init.sql`, `services/account-service/migrations/0001_init.rollback.sql`, `research/agency-foundation-phase1/provenance.json`, `plans/agency-foundation-phase1.plan.md` | B-13 |

### 16.2 Delivered file structure (manifest `design.fileStructure[]`)

All paths below are repository-relative, inside the approved root `["."]`, and **exist on disk at amendment time**; the manifest uses `action: "modify"` for every one of them (the gate's `create` action is reserved for paths that are absent until build; this slice is already delivered and the amendment adds documentation/schema/research artifacts). Each path is traced to requirements or to `TOOLING`/`EVIDENCE`.

| Path | Action | Responsibility | Requirements |
|---|---|---|---|
| `plans/agency-foundation-phase1.plan.md` | modify | This amended plan (revision 3). | EVIDENCE |
| `plans/agency-foundation-phase1.manifest.json` | modify | Companion manifest, plan standard 2.0. | EVIDENCE |
| `plans/users-groups-agency-plan.md` | modify | Owner-approved options plan / decision record (amended by its own task). | EVIDENCE |
| `research/agency-foundation-phase1/research.md` | modify | Research index (single derivation point). | EVIDENCE |
| `research/agency-foundation-phase1/provenance.json` | modify | Machine-readable provenance register (148 entries, 27 sources, 20 open questions). | EVIDENCE |
| `research/agency-foundation-phase1/open-questions.json` | modify | Open-questions register with probes. | EVIDENCE |
| `research/agency-foundation-phase1/01-landscape.md` | modify | RS-1 landscape entry — content MISSING (honest). | EVIDENCE |
| `research/agency-foundation-phase1/02-oss.md` | modify | OSS prior art (`cloudflare/cloudflare-os`, Apache-2.0, patterns only). | EVIDENCE |
| `research/agency-foundation-phase1/03-specs/openapi.yaml` | modify | Research-derived contract pointer (not a second copy). | EVIDENCE |
| `research/agency-foundation-phase1/03-specs/schemas/README.md` | modify | Entity schema derivation map. | EVIDENCE |
| `research/agency-foundation-phase1/03-specs/arazzo.yaml` | modify | Arazzo workflow status — MISSING (applicable, not authored). | EVIDENCE |
| `research/agency-foundation-phase1/04-capabilities.md` | modify | Capability table CAP-001–CAP-010. | EVIDENCE |
| `research/agency-foundation-phase1/05-qualification.md` | modify | Qualification, licence position, gaps, error-envelope deviation. | EVIDENCE |
| `research/agency-foundation-phase1/sources/README.md` | modify | Source snapshot register (external snapshots MISSING). | EVIDENCE |
| `research/agency-foundation-phase1/pinned/README.md` | modify | Pinned docs index. | EVIDENCE |
| `research/agency-foundation-phase1/pinned/cloudflare-workers.md` | modify | UNVERIFIED requirement stub (pinned doc entry). | EVIDENCE |
| `research/agency-foundation-phase1/pinned/cloudflare-d1.md` | modify | UNVERIFIED requirement stub. | EVIDENCE |
| `research/agency-foundation-phase1/pinned/cloudflare-api-d1.md` | modify | UNVERIFIED requirement stub. | EVIDENCE |
| `research/agency-foundation-phase1/pinned/twilio-verify.md` | modify | UNVERIFIED requirement stub. | EVIDENCE |
| `research/agency-foundation-phase1/pinned/sendgrid-mail-send.md` | modify | UNVERIFIED requirement stub. | EVIDENCE |
| `research/cloudflare-os-people-sharing.md` | modify | Prior-art research note (sanitized in place; 0 host-path mentions). | EVIDENCE |
| `research/cloudflare-os-plans.md` | modify | Prior-art research note (sanitized in place). | EVIDENCE |
| `research/cloudflare-os-workshops.md` | modify | Prior-art research note (sanitized in place). | EVIDENCE |
| `spec/account-service-api.json` | modify | Authoritative contract; metadata + provenance annotations only in this revision. | REQ-030 |
| `spec/schemas/agency-foundation-phase1/user.schema.json` | modify | User entity JSON Schema (mirrors `User`). | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/group.schema.json` | modify | Group entity JSON Schema (mirrors `GroupSummary`). | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/membership.schema.json` | modify | Membership entity JSON Schema (mirrors `Membership`). | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/member.schema.json` | modify | Member roster-view JSON Schema (mirrors `Member`). | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/invitation.schema.json` | modify | Invitation entity JSON Schema (mirrors `Invitation`). | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/invitation-preview.schema.json` | modify | InvitationPreview JSON Schema (mirrors `InvitationPreview`). | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/otp-start.schema.json` | modify | Internal `otp_starts` record schema. | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/session.schema.json` | modify | Internal `sessions` record schema. | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/group-event.schema.json` | modify | Internal `group_events` audit record schema. | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/invitation-event.schema.json` | modify | Internal `invitation_events` audit record schema. | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/JUSTIFICATION.md` | modify | Table/column/constraint → provenance crosswalk. | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/README.md` | modify | Schema pack index and validation evidence. | EVIDENCE |
| `spec/schemas/agency-foundation-phase1/consistency-check.mjs` | modify | Dependency-free consistency/rollback check (runnable). | TOOLING, EVIDENCE |
| `spec/desktop-shell-api.json` | modify | Local Harness/desktop developer contract (not relied on by Phase 1). | EVIDENCE |
| `spec/desktop-app-manifest.schema.json` | modify | Local Harness app descriptor JSON Schema (not relied on by Phase 1). | EVIDENCE |
| `services/account-service/src/index.js` | modify | The Worker (router, auth, handlers, hosted page, provider adapters). | REQ-001, REQ-002, REQ-003, REQ-004, REQ-005, REQ-006, REQ-007, REQ-008, REQ-009, REQ-010, REQ-011, REQ-012, REQ-013, REQ-014, REQ-015, REQ-016, REQ-017, REQ-018, REQ-019, REQ-020, REQ-021, REQ-022, REQ-023, REQ-024, REQ-025, REQ-026, REQ-027, REQ-028, REQ-029, REQ-030 |
| `services/account-service/migrations/0001_init.sql` | modify | Forward schema (8 tables + 8 indexes = 16 statements); unchanged in this amendment. | REQ-001, REQ-005, REQ-006, REQ-008, REQ-011, REQ-014, REQ-015, REQ-016, REQ-018 |
| `services/account-service/migrations/0001_init.rollback.sql` | modify | Rollback for the new database only (8 indexes + 8 tables dropped, 16 statements). | EVIDENCE |
| `services/account-service/test/api.test.mjs` | modify | 12 API acceptance tests. | REQ-031 |
| `services/account-service/test/helpers.mjs` | modify | `node:sqlite` D1 adapter + fake verifier/sender harness. | REQ-031 |
| `services/account-service/deploy/deploy.mjs` | modify | Deployment tooling (dry-run default; `--apply` through approved route only). | REQ-030, TOOLING |
| `services/account-service/deploy/deploy.test.mjs` | modify | 19 deployment-tooling tests. | REQ-030, TOOLING |
| `services/account-service/wrangler.jsonc` | modify | Bindings by reference; agrees with `settings/cloudflare.json`. | REQ-030 |
| `services/account-service/README.md` | modify | Endpoints, bindings, test/deploy commands, limits. | REQ-032 |
| `services/account-service/VALIDATION.md` | modify | Completion-validation record (updated for the amended counts). | REQ-032, EVIDENCE |
| `services/account-service/release-record.json` | modify | Release record including active `securityHold`. | EVIDENCE |
| `services/account-service/deployment-result.json` | modify | Recorded live-check results and migration statement count. | EVIDENCE |
| `settings/cloudflare.json` | modify | Parameter source of truth (non-secret). | REQ-030 |
| `settings/policy.json` | modify | Editable policy defaults (approved sender, masking, retention targets). | REQ-017 |
| `scripts/plan-gate.mjs` | modify | Manifest gate (plan standard 2.0). | TOOLING |
| `scripts/security-structure-check.mjs` | modify | Security/structure scanner (`--gate`). | TOOLING |
| `.dsh/skills/cloudflare-deploy-access/SKILL.md` | modify | Approved deployment route / credential-ref skill. | TOOLING |
| `.dsh/skills/critical-security-audit/SKILL.md` | modify | Security/structure audit skill. | TOOLING |
| `.dsh/skills/planning-runbook/SKILL.md` | modify | Pinned adapted Loop 1 planning runbook skill. | TOOLING |
| `.dsh/skills/schema-first/SKILL.md` | modify | Pinned adapted schema-first skill. | TOOLING |
| `docs/APPLICATION_STRUCTURE.md` | modify | Approved structure contract. | EVIDENCE |
| `package.json` | modify | Scripts (`plan:check`, `account:test`, `check`, `security:gate`, …); no dependencies. | TOOLING |

### 16.3 Requirements → files trace

| Requirement group | Files (action: modify — delivered and present) | Acceptance evidence |
|---|---|---|
| REQ-001–REQ-007 identity / OTP / sessions | `services/account-service/src/index.js`; `services/account-service/migrations/0001_init.sql` (`users`, `otp_starts`, `sessions`); `spec/account-service-api.json`; `docs/ONBOARDING.md` (existing route) | B-03, B-04, B-12 |
| REQ-008–REQ-015 groups / members / audit | `services/account-service/src/index.js`; `services/account-service/migrations/0001_init.sql` (`groups`, `group_members`, `group_events`, `invitation_events`); `spec/account-service-api.json` | B-05, B-06, B-11 |
| REQ-016–REQ-025 invitations / accept | `services/account-service/src/index.js`; `services/account-service/migrations/0001_init.sql` (`group_invitations`, `invitation_events`, `users`, `group_members`, `sessions`); `spec/account-service-api.json`; `services/account-service/wrangler.jsonc`; `settings/policy.json` | B-07, B-08, B-09, B-12 |
| REQ-026 hosted page | `services/account-service/src/index.js` (`INVITE_PAGE_HTML`, page handler) | B-10 |
| REQ-027–REQ-029 errors / request hygiene / no secrets-PII in logs | `services/account-service/src/index.js` (router, helpers, `assertOnlyKeys`, `readJson`, masking) | B-02, B-11 |
| REQ-030 new resources / bindings | `services/account-service/wrangler.jsonc`; `settings/cloudflare.json`; `services/account-service/deploy/deploy.mjs`; `services/account-service/deploy/deploy.test.mjs`; `spec/account-service-api.json`; `services/account-service/migrations/0001_init.sql` | B-01, B-13; deploy tests 19/19; recorded deployment |
| REQ-031 tests | `services/account-service/test/api.test.mjs`; `services/account-service/test/helpers.mjs`; `package.json` | B-01–B-12 (`npm run account:test` 12/12) |
| REQ-032 docs | `services/account-service/README.md`; `services/account-service/VALIDATION.md`; `docs/APPLICATION_STRUCTURE.md` | B-13 (docs presence check) |
| Research / schema / plan-standard evidence (`EVIDENCE`) | `research/agency-foundation-phase1/*` (all listed paths above); `spec/schemas/agency-foundation-phase1/*`; `services/account-service/migrations/0001_init.rollback.sql`; `plans/agency-foundation-phase1.plan.md`; `plans/agency-foundation-phase1.manifest.json`; `plans/users-groups-agency-plan.md`; `services/account-service/VALIDATION.md`; `services/account-service/release-record.json`; `services/account-service/deployment-result.json`; `docs/APPLICATION_STRUCTURE.md` | §27 citation appendix |
| Tooling (`TOOLING`) | `scripts/plan-gate.mjs`; `scripts/security-structure-check.mjs`; `spec/schemas/agency-foundation-phase1/consistency-check.mjs`; `services/account-service/deploy/deploy.mjs`; `services/account-service/deploy/deploy.test.mjs`; `package.json`; `.dsh/skills/planning-runbook/SKILL.md`; `.dsh/skills/schema-first/SKILL.md`; `.dsh/skills/cloudflare-deploy-access/SKILL.md`; `.dsh/skills/critical-security-audit/SKILL.md` | §27 citation appendix; §25 |

**Orphan check:** every module in §16.1 appears in a trace row and in the manifest `design.moduleMap[]`; every path in §16.2 is referenced literally in this plan; no requirement group is without files.

## 17. Secrets, vault and credential handling

Owner-approved T-800 remediation (§R-3/R-4/R-6 of the audit; review-gate items SEC-007 and SEC-008). **Vault / credential-seam only.**

- **Source of truth.** Credentials come only from the **DSH Host credential service / owner-only Vault** (the built-in secrets vault behind the owner-only desktop Vault and the `/api/watchdog-admin/credentials` routes), with the dependency-hygiene vault (`vault/watchdog-schema.json`, role tokens/MAC approvals) as the role layer. The manifest records this under `secretsAndCredentials` (`source`, `credentialRefs`, `fileReadsAllowed: false`, `ownerEntryOnly: true`, `sweepRule`).
- **Credential refs.** `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` only (names in `settings/cloudflare.json.credentialRefs`). Agent-created credential requests are limited to those two refs; the owner saves the value in the secure Host window. Agents see only set/not-set or masked metadata, never a value.
- **Owner-only secure entry.** The owner enters, confirms and rotates credential values through the owner secure entry surface. Agents, scripts, skills and deployment tooling never see the value; they request a ref or consume it through the host wrapper/credential seam.
- **No secret-file reads.** No agent, script, skill or deployment procedure may read a host secrets/parameter file (environment files, token files, credential backups or copies), and no admin key may be taken from disk. The historical deployment did read a host secret/parameter file and used a Cloudflare account admin key held there: that is the **obsolete route** recorded as AUD-01/AUD-09 in the audit and the reason for the T-800 security hold. It is prohibited and retired; the `cloudflare-deploy-access` skill is rewritten to the approved route. No secret value was printed, stored or committed, and the 45-minute minted token was revoked (only its id recorded).
- **Sweep rule — never replicate.** Stray secret/parameter files are swept into the vault/credential seam by owner value entry and then retired: the files are deleted and a disposal record lists only path, ref name, disposition and date (no values). Nothing is copied, duplicated or moved into another location in the repo. The workspace `.gitignore` baseline keeps environment/token/credential files out of version control while allowing `*.example` placeholders. **In-repo token-bearing generated file disposed (SEC-008):** `extensions/aios-companion/config.js` (229 B, generated by the sidecar bridge with the local bridge token; size and structure checked programmatically, the value never printed or recorded) was deleted on 2026-12-29 UTC and the embedded development token retired; the disposal record is `docs/audits/disposal-record-2026-12-29.md` (DISPOSAL-2026-12-29-01: repository-relative path, token reference name only, size, disposition, date). `sidecar/bridge.mjs` now stages the unpacked extension and generates `config.js` outside the repository in a DSH storage directory (`AIOS_COMPANION_STAGING_DIR` may override it) and refuses any in-repository config/staging path. **Scanner coverage (landed 2026-12-29 UTC):** `scripts/security-structure-check.mjs` `TARGET_DIRS` now includes `extensions` and `sidecar` (plus plans, docs, spec, scripts, services, settings, .dsh/skills); its content rule detects token-bearing generated artifacts (an `AIOS_COMPANION_CONFIG` assignment with a token literal; a generated config under `extensions/`; a token-keyed quoted literal of at least 32 characters) and reports them as workspace-blocking `IN-REPO-SECRET-FILE` findings (pattern/size only; the token value is never printed). `node --test scripts/security-structure-check.test.mjs` passes 16/16 (5 new tests); `npm run security:gate` scans 88 artifact text files with 0 workspace-blocking findings and 0 findings in `extensions/` or `sidecar/` (§27 C-12, C-32, C-33). Remaining AUD-02 items are host-side files outside the repository; the owner sweeps/retires them through the vault/credential seam and records disposal without values.
- **Readiness (`vaultReady: true`; owner entry completed 2026-12-29).** The vault schema path is `vault/watchdog-schema.json` (per `settings/cloudflare.json`). It is **present** (768 B, written 2026-12-29 07:05:47 UTC): `vault_status` returns `ok:true`, schemaDigest `2b20d825ccb55622906b03604733cd8dfdeaf836a6fcc10c6812cb3d5bc15b06`, roles `coder`, `planner`, `researcher`, `watchdog`, audit `n=3`, and no issued records. In the Host credential seam (read-only metadata, never values; re-checked 2026-12-29 ~08:40 UTC) **both required refs are now configured**: `CLOUDFLARE_API_TOKEN` configured=true (source=file) and `CLOUDFLARE_ACCOUNT_ID` configured=true (source=file); masked values are not recorded. The owner entry/confirmation action was completed on 2026-12-29, and the manifest records `deploymentAccess.vaultReady: true`. A direct-shell `node services/account-service/deploy/deploy.mjs --dry-run` still prints `Vault readiness: READY` and `Overall readiness: NOT READY`, lists both credential refs as NOT SET in the *process environment*, exits `2`, and makes no network call — expected, because the **approved host wrapper** (with the Watchdog admin runner when active) is the sole injector of the two refs into a run's process environment and owns short-lived token revocation in its `finally`; a direct shell never holds the values. The Watchdog admin runner/Cloudflare adapter remain inactive (activation status: runner false, cloudflare false, github false; approval routing and owner approval surface enabled), so the approved D1 host route is still pending and `--apply` remains blocked by the T-792/T-800 hold. **Preflight:** before any build/deploy work that needs Cloudflare access, `vault_status` and credential readiness must be operational and the required refs configured; otherwise **STOP** and report the blocker to the owner. Do not fall back to a host file or an admin key from disk. Remaining owner steps: run the approved host wrapper/runner for any authorized `--apply` and confirm the approved D1 route; sweep/retire the remaining host-side AUD-02 files and decide rotation for values exposed to the historical route; relocate profile plugin links (T-800).
- **Rotation and revocation.** Use least-privilege, short-lived credentials; revoke short-lived tokens in `finally` and record only the token id. The owner should consider rotating any value exposed to the historical file-read route after the vault migration.
- **No secret values in artifacts.** This plan, the manifest, `settings/cloudflare.json`, the skill, docs, evidence and tooling contain no secret values; the ids and URLs in `settings/cloudflare.json` are resource identifiers, not credentials.

## 18. Deployment access, tooling and release

Owner-approved T-800 remediation (§R-4/R-6/R-8 of the audit; review-gate items SEC-007, SEC-008, REP-016, REP-017). The manifest records this under `deploymentAccess`.

- **Approved route.** Cloudflare API with an owner-approved credential reference; the Watchdog-admin runner when active. Scopes: **Workers Scripts Read/Write** and **Secrets Store Read/Write** (least privilege; D1 Read/Write are intentionally excluded from the Worker-upload token). Credential ref: `CLOUDFLARE_API_TOKEN`; token TTL **45 minutes**; approval: **owner**; revocation: revoke short-lived tokens in `finally`, record the token id only. The route is fixed only when the vault/credential readiness preflight passes (§17); the vault and both credential refs are now ready (`vaultReady: true`), while the approved host wrapper/runner run and the approved D1 host route remain pending.
- **Tooling in the repo: [`services/account-service/deploy/`](../services/account-service/deploy/).** The deployment tooling is relocated into the repository and is in review scope. It reads parameters from `settings/cloudflare.json`, takes credentials only from the approved credential-ref route (never from a host secret/parameter file; no admin key from disk), defaults to `--dry-run` printing the ordered plan and required credential refs, and requires `--apply` for action through the approved host route. It refuses to act when vault/credential readiness is absent, never prints or writes secret values, never touches the signup Worker/D1, and sends no real SMS/email/invitation. The former out-of-repo temporary script is retired; no symlink or junction substitutes for the relocation.
- **Known D1 API-token quirk.** A minted API token holding D1 Read + D1 Write still receives 401/10000 Authentication on the D1 REST endpoints (recorded in `.dsh/skills/cloudflare-deploy-access/SKILL.md`). D1 list/create/query and migration application therefore go through the owner-approved credential reference or the Watchdog-admin runner when active — **never** through an admin key read from a host file. Worker upload uses a multipart `PUT` with `metadata` JSON (main module, compatibility date, bindings) and one module part per file; Secrets Store bindings (`type: "secrets_store_secret"`, store id, secret name) require Secrets Store Read + Write on the uploading token; D1 migrations are applied statement by statement; `workers.dev` is enabled for the Worker; live checks are non-messaging only (health 200 db ok, `/api/me` 401 without session, unknown invite 404, malformed JSON 400).
- **Evidence.** Tooling writes `services/account-service/deployment-result.json` (ids, statuses and redacted live-check results only); `services/account-service/VALIDATION.md`, `release-record.json` and `.review/` results cite repository-relative paths. No secret value, token value or host absolute path is recorded.
- **Release status and security hold.** The delivered revision was deployed and live-verified (2026-12-29 UTC), with the plan review and completed-work review passed as recorded in the header. Per **T-800** that release is now under a **security hold**: `services/account-service/release-record.json` carries `securityHold`, and T-792 must not be accepted as done until the remediation is complete and independently verified. Remediation is **in progress — not complete**. Measured state (2026-12-29 ~08:40 UTC): the vault is initialized (`vault/watchdog-schema.json` present; `vault_status` ok with schemaDigest `2b20d825…`, roles `coder`/`planner`/`researcher`/`watchdog`, audit `n=3`); both required credential refs are now configured in the Host credential seam (metadata only; source=file; masked values not recorded) — `CLOUDFLARE_API_TOKEN` configured=true and `CLOUDFLARE_ACCOUNT_ID` configured=true; the owner entry/confirmation action completed on 2026-12-29 and `deploymentAccess.vaultReady` is now `true`. A direct-shell `--dry-run` still reports `Vault readiness: READY` / `Overall readiness: NOT READY` and exits `2` because the refs are present in the credential seam but not in the process environment; the approved host wrapper (runner when active) is the sole injector, the Watchdog runner/Cloudflare adapter remain inactive, the approved D1 host route is still pending, and `--apply` remains blocked by the T-792/T-800 hold. The in-repo generated extension config was disposed and the bridge now stages outside the repository (§17); the owner still must run any authorized deploy through the approved host wrapper/runner and confirm the D1 route, sweep/retire the remaining host-side AUD-02 files, decide rotation, and relocate profile plugin links. No further deployment or redeploy is authorized while the security hold is active — regardless of `vaultReady: true` — and any redeploy requires the approved host wrapper/runner run, a fresh passing gate for the changed revision and owner confirmation. Only the human owner accepts finished work.

---

## 19. Research and provenance

> Artefact **A1** (AM-02), applied 2026-12-29 UTC under the approved plan-standard redefinition.
> **Index:** `research/agency-foundation-phase1/research.md` — the single derivation point.
> **Provenance register:** `research/agency-foundation-phase1/provenance.json` (148 entries, 27 sources, 20 open questions; statuses: 131 `VERIFIED`, 6 `INFERRED`, 8 `UNVERIFIED`, 3 `MISSING`).
> **Open questions:** `research/agency-foundation-phase1/open-questions.json` (`OQ-agency-foundation-phase1-01` … `-20`, each with a probe; the register is this file and provenance entries reference it via `openQuestion`).
> **Pinned docs index:** `research/agency-foundation-phase1/pinned/README.md`; external stubs listed in §22.

**Research bundle (declared in manifest `research.artifacts[]`; all paths exist):**

| Kind | Artefact path | Status / note |
|---|---|---|
| (index) | `research/agency-foundation-phase1/research.md` | present — index, source register, provenance list, derivation map, capability summary, open questions, hold note |
| (register) | `research/agency-foundation-phase1/provenance.json` | present — machine-readable mirror of the index |
| (open questions) | `research/agency-foundation-phase1/open-questions.json` | present — 20 open questions with probes |
| `landscape` | `research/agency-foundation-phase1/01-landscape.md` | **MISSING content** — RS-1 five-leader landscape not researched in this offline session (`OQ-agency-foundation-phase1-11`) |
| `oss` | `research/agency-foundation-phase1/02-oss.md` | present — `cloudflare/cloudflare-os` @ `f348329877d85e98087aa80f5ff984f1d20b2b67`, Apache-2.0, patterns only; upstream re-check `OQ-agency-foundation-phase1-01` |
| `openapi` | `research/agency-foundation-phase1/03-specs/openapi.yaml` | present as a research-derived **pointer** to the authoritative `spec/account-service-api.json` (not a duplicate contract) |
| `schemas` | `research/agency-foundation-phase1/03-specs/schemas/README.md` | present — entity → authoritative schema → OpenAPI component → table → provenance map (no duplicate copies, D-2) |
| `arazzo` | `research/agency-foundation-phase1/03-specs/arazzo.yaml` | **MISSING** — applicable (multi-step journeys exist) but not authored; status file + probe `OQ-agency-foundation-phase1-12`; hand-authoring without a generator/validator rejected (`REJ-010`) |
| `capabilities` | `research/agency-foundation-phase1/04-capabilities.md` | present — `CAP-001`–`CAP-010` with basis and status |
| `qualification` | `research/agency-foundation-phase1/05-qualification.md` | present — adopt/adapt/reject, licence position, safe-to-plan statement, gaps |
| `sources` | `research/agency-foundation-phase1/sources/README.md` | present as status register — **external snapshots MISSING** (not fetched) |

**Real sources folded into the bundle (all repo-relative; hashes/versions in the register):**

- **Owner decisions:** `plans/users-groups-agency-plan.md` (owner-approved 2026-12-28; decisions 9.1–9.12; 9.5B phone-only) — `LOCAL-01`; `docs/USERS_AND_GROUPS.md` — `LOCAL-02`; `docs/ONBOARDING.md` (existing OTP boundary, lines 109–125) — `LOCAL-03`; `settings/policy.json` — `LOCAL-07`.
- **Contracts / data:** `spec/account-service-api.json` — `LOCAL-04`; `services/account-service/migrations/0001_init.sql` — `LOCAL-05`; `docs/APPLICATION_STRUCTURE.md` — `LOCAL-06`; `services/account-service/src/index.js` — `LOCAL-16`; `services/account-service/test/api.test.mjs` — `LOCAL-14`; `services/account-service/deploy/deploy.test.mjs` — `LOCAL-15`; `services/account-service/VALIDATION.md` — `LOCAL-17`; `services/account-service/release-record.json` — `LOCAL-09` (cites the audit `docs/audits/security-structure-audit-2026-12-29.md`, which is not registered as a source path because it intentionally contains host paths and secret-file names as audit evidence and is exempt from rewriting/scanning).
- **Prior art (sanitized in place 2026-12-29; 9 host-path mentions replaced by repository URL + commit; 0 remain):** `research/cloudflare-os-people-sharing.md`, `research/cloudflare-os-plans.md`, `research/cloudflare-os-workshops.md` — `LOCAL-10`/`LOCAL-11`/`LOCAL-12`; upstream `https://github.com/cloudflare/cloudflare-os` @ `f348329877d85e98087aa80f5ff984f1d20b2b67` — `SRC-01`. Upstream commit **UNVERIFIED for re-check** (`OQ-agency-foundation-phase1-01`); prior-art entries `CON-001`–`CON-004`, `REJ-001`, `REJ-004` are `INFERRED` and inform design only.
- **Local Harness docs (not relied on by Phase 1):** `spec/desktop-shell-api.json` (specVersion 1.0.0; observedAt 2026-12-28; DSH 0.4.0-rc.1; bundle 0.1.0) — `LOCAL-18`; `docs/DEVELOPER_API.md` — `LOCAL-19`; `docs/reference/ai-os-ui-shell/README.md` — `LOCAL-20`.
- **Plan standard / gate:** `plans/README.md` — `LOCAL-24`; `spec/plan-manifest.schema.json` — `LOCAL-27`; `.dsh/skills/planning-runbook/SKILL.md` — `LOCAL-25`; `.dsh/skills/schema-first/SKILL.md` — `LOCAL-26`; `package.json` — `LOCAL-23`.

**Provenance pointers (claim → source → downstream; full rows in the register).** Key rows:

| Id | Claim / constraint | Source (pin) | Read (UTC) | Justifies |
|---|---|---|---|---|
| `DEC-001` | Identity is phone-only; email is delivery/contact only (decision 9.5B) | `plans/users-groups-agency-plan.md` §9 item 5 | 2026-12-29 | `user.schema.json` `phone`; `users.phone_e164`; `/api/auth/otp/*` |
| `DEC-002` | Invitations are pending not membership; token + bound-phone OTP; single-use; 7-day expiry; hash-only; resend rotates | `plans/users-groups-agency-plan.md` §9 item 5 | 2026-12-29 | `invitation.schema.json`; `group_invitations`; all `/api/invite/*` and invitation routes |
| `DEC-003` | Roles owner/admin/customer; co-owners; at least one active owner; admin customers only (9.4/9.6) | `plans/users-groups-agency-plan.md` §9 items 4, 6 | 2026-12-29 | `membership.schema.json`; `group_members.role`; INV-01..INV-04 |
| `DEC-004` | Agency-only vocabulary; no "Workshop" entity (9.3 W1) | `plans/users-groups-agency-plan.md` §9 item 3 | 2026-12-29 | `group.schema.json` `type`; `groups.type` |
| `DEC-005` | Invited customers start Free (9.11) | `plans/users-groups-agency-plan.md` §9 item 11 | 2026-12-29 | `user.schema.json` `plan`; `users.plan` |
| `DEC-007` | Approved sender `jason@glaudegode.com`, from name `Glaude Gode`, transactional only | `settings/policy.json` `approvedSender` | 2026-12-29 | `spec/account-service-api.json` info; `CAP-003` row |
| `DEC-008` | T-792 acceptance under active security hold; T-800 remediation in progress | `services/account-service/release-record.json` `securityHold` | 2026-12-29 | header; §17–§18; `securityHold` manifest block |
| `DEC-009` | REQ-023 wording amended to delivered behaviour (`ensureUserForAccept` before batch; leftover-user risk; no code change — D-11) | `services/account-service/src/index.js` (snapshot ~682–701, ~956–970) | 2026-12-29 | REQ-023; §7.3; §21 W3; `OQ-agency-foundation-phase1-16` |
| `CON-001`..`CON-004` | Cloudflare OS prior-art constraints (no stored groups/invitations; share links are not invitations; ownership invariants; "Workshop" is the app; 36 plans) | `research/cloudflare-os-*.md`; upstream @ f348329 | 2026-12-28 (notes) | `02-oss.md`, `05-qualification.md`; `INFERRED` |
| `CON-005` | Existing signup Worker verify routes + 3/15-min throttle | `docs/ONBOARDING.md` lines 109–125 | 2026-12-29 | `CAP-001`; OTP handlers |
| `CON-006` | Hold active; `vaultReady: true`; vault initialized (`vault/watchdog-schema.json` present 768 B; `vault_status` ok, schemaDigest `2b20d825…`, roles `coder`/`planner`/`researcher`/`watchdog`, audit `n=3`); both refs configured in the Host credential seam (metadata only; source=file): `CLOUDFLARE_API_TOKEN` configured=true, `CLOUDFLARE_ACCOUNT_ID` configured=true; direct-shell deploy dry-run `Vault readiness: READY` / `Overall readiness: NOT READY`, exit 2 (refs injected only by the approved host wrapper for a run); Watchdog runner/D1 host route pending; `--apply` blocked by the hold; `security:gate` 0 workspace-blocking / 14 owner-host-blocked; strict `security:check` exit 1 on those 14 | `services/account-service/release-record.json`; `VALIDATION.md` §2/§10 | 2026-12-29 | §17–§18 |
| `CON-007` | Contract fixes 16 paths / 19 operations / 32 schemas / 13 responses | `spec/account-service-api.json` | 2026-12-29 | §6; §20; B-01 |
| `CON-009` | Checklist 1.1 is 55 items and live after the 2026-12-29 UTC DSH Host restart (`review_gate_contract` schemaVersion 1.1); 43 items at the start of the amendment is historical; round 1 returned fail with 5 blockers at `.review/gate-result-agency-foundation-plan-v2-round1.json` | `plans/README.md` Planning authority; `C-14` | 2026-12-29 | §11; §18; §25 |
| `CAP-001` | Existing signup-Worker OTP routes exist and are called via `verifyBaseUrl` | `docs/ONBOARDING.md`; `settings/cloudflare.json` | 2026-12-29 | B-03, B-04, B-12 |
| `CAP-002`/`CAP-003`/`CAP-005`/`CAP-006`/`CAP-007` | Twilio Verify payloads; SendGrid 202; D1 parity; Workers runtime/bindings; Cloudflare API D1 | external docs not fetched → `UNVERIFIED` | — | `OQ-…-02`..`-06`; **not** relied on as facts |
| `CAP-004`/`CAP-008`/`CAP-009`/`CAP-010` | node:sqlite executes/enforces the schema; hosted page CSP/textContent; adopted skills exist; local Harness docs exist with stated grounding (not relied on) | `services/account-service/test/api.test.mjs`; `.dsh/skills/*/SKILL.md`; `spec/desktop-shell-api.json` | 2026-12-29 | B-01..B-13; §25 |

**Open unknowns (must not be stated as fact elsewhere):** `OQ-…-01` upstream commit re-check · `-02`..`-06` external doc pins · `-03`/`-05` production D1/provider behaviour · `-07`/`-08` live D1/Worker state · `-10` ui-shell source pin · `-11` landscape MISSING · `-12` Arazzo MISSING · `-13` independent documentation/schema gates MISSING (blocking) · `-14` JSON Schema semantic validator MISSING · `-15` no live provider call (blocking on owner go-ahead) · `-16` accept-drift leftover-user risk (no code change) · `-17` live checklist (resolved: 1.1/55 served after the 2026-12-29 UTC Host restart; round-1 review recorded fail with 5 blockers; round 2 pending) · `-18` no local git commit (SHA-256 pins used) · `-19` retention purge not implemented · `-20` vault and credential entry complete (`vaultReady: true`; both refs configured; metadata only) but deployment readiness not yet exercised (blocking on remediation completion: approved host wrapper/runner live run, approved D1 host route, remaining AUD-02 sweep/retirement, rotation, profile-link relocation; direct-shell dry-run remains NOT READY exit 2 by design).

**Schema-derivation chain (source → entry → schema → API → plan):** owner decisions/contract (`LOCAL-01`, `LOCAL-04`) → `DEC-*`/`FLD-*`/`ENT-*` entries → `spec/schemas/agency-foundation-phase1/*.schema.json` (`$comment: "PROV: …"`) → `spec/account-service-api.json` (`x-provenance`, `x-research-index`) → `services/account-service/migrations/0001_init.sql` → §5 table, §6 authority matrix, §21 invariants, §23 behaviour specs. Full per-column tree: `spec/schemas/agency-foundation-phase1/JUSTIFICATION.md`.

**Hold and status (unchanged by research):** delivered and live-verified as recorded history; T-792 acceptance under active security hold, T-800 remediation in progress/not complete; the vault is initialized (`vault_status` ok, schemaDigest `2b20d825…`, roles `coder`/`planner`/`researcher`/`watchdog`) and both credential refs are configured in the Host credential seam (`vaultReady: true`; owner entry completed 2026-12-29; metadata only), while a direct-shell deploy dry-run still exits 2 (`Overall readiness: NOT READY`) because the approved host wrapper injects the refs only for a run and the Watchdog runner/D1 host route are pending; `--apply` remains blocked by the hold; the research bundle neither remediates nor lifts the hold.

---

## 20. Machine-readable interfaces

> Artefact **A6** (AM-03/AM-12 pointer), applied 2026-12-29 UTC.

| Contract | Kind | Path | Version / pin | Items | Validated by |
|---|---|---|---|---|---|
| AI OS Account Service API (authoritative) | OpenAPI 3.1.0 | `spec/account-service-api.json` | `info.version` 0.1.0; OpenAPI 3.1.0 | 16 paths / 19 operations / 32 component schemas / 13 shared error responses | `npm run account:test` test B-01; `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` (C-05, C-07) |
| AI OS Desktop (Native) Developer API Contract | Harness developer contract (not OpenAPI; **not relied on by Phase 1**) | `spec/desktop-shell-api.json` | specVersion 1.0.0; grounding observedAt 2026-12-28; DSH 0.4.0-rc.1; bundle 0.1.0 | nativeSurfaces, desktopAppRegistry, shellExperience, uiDeliverables | parsed (`C-13`); existence/pin only |
| AI OS Desktop app descriptor JSON Schema | JSON Schema (draft 2020-12; **not relied on by Phase 1**) | `spec/desktop-app-manifest.schema.json` | no version field (`UNVERIFIED` pin) | app descriptor | existence only; out of Phase 1 runtime scope |
| Per-entity JSON Schemas | JSON Schema 2020-12 | `spec/schemas/agency-foundation-phase1/` (10 files, §5) | draft 2020-12; `$id` per file | 10 entities: User, Group, Membership, Member, Invitation, InvitationPreview, OtpStart, Session, GroupEvent, InvitationEvent | `consistency-check.mjs` (contract-exposed schemas mirror the OpenAPI components; `PROV:` citations resolve) |
| Rollback SQL | SQL (D1/SQLite dialect) | `services/account-service/migrations/0001_init.rollback.sql` | paired with migration `0001_init.sql` | 16 statements (8 indexes + 8 tables dropped) | `consistency-check.mjs` node:sqlite round-trip (C-09) |

**Contract-first order:** the contract was frozen before handlers (plan §8 Step 1, approved plan text); delivered handlers implement it and the route table in §6 (19 rows) matches the contract's 16 paths / 19 operations exactly (B-01). In this revision the contract changes **no** path, operation, schema or behaviour: only `info.description` / `servers[0].description` status wording and `x-provenance` / `x-research-index` annotations were added (AM-03/AM-06; D-15), and the counts remain 16 / 19 / 32 (C-05, C-06).

**Interfaces deliberately not present:** no Arazzo 1.0.1 spec (applicable but MISSING — `research/agency-foundation-phase1/03-specs/arazzo.yaml`, `OQ-agency-foundation-phase1-12`); no external message schema — the audit event shapes are internal records (`spec/schemas/agency-foundation-phase1/group-event.schema.json`, `spec/schemas/agency-foundation-phase1/invitation-event.schema.json`); no Webhook, CORS, GraphQL or agent-tool interface in this slice. The hosted page `GET /invite/:token` is HTML (contract path `invitePage`) and calls the `/api/invite/*` routes same-origin.

**No interface is specified after its handler:** the only contract edit proposed by the amendment is non-behavioural metadata + provenance annotations, done under the same owner-approved change set; no new handler or route was added.

---

## 21. System logic and how it works

> Artefact **A3** (AM-04), applied 2026-12-29 UTC. Source of truth: REQ-001–REQ-030, §7, the contract `spec/account-service-api.json`, and the delivered handler flow in `services/account-service/src/index.js` (snapshot), cross-checked against the green test suite (B-01–B-12). Where delivered code and plan text differ, the difference is called out, not smoothed over (REQ-023 / `DEC-009`).
> **Rendering note:** the six Mermaid blocks below were authored and tag-checked (`%% D-n`) but **not rendered** by a Mermaid CLI/renderer in this session (no renderer is installed in the repo); rendering is `UNVERIFIED` until a renderer or GitHub preview confirms it. The Mermaid syntax follows the standard `flowchart`, `sequenceDiagram` and `stateDiagram-v2` forms.

**Workflow model (mirrored in manifest `design.workflows[]`):**

| Id | Workflow | Entrypoint | Steps | Invariants | Failure modes | `diagramIds[]` |
|---|---|---|---|---|---|---|
| `W1` | Context and trust boundaries | `defaultApp.fetch(request, env)` in `services/account-service/src/index.js` | 1. Owner/admin client or invitee browser sends HTTPS; 2. router authenticates protected routes; 3. handlers read/write D1; 4. handlers call existing signup-Worker verify routes and SendGrid via binding refs; 5. Secrets Store supplies bindings by reference | INV-05, INV-12 | FM-01, FM-11, FM-12 | `D-1` |
| `W2` | Owner bootstrap, create Agency, invite customer | `POST /api/auth/otp/start` → `POST /api/auth/otp/verify` → `POST /api/groups` → `POST /api/groups/{groupId}/invitations` | 1. normalize phone + throttle + verify OTP; 2. create/match user + session; 3. create group + owner membership + event in one batch; 4. authorise owner/admin; 5. expire stale pending, reject active member/duplicate pending; 6. insert pending invitation + created event; 7. send email, record sent or send_failed | INV-06, INV-07, INV-15 | FM-01, FM-02, FM-03, FM-08 | `D-2` |
| `W3` | Invitee preview, bound-phone OTP and atomic accept | `GET /api/invite/{token}` → `POST /api/invite/{token}/otp/start` → `POST /api/invite/{token}/accept` | 1. lazy expiry + token lookup by SHA-256; 2. preview or truthful 410/404; 3. send OTP to bound phone only; 4. verify OTP; 5. ensure user by bound phone (before the batch); 6. batch: guarded accept, membership, events, session; 7. 200 + cookie or 410 | INV-08, INV-09, INV-10, INV-14 | FM-01, FM-02, FM-04, FM-05 | `D-3` |
| `W4` | Invitation lifecycle: resend, revoke, decline, expiry | resend/revoke routes, `POST /api/invite/{token}/decline`, lazy `expireInvitations` | 1. lazy expiry on read/list/create/resend/revoke; 2. resend rotates token, resets 7-day expiry, clears accepted fields; 3. revoke/decline set terminal state; 4. old token stops working; 5. events appended | INV-09, INV-11 | FM-04, FM-09 | `D-4` |
| `W5` | Roles, ownership and last-owner preservation | `GET /api/groups/{groupId}`; `PATCH /api/groups/{groupId}/members/{userId}`; `DELETE /api/groups/{groupId}/members/{userId}` | 1. require active membership (404 otherwise); 2. check role authority (403); 3. owner-only role change; 4. conditional SQL keeps ≥1 active owner; 5. 409 on last-owner conflict; 6. apply + event | INV-01, INV-02, INV-03, INV-04 | FM-06, FM-07, FM-08 | `D-5` |
| `W6` | Request data and control flow | Worker router `fetch(request, env)` | 1. method/path routing; 2. authenticate protected routes; 3. validate/normalize input; 4. read/write D1 and call providers; 5. map success/error without internals | INV-05, INV-12, INV-13 | FM-01, FM-02, FM-03, FM-11, FM-12 | `D-6` |

**Diagram inventory (mirrored in manifest `design.diagrams[]`; anchors are the §21 headings; every block carries `%% D-n`):**

| Id | kind | type | `workflowIds[]` | caption | anchor |
|---|---|---|---|---|---|
| `D-1` | context | mermaid | `W1` | Actors, Worker, D1, existing signup Worker/Twilio Verify, SendGrid, Secrets Store | `21.1 Component / context` |
| `D-2` | sequence | mermaid | `W2` | Owner bootstrap, create Agency, invite customer (email success/failure fallback) | `21.3 Key sequence — owner bootstrap and invite` |
| `D-3` | sequence | mermaid | `W3` | Invitee preview, bound-phone OTP, ensure-user-then-atomic-accept | `21.4 Key sequence — invitee preview, bound-phone OTP and atomic accept` |
| `D-4` | state | mermaid | `W4` | Invitation state transitions: resend, revoke, decline, expiry | `21.5 State transitions — invitation lifecycle` |
| `D-5` | flowchart | mermaid | `W5` | Roles, ownership decision flow and last-owner preservation | `21.6 Roles and ownership — last-owner flowchart` |
| `D-6` | dataflow | mermaid | `W6` | Request data and control flow: validate/normalize → D1 → provider → response/error | `21.2 Data and control flow` |

### 21.1 Component / context

```mermaid
%% D-1 component/context — actors, Worker, D1, existing signup Worker + Twilio Verify, SendGrid, Secrets Store
flowchart LR
  OA["Owner / Admin client<br/>Bearer token or aios_session cookie"]
  IV["Invitee browser<br/>hosted page and same-origin fetch"]
  R["Worker aios-account-service<br/>router, auth, handlers"]
  DB[("D1 aios-account-service<br/>8 tables, 8 indexes")]
  SW["Existing signup Worker glaude-harness-signup<br/>POST /api/verify/start and /api/verify/check"]
  TW["Twilio Verify"]
  SG["SendGrid v3 Mail Send"]
  SS["Secrets Store bindings by reference<br/>SENDGRID_API_KEY, SENDGRID_APPROVED_SENDER"]
  OA -->|"HTTPS JSON"| R
  IV -->|"GET /invite/:token and fetch JSON"| R
  R -->|"D1 prepare/bind/run/batch"| DB
  R -->|"HTTPS verifyBaseUrl"| SW
  SW --> TW
  R -->|"HTTPS mail send"| SG
  SS -.->|"bound by reference"| R
```

*Boundary note:* the desktop Groups UI, agent tools and sharing grants are **not** in this slice (§3 non-goals). The Worker is the sole authorization point: UI/agent never decide; every protected request re-checks session and role. The Worker creates only its own D1 rows; the signup Worker and its D1 are reused read-only via the verify route and are not modified.

### 21.2 Data and control flow

```mermaid
%% D-6 data and control flow — validate/normalize, D1 reads/writes, provider calls, response or error
flowchart TB
  REQ["HTTP request (API JSON or hosted page)"] --> ROUTE["Router: method + path + 8 KB JSON object hygiene"]
  ROUTE --> AUTH{"Protected route?"}
  AUTH -- "yes" --> SESS["requireAuth: session hash exists, not revoked, not expired"]
  AUTH -- "no" --> VALID["Validate and normalize input"]
  SESS --> VALID
  VALID --> ROLE["Read role from group_members where the action needs authority"]
  ROLE --> D1[("D1: prepare/bind/first/all/run or batch")]
  D1 --> PROVIDER{"Provider call needed? (SendGrid mail send or verify route)"}
  PROVIDER -- "yes" --> EXT["Provider call: failure handled truthfully (delivery failed, or 502/503; no grant)"]
  PROVIDER -- "no" --> RESP["JSON response or hosted HTML with security headers"]
  EXT --> RESP
  D1 -- "DB error" --> ERR500["500 generic error, no internals"]
  VALID -- "invalid input" --> ERR4["400 / 413 / 415"]
  ROLE -- "non-member or insufficient role" --> ERR404["404 or 403 without leaking which check failed"]
```

*Data/control notes:* D1 is the source of truth (no cache); the accept decision, membership insert, events and session insert are one D1 batch; reject/deny paths write nothing. Every error response is `{ok:false, error}` with no stack, SQL, token, code or PII.

### 21.3 Key sequence — owner bootstrap and invite

```mermaid
%% D-2 sequence — owner bootstrap, create Agency, invite customer
sequenceDiagram
  autonumber
  actor Owner
  participant W as Worker
  participant D as D1
  participant SG as SendGrid
  Owner->>W: POST /api/auth/otp/start phone
  W->>W: normalize E.164, throttle 3 per phone per 15 min
  W->>W: POST verifyBaseUrl /api/verify/start
  Owner->>W: POST /api/auth/otp/verify phone, code, displayName
  W->>W: POST verifyBaseUrl /api/verify/check
  W->>D: create or match user by phone; insert session hash
  W-->>Owner: 200 sessionToken, expiresAt, user; Set-Cookie aios_session
  Owner->>W: POST /api/groups type=agency, name
  W->>W: requireAuth; validate name 1-80, no control chars
  W->>D: D1 batch: groups + owner membership + group_created event
  W-->>Owner: 201 group with role owner
  Owner->>W: POST /api/groups/{groupId}/invitations phone, email, role
  W->>W: requireGroupAccess owner or admin; admin may invite customer only
  W->>D: expire stale pending invitations for this group and phone
  W->>D: reject active member or duplicate pending with 409
  W->>D: insert group_invitations pending, token_hash, expires_at + created event
  W->>SG: send invitation email with /invite/token
  alt SendGrid accepts
    W->>D: update last_sent_at, send_count; write sent event
    W-->>Owner: 201 invitation, inviteUrl, delivery sent
  else send failed
    W->>D: write send_failed event; invitation stays pending
    W-->>Owner: 201 invitation, inviteUrl, delivery failed
  end
```

*Steps:* (1) OTP sign-in creates/matches the phone user and a session (REQ-003/004/006); (2) creating an Agency inserts the group, the caller's owner membership and the event in one batch (REQ-008); (3) creating an invitation never adds a member, returns the same response whether or not the phone already has an account, and sends the one-time `/invite/<token>` link by email (REQ-014/016/017/019). A SendGrid failure is never a grant: the invitation stays `pending`, `delivery: "failed"`, and the one-time `inviteUrl` is the copy-link fallback (FM-03; B-09). The delivery email is a channel only, not an identity factor.

### 21.4 Key sequence — invitee preview, bound-phone OTP and atomic accept

```mermaid
%% D-3 sequence — invitee preview, bound-phone OTP, ensure user then atomic accept
sequenceDiagram
  autonumber
  actor Invitee
  participant P as Hosted page GET /invite/:token
  participant W as Worker
  participant D as D1
  participant V as Verify route and Twilio
  Invitee->>P: open invitation link
  P->>W: GET /api/invite/:token
  W->>D: expire stale pending rows; lookup by SHA-256 of token
  alt pending and unexpired
    W-->>P: group name, inviter, role, masked phone and email, expiresAt
  else unknown, used, expired, revoked or declined
    W-->>P: 404 generic or 410 truthful non-disclosing state
  end
  Invitee->>P: Send code
  P->>W: POST /api/invite/:token/otp/start
  W->>W: token must be pending and unexpired; throttle by bound phone
  W->>V: POST verifyBaseUrl /api/verify/start destination=bound phone
  V-->>Invitee: SMS code to the invitation bound phone only
  Invitee->>P: enter code and optional name, Accept
  P->>W: POST /api/invite/:token/accept code, displayName
  W->>V: POST verifyBaseUrl /api/verify/check destination=bound phone
  alt code not verified or provider down
    W-->>P: 400 or 502/503; nothing granted
  else verified
    W->>D: ensureUserForAccept: create or match user by bound phone (BEFORE the batch; leftover-user risk noted)
    W->>D: D1 batch: guarded UPDATE pending to accepted; INSERT membership; member_joined and accepted events; INSERT session
    alt guarded UPDATE changed 1 row
      W-->>P: 200 sessionToken, expiresAt, user, membership, group; Set-Cookie
    else changed 0 rows (replay or concurrent accept)
      W-->>P: 410; no membership, events or session added (a user row may remain from ensureUserForAccept)
    end
  end
```

*Steps:* preview exposes only group name, inviter display name, role, masked phone/email and expiry (REQ-021); OTP is sent to the invitation's bound phone only and throttled by that phone (REQ-022/005); the code is verified by the signup-Worker route and never stored by this service.

**Admitted drift — REQ-023 / owner decision D-11 (2026-12-29).** The delivered code calls `ensureUserForAccept` (`services/account-service/src/index.js` snapshot ~682–701, called ~956) **before** the atomic acceptance batch (~964–970), whereas the original REQ-023/§7.3 text described user creation inside the batch. Consequence: a failed or losing concurrent accept can leave a `users` row for the bound phone with **no membership and no session** (nothing is granted; the invitation stays pending or is already accepted). **No product code was changed** in this amendment under the T-792 security hold; the requirement text now describes the actual behaviour, the risk is recorded as a known follow-up (`OQ-agency-foundation-phase1-16`) and no negative test for it exists yet (declared gap, §23.3).

### 21.5 State transitions — invitation lifecycle

```mermaid
%% D-4 state transitions — invitation lifecycle (resend, revoke, decline, lazy expiry)
stateDiagram-v2
  [*] --> pending: create (owner/admin; customer default, admin owner-only)
  pending --> accepted: accept with OTP to bound phone + conditional update in atomic batch
  pending --> declined: decline without OTP
  pending --> revoked: revoke by owner/admin
  pending --> expired: lazy expiry when expires_at is at or before now on read, send, accept, list, resend, revoke
  expired --> pending: resend rotates token, new 7-day expiry, clears accepted fields
  pending --> pending: resend rotates token, old token stops working
  accepted --> [*]
  declined --> [*]
  revoked --> [*]
  expired --> revoked: revoke allowed for pending or expired
  note right of accepted: second accept returns 410; accept after decline or revoke returns 410; resend or revoke on accepted, declined or revoked returns 409
```

*Transition rules:* terminal states are `accepted`, `declined`, `revoked`; `expired` is reached lazily by `expireInvitations` on token lookup, list, create, resend and revoke (no scheduler), and an expired row only re-opens through resend (REQ-018–REQ-021, REQ-024; INV-09, INV-11). The partial unique index applies only to `pending`, so an expired row does not block a new invitation for the same phone (REQ-014).

### 21.6 Roles and ownership — last-owner flowchart

```mermaid
%% D-5 roles and ownership — last-owner preservation
flowchart TD
  A["Authenticated caller"] --> B{"Active membership in group?"}
  B -- "no or suspended" --> N404["404 Group not found<br/>non-members and unknown ids indistinguishable"]
  B -- "yes" --> C{"Action and caller role"}
  C -->|"view roster / members"| R1["owner or admin: roster with masked contacts<br/>customer: own membership only"]
  C -->|"invite, resend, revoke, list invitations"| R2["owner or admin: customer invites<br/>owner only: admin invites"]
  C -->|"remove member"| R3["owner: any non-last-owner role<br/>admin: customers only"]
  C -->|"PATCH member role"| R4["owner only"]
  R4 --> G{"Change keeps at least one active owner?"}
  R3 --> G
  G -- "no: target is last active owner and new role or removal would leave zero" --> C409["409 An Agency must keep at least one active owner"]
  G -- "yes" --> OK["Apply change inside conditional SQL batch; write event"]
```

**Invariants (enforced by the delivered Worker; B-xx = acceptance test):**

| ID | Invariant | Enforcement point | Evidence |
|---|---|---|---|
| INV-01 | At least one active owner per Agency; the last active owner cannot be removed or demoted (409); co-owners are peers; transfer = promote then step down | Conditional SQL in a batch (`UPDATE`/`DELETE` guarded by active-owner count > 1); zero rows changed → 409; not a DB trigger | B-06 |
| INV-02 | Only an owner grants/removes the owner role, changes roles, or removes an admin/owner; an admin may invite/remove customers only | `requireGroupAccess` role matrix in handlers | B-05, B-06 |
| INV-03 | Ownership transfer = promote another active member to owner, then step down | same conditional guards; event per change | B-06 |
| INV-04 | `groups.created_by` is provenance only; authority comes from `group_members.role` | handlers read authority from membership rows only | B-05, B-06 |
| INV-05 | Identity is the verified session user; never a client-asserted `userId`, role, group id or phone | Session lookup supplies the user; role read from `group_members`; accept uses `target_phone_e164` from the invitation row | B-03, B-05, B-08 |
| INV-06 | Invitations are pending, not membership; only acceptance adds a membership | Invitation create path never writes `group_members` | B-07, B-08 |
| INV-07 | At most one pending invitation per group + bound phone | Partial unique index `idx_group_invitations_pending` + application pre-check (409) | B-07 |
| INV-08 | Tokens ≥256-bit random, URL-safe; only SHA-256 hash at rest; never returned except the one-time invite URL to the inviter; never in events/logs | `randomToken`/`sha256hex`; `token_hash` columns only; `invitationView` omits token/hash | B-07, B-08, B-11 |
| INV-09 | Single-use: a second accept, or an accept after decline/revoke/expire, changes nothing | Conditional update `WHERE status='pending' AND expires_at > now`; dependent inserts guarded by the accepted stamp | B-07, B-08 |
| INV-10 | Two concurrent accepts: exactly one changes the invitation; the other returns 410 and adds nothing | Atomic D1 batch guard | B-08 (two simultaneous accepts) |
| INV-11 | Resend rotates the token; the old token stops working; resend allowed only for pending/expired; accepted/declined/revoked → 409 | `handleResend` updates `token_hash`, resets expiry/status; lookup by hash | B-07, B-09 |
| INV-12 | Fail closed: wrong code, provider outage, SendGrid failure, DB error, invalid/used/expired token, missing role → no access; never a fabricated success | verify → 400/502/503; mail failure affects only `delivery`; generic 500 | B-08, B-09, B-12 |
| INV-13 | Every decision writes actor/time/target/event in the same batch where applicable; events contain no token, hash, OTP or secret | `group_events`, `invitation_events` inserts; test inspects rows | B-11 |
| INV-14 | Email is delivery only; a leaked link without the bound-phone OTP cannot accept | Accept requires OTP to `target_phone_e164` | B-08 |
| INV-15 | No account-existence disclosure in invite creation or preview | Same response for existing/new phone; preview exposes only group/inviter/role/masked contacts | B-07, B-08 |

**Failure modes (fail closed):**

| ID | Failure | Expected behaviour | Grant outcome | Evidence |
|---|---|---|---|---|
| FM-01 | Verify provider outage on sign-in, accept OTP or invitation OTP start | 502/503; no session/membership | none | B-12 |
| FM-02 | Wrong/expired code | 400; no session, no membership | none | B-03, B-08 |
| FM-03 | SendGrid failure | Invitation stays `pending`; `delivery: "failed"`; one-time `inviteUrl` returned; `send_failed` event | invitation exists; no membership | B-09 |
| FM-04 | Replay of accept, or accept after decline/revoke/expire; resend/revoke on terminal | 410 for accept; 409 for resend/revoke on accepted/declined/revoked | none added | B-07, B-08 |
| FM-05 | Concurrent accepts | Exactly one 200; other 410; one membership, one session; **caveat:** the losing attempt may have created a user row before the batch (`DEC-009`, `OQ-agency-foundation-phase1-16`) | one membership | B-08 + admitted drift |
| FM-06 | Last active owner removal or demotion | 409 with clear message; no change; no event written | unchanged ownership | B-06 |
| FM-07 | Insufficient role / non-member / unknown id | 403 insufficient role; 404 non-member or unknown; no leak of which check failed | none | B-05, B-06 |
| FM-08 | Duplicate active member or duplicate pending invitation | 409; no second row | none | B-05, B-07 |
| FM-09 | Expired invitation read or accept | Lazy transition to `expired` + event; 410 non-disclosing message | none | B-07 |
| FM-10 | Unknown token / tampered token | 404 generic | none | B-02, B-07 |
| FM-11 | Oversized/wrong-JSON body, wrong method, unknown path | 400/413/415, 405, 404 as applicable; no stack/SQL/PII | none | B-02, B-08 |
| FM-12 | DB error | 500 generic | none | **not fault-injected — declared coverage gap** (`OQ-agency-foundation-phase1-16` covers accept-drift negative test; DB fault injection is not planned in this code) |

**Error/retry/expiry/timeout summary:** OTP starts are limited to 3 per phone per rolling 15 minutes (429; failed sends release the slot; provider limit may be stricter); sessions last 30 days and logout revokes; invitations expire lazily after 7 days; token rotation on resend invalidates the old link; SendGrid failure has a copy-link fallback, never a grant; provider outages map to 502/503; no request retries provider calls automatically.

---

## 22. API docs and capabilities

> Artefact **A5** (AM-06). Every external and local API/document the plan relies on is recorded in the single pinned top-level manifest `apiDocs[]` list (owner decision D-3: one list, `kind: "external" | "contract"`, no separate `pinnedApiDocs[]`). External vendor/Cloudflare docs were **not fetched** in this offline session: their rows are `UNVERIFIED` requirement stubs under `research/agency-foundation-phase1/pinned/` with open questions and probes — no version, section or read date is invented.

| Doc / API | Kind | URL or local path | Version / commit / pin | Read (UTC) | Local pinned path | Capabilities / constraints used | Status |
|---|---|---|---|---|---|---|---|
| AI OS Account Service API (authoritative contract) | contract | `spec/account-service-api.json` | OpenAPI 3.1.0; info.version 0.1.0; 16 paths / 19 operations / 32 schemas | 2026-12-29 | authoritative file | all 19 operations (`API-*`), `CON-007` | **VERIFIED** (parsed; B-01; C-05/C-06) |
| AI OS Desktop (Native) Developer API Contract | contract | `spec/desktop-shell-api.json` | specVersion 1.0.0; grounding.observedAt 2026-12-28; DSH 0.4.0-rc.1; bundle 0.1.0; not OpenAPI | 2026-12-29 | authoritative file | `CAP-010`; not relied on by Phase 1 | **VERIFIED** (existence/grounding only) |
| AI OS Desktop app descriptor JSON Schema | contract | `spec/desktop-app-manifest.schema.json` | no version field (`unversioned`) | 2026-12-29 | authoritative file | `CAP-010`; not relied on by Phase 1 | **UNVERIFIED** pin |
| Cloudflare Workers documentation | external | https://developers.cloudflare.com/workers/ | `unversioned` — not fetched | — | `research/agency-foundation-phase1/pinned/cloudflare-workers.md` | `CAP-006` | **UNVERIFIED** (`OQ-agency-foundation-phase1-02`) |
| Cloudflare D1 documentation | external | https://developers.cloudflare.com/d1/ | `unversioned` — not fetched | — | `research/agency-foundation-phase1/pinned/cloudflare-d1.md` | `CAP-005` | **UNVERIFIED** (`OQ-agency-foundation-phase1-03`) |
| Cloudflare API — D1 | external | https://developers.cloudflare.com/api/resources/d1/ | `unversioned` — not fetched | — | `research/agency-foundation-phase1/pinned/cloudflare-api-d1.md` | `CAP-007` | **UNVERIFIED** (`OQ-agency-foundation-phase1-04`) |
| Twilio Verify API | external | https://www.twilio.com/docs/verify/api | `unversioned` — not fetched | — | `research/agency-foundation-phase1/pinned/twilio-verify.md` | `CAP-002` | **UNVERIFIED** (`OQ-agency-foundation-phase1-05`) |
| Twilio SendGrid v3 Mail Send | external | https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send | `unversioned` — not fetched | — | `research/agency-foundation-phase1/pinned/sendgrid-mail-send.md` | `CAP-003` | **UNVERIFIED** (`OQ-agency-foundation-phase1-06`) |
| Existing phone-OTP / local-preview onboarding boundary | external (repo doc) | `docs/ONBOARDING.md` | existing OTP boundary, lines 109–125 | 2026-12-29 | `docs/ONBOARDING.md` | `CAP-001`, `CON-005` | **VERIFIED** (read) |
| Developer API guide (Harness docs) | external (repo doc) | `docs/DEVELOPER_API.md` | no document version; grounded in DSH 0.4.0-rc.1; not relied on by Phase 1 | 2026-12-29 | `docs/DEVELOPER_API.md` | `CAP-010` | **UNVERIFIED** pin |
| Preserved AI OS UI Shell reference | external (repo doc) | `docs/reference/ai-os-ui-shell/README.md` | no source version/commit/date (9 preserved files); not relied on by Phase 1 | 2026-12-29 | `docs/reference/ai-os-ui-shell/README.md` | `CAP-010` | **UNVERIFIED** (`OQ-agency-foundation-phase1-10`) |

**Capability verification** (`research/agency-foundation-phase1/04-capabilities.md`): `CAP-001` existing signup-Worker OTP routes — **VERIFIED**; `CAP-002` Twilio Verify payload/result contract — **UNVERIFIED** (`OQ-…-05`); `CAP-003` SendGrid 202 accepted semantics — **UNVERIFIED** (`OQ-…-06`); `CAP-004` `node:sqlite` executes/enforces the migration — **VERIFIED** (runtime: `npm run account:test`); `CAP-005` production D1 dialect parity — **UNVERIFIED** (`OQ-…-03`; recorded D1 apply not re-queried); `CAP-006` Cloudflare Workers runtime/binding semantics — **UNVERIFIED** (`OQ-…-02`); `CAP-007` Cloudflare API D1 endpoints/quirk — **UNVERIFIED** (`OQ-…-04`); `CAP-008` hosted page CSP/`textContent` — **VERIFIED** (test B-10); `CAP-009` adopted repo skills resolve to real `SKILL.md` files — **VERIFIED**; `CAP-010` local Harness docs exist with stated grounding (not relied on) — **VERIFIED** (existence only; ui-shell source pin `OQ-…-10`). No unnamed "the API supports it": every provider claim above is either a pinned repo artifact or an explicit UNVERIFIED open question, and **no UNVERIFIED capability is relied on as a plan-time fact** — the delivered adapters implement the recorded boundary, tests inject fakes, and real sends are blocked by policy (`jeremyInvitation.goAheadGiven: false`).

**New outbound endpoints / integrations (SEC-006):** (1) `https://glaude-harness-signup.sparkling-sky-bb67.workers.dev` — existing verified signup Worker routes `POST /api/verify/start` and `POST /api/verify/check` (resolved at run time from `settings/cloudflare.json` `verifyBaseUrl` / `VERIFY_BASE_URL`; no new credential; untouched Worker); (2) SendGrid Mail Send (`https://api.sendgrid.com/v3/mail/send`) — auth by Secrets Store bindings `SENDGRID_API_KEY` and `SENDGRID_APPROVED_SENDER` by reference (no value in repo); (3) Cloudflare D1 binding `DB` (internal, not outbound) and Cloudflare API for deployment tooling via owner-approved credential refs only (`CLOUDFLARE_API_TOKEN`). No other outbound hosts; the hosted page loads no third-party resources. Inventory lives here and in `services/account-service/README.md`.

---

## 23. Behaviour specifications and acceptance tests

> Artefact **A7** (AM-07). Every `REQ-nnn` token in this plan is covered by at least one behaviour spec below; every spec is covered by at least one task gate (§26). Tests are real and executed; commands are in `validationMethod.commands` / `completionValidation.commands`. Test names are quoted from `services/account-service/test/api.test.mjs`; real results are in §27.

| Id | `requirementIds[]` | Unit | Behaviour specified | Inputs | Outputs | Errors | Boundaries | Acceptance test (`testRef`) | Exact command | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| `B-01` | `REQ-030`, `REQ-031` | contract / manifest / policy alignment | `ROUTE_MANIFEST` equals the contract's 16 paths / 19 operations; every operation defines responses; settings/policy approved-sender flags aligned; plan keeps the recorded deployment strings | `spec/account-service-api.json`, `ROUTE_MANIFEST`, `settings/policy.json`, plan text | coverage assertions hold | mismatch fails the test | every operation has responses; 19 unique routes | `services/account-service/test/api.test.mjs` → "contract coverage, manifest and policy settings are aligned" | `npm run account:test` | existing, pass |
| `B-02` | `REQ-027`, `REQ-028` | health / routing / hygiene | health + DB probe; 405/404/400/413/415 paths; JSON object ≤ 8 KB; no permissive CORS; unknown path 404 | malformed JSON, wrong content type, oversized body, wrong method, unknown path | health 200 `{ok:true,db:"ok"}`; proper error envelopes | 400/404/405/413/415/503 | body and path hygiene; no stack/SQL/PII | `services/account-service/test/api.test.mjs` → "health, routing, method guards and request hygiene" | `npm run account:test` | existing, pass |
| `B-03` | `REQ-001`, `REQ-002`, `REQ-003`, `REQ-004`, `REQ-006`, `REQ-007`, `REQ-025` | phone-only OTP auth / sessions | E.164 normalization; OTP start/verify via fake verifier; user created once per phone; session token hash stored; logout/expiry; `/api/me` 401 without session; email never authenticates | phone formats, code, displayName, session token/cookie | sessionToken, expiresAt, user; cookie flags | 400, 401, 429, 502/503 | invalid/foreign phone; expired/revoked/unknown session; hash-only storage | `services/account-service/test/api.test.mjs` → "phone-only OTP auth, sessions, hashing, logout and expiry" | `npm run account:test` | existing, pass |
| `B-04` | `REQ-005` | OTP throttle | 3 starts per phone per rolling 15 minutes counted in `otp_starts`; failed sends release the slot; 4th start 429 | repeated starts for one phone; failing provider | 429 on 4th; failed send does not consume | 429 | window boundary; failed sends | `services/account-service/test/api.test.mjs` → "OTP throttle is 3 per phone per 15 minutes and failed sends release the slot" | `npm run account:test` | existing, pass |
| `B-05` | `REQ-008`, `REQ-009`, `REQ-010`, `REQ-011` | groups / roster / role enforcement | create/list/name validation; caller becomes owner; customer sees no roster; non-member 404; admin cannot invite admin/remove admin | group name/type, caller role, direct group id | 201 group with role owner; list own active groups; GroupDetail roster rules | 400, 403, 404, 409 | 1–80 chars, control chars, non-member, customer view | `services/account-service/test/api.test.mjs` → "groups: validation, list shape, roster privacy and role enforcement" | `npm run account:test` | existing, pass |
| `B-06` | `REQ-012`, `REQ-013` | ownership invariants | co-owner promotion then step-down; last owner cannot be removed/demoted (409); owner removal of customers/admins; role change/removal rules | actor role, target userId, new role | updated member / removed membership + event | 403, 404, 409 last owner | co-owners as peers; zero-owner batch rejected | `services/account-service/test/api.test.mjs` → "owner invariants: co-owners, last owner, transfer and owner removal" | `npm run account:test` | existing, pass |
| `B-07` | `REQ-014`, `REQ-016`, `REQ-017`, `REQ-018`, `REQ-019`, `REQ-020`, `REQ-021`, `REQ-024` | invitation lifecycle | create (owner customer/admin; admin customer only); preview; resend rotates old token dies/new works; revoke; clock-driven expiry; decline; duplicate 409; no existence oracle; list hides tokens | phone, email, role, invitationId, token, clock | 201/200 invitation view, inviteUrl, delivery; 200 preview/decline/revoke | 400, 403, 404, 409, 410, 429 | pending vs expired vs terminal; 7-day expiry; duplicate pending/active | `services/account-service/test/api.test.mjs` → "invitation lifecycle: create, email, preview, resend rotation, revoke, expiry and decline" | `npm run account:test` | existing, pass |
| `B-08` | `REQ-022`, `REQ-023`, `REQ-025` | accept: bound-phone OTP, atomic create, replay, existing user | OTP only to bound phone; wrong code adds nothing; accept creates membership/session/events; existing phone matched; replay 410; two concurrent accepts → one success; membership role = invitation role. **Spec note:** user create/match happens in `ensureUserForAccept` before the atomic batch (D-11); the losing/failed accept may leave a user row | token, code, displayName; two simultaneous accepts | 200 sessionToken/expiresAt/user/membership/group + cookie | 400, 409, 410, 502/503 | replay, concurrency, existing user, suspended member; leftover-user risk has no negative test (`OQ-…-16`) | `services/account-service/test/api.test.mjs` → "accept: OTP to the bound phone, atomic create, replay and existing-user match" | `npm run account:test` | existing, pass |
| `B-09` | `REQ-017`, `REQ-019` | email failure never a grant | fake sender 202 path; failure leaves pending + `inviteUrl` + `delivery: failed` + `send_failed` event; resend after failed delivery rotates | fake sender success/failure | 201/200 with `delivery: "sent"` or `"failed"`; inviteUrl | provider failure reflected in `delivery` only | copy-link fallback; resend after failure | `services/account-service/test/api.test.mjs` → "email failure is never a grant; the copy-link fallback works and resend rotates" | `npm run account:test` | existing, pass |
| `B-10` | `REQ-026` | hosted accept page | self-contained HTML/CSS/JS; CSP + `nosniff`/`no-referrer`/`no-store`; untrusted strings via `textContent`; token not reflected | GET `/invite/{token}` | 200 text/html with security headers | 404/410 preview states; 405 | XSS escaping; token not in HTML; no third-party resources | `services/account-service/test/api.test.mjs` → "hosted accept page is self-contained, escapes via textContent and enforces CSP" | `npm run account:test` | existing, pass |
| `B-11` | `REQ-015`, `REQ-029` | audit events / no secrets or PII in logs | every required event with actor/time; append-only service (no update/delete paths); no token/code/hash in detail | actions that emit events; inspect SQLite rows | event rows with actor/time/action | — | detail contains no token/code/hash/full contact | `services/account-service/test/api.test.mjs` → "audit events contain actor/time/action and no tokens, OTP codes or full contact data" | `npm run account:test` | existing, pass |
| `B-12` | `REQ-003`, `REQ-004`, `REQ-022` | provider outage fails closed | verify provider outage maps to 502/503 for sign-in, accept OTP and invitation OTP start; never a session or grant | failing fake verifier | 502/503 error envelopes | 502/503 | outage on each OTP path | `services/account-service/test/api.test.mjs` → "verify provider outage fails closed for sign-in, accept OTP and invitation OTP start" | `npm run account:test` | existing, pass |
| `B-13` | `REQ-030`, `REQ-032` | schema/contract mirror + rollback + docs | ten entity JSON Schemas mirror the OpenAPI components or describe internal records; migration 16 statements; rollback round-trip leaves 0 tables/indexes; every `PROV:` citation resolves; plan §5 SQL equals migration; research bundle files present; sanitized notes have 0 host paths; required docs exist | `spec/schemas/agency-foundation-phase1/*`, migration, rollback, plan §5, provenance, research bundle, docs | all checks `ok`; exit 0 | any mismatch → FAIL + exit 1 | rollback on real `node:sqlite`; node:sqlite vs D1 parity `UNVERIFIED` | `spec/schemas/agency-foundation-phase1/consistency-check.mjs` (standalone script) | `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` | existing, pass (C-08/C-09) |

**Deployment-tooling suite (supports §16/§18; not REQ-numbered behaviour):** `node --test services/account-service/deploy/deploy.test.mjs` → 19 tests: config contract (incl. real `settings/cloudflare.json` and `wrangler.jsonc` agreement), dry-run default, credential-ref refusal, `--apply` through an injected transport, upload metadata, live-check evaluation, CLI args. Command is recorded in the manifest `validationMethod.commands` and `completionValidation.commands` (no npm script exists). Real result: §27 C-04.

### 23.1 Acceptance matrix (test name → behaviour → requirements → command → real result)

All twelve API tests pass via `npm run account:test` (N=12, pass 12, fail 0; C-02); the deploy-tooling suite passes 19/19 (C-04); the standalone schema/rollback check passes (C-08, C-09). B-01–B-12 map one-to-one to the twelve named tests in the table above; B-13 is the consistency check.

### 23.2 Test matrix by area

| Area | Cases (at least) | Test refs |
|---|---|---|
| Phone identity | Valid US formats → E.164; invalid/foreign rejected; email cannot sign in/create; no email OTP route | B-03 |
| Auth | OTP start/verify happy; wrong code; provider failure; 3/15-min throttle incl. failed sends not counting; user created once per phone; session works/expires/revoked; `/api/me` 401 | B-03, B-04, B-12 |
| Groups | Create/list; name validation; caller owner; customer sees no roster; non-member 404; admin cannot grant owner/remove owner; last owner cannot leave/demote; co-owner promotion then step-down; role change/remove rules | B-05, B-06 |
| Invitations | Create (owner customer/admin; admin customer only); duplicate active member 409; duplicate pending 409; no existence oracle; list hides tokens; resend rotates; revoke; decline; expired by clock → 410 and new invite allowed; 7-day expiry; terminal resend 409 | B-07 |
| Accept | OTP to bound phone only; wrong code adds nothing; accept creates membership/session/events; display-name rules; existing phone matched; replay 410; two concurrent accepts → one success; membership role = invitation role; user-ensure-before-batch behaviour | B-08 |
| Email | Success (fake 202); failure leaves pending + inviteUrl + delivery failed; resend after failure rotates; no token in event/log/response except one-time URL; no network in tests | B-09, B-07 |
| Page | HTML 200, CSP headers, no inline untrusted HTML; preview via textContent; page states; invalid/expired message; token not reflected | B-10 |
| Security | No secret values in repo/config/logs/test output; generic errors; 404 vs 403; oversized/invalid JSON; method/path handling; cookie flags; hash-only storage by inspecting SQLite rows | B-02, B-03, B-07, B-08, B-11 |
| Audit | Required events with actor/time; append-only; no token/code in detail | B-11 |
| Schema / rollback | Schema↔OpenAPI mirror; 16-statement migration; rollback round-trip; provenance citations; docs presence | B-13 |

### 23.3 Declared behaviour-spec gaps (not papered over)

- **No negative test for the accept-drift leftover-user case.** `ensureUserForAccept` creates/matches the user before the accept batch, so a failed/racing accept can leave a `users` row with no membership/session; adding an assertion and/or moving user creation into the batch is a product code change requiring a fresh plan review + completed-work review after the T-792 hold lifts (owner D-11; `OQ-agency-foundation-phase1-16`). No code change now.
- **No DB fault injection** (FM-12), **no migration rollback negative DB test** (the rollback round-trip is a positive proof), **no live provider test** (no real SMS/email; `OQ-agency-foundation-phase1-15`), **no end-to-end browser automation** of the hosted page, **no load test** (concurrency only two simultaneous accepts), **no account recovery / phone change**, **no scheduled purge test** (purge not implemented, `OQ-agency-foundation-phase1-19`), and **no Mermaid renderer check** (diagrams unrendered, §21).
- Deploy tooling is covered by its own 19-test suite, not by `npm run account:test`; both commands are recorded in the manifest. The live non-messaging checks and the deployed D1 schema are recorded history and were **not re-executed/re-queried** in this session (`OQ-agency-foundation-phase1-07`, `-08`).

---

## 24. Journey map

> Artefact **A8** (AM-08). Every step is mapped to the page / API / job that serves it, with evidence; every one of the 19 contract operations serves at least one step (steps J-01–J-17 and J-25; 19/19). Steps marked **not served** are explicitly out of this slice and must not be implied as delivered.

| Step id | Actor | Journey step | Surface | `servedBy[]` — kind: ref; evidence | Acceptance test | Status |
|---|---|---|---|---|---|---|
| `J-01` | Owner | Sign in with phone OTP | API + job | `api: POST /api/auth/otp/start`; `spec/account-service-api.json` · `job: signup Worker /api/verify/start`; `services/account-service/src/index.js` · `api: POST /api/auth/otp/verify`; `spec/account-service-api.json` | B-03, B-04 | served |
| `J-02` | Owner | Create an Agency | API | `api: POST /api/groups`; `spec/account-service-api.json` | B-05 | served |
| `J-03` | Owner / admin / customer | List own Agencies and open one | API | `api: GET /api/groups`; `spec/account-service-api.json` · `api: GET /api/groups/{groupId}`; `spec/account-service-api.json` | B-05 | served |
| `J-04` | Owner / admin | Invite a customer; owner invites an admin | API + job | `api: POST /api/groups/{groupId}/invitations`; `spec/account-service-api.json` · `job: SendGrid mail send`; `services/account-service/src/index.js` | B-07, B-09 | served |
| `J-05` | Inviter | Email send fails → inviter copies the one-time link | API only | `api: POST /api/groups/{groupId}/invitations` response `inviteUrl` + `delivery: "failed"`; `spec/account-service-api.json` | B-09 | served (API only, no dedicated UI) |
| `J-06` | Invitee | Open the invitation link | Page + API | `page: GET /invite/{token}`; `services/account-service/src/index.js` · `api: GET /api/invite/{token}`; `spec/account-service-api.json` | B-07, B-10 | served |
| `J-07` | Invitee | Request the SMS code | API + job | `api: POST /api/invite/{token}/otp/start`; `spec/account-service-api.json` · `job: signup Worker verify /api/verify/start to bound phone`; `services/account-service/src/index.js` | B-08, B-12 | served |
| `J-08` | Invitee | Enter code + optional name and accept | API | `api: POST /api/invite/{token}/accept`; `spec/account-service-api.json` | B-08 | served |
| `J-09` | Invitee | Decline the invitation | API | `api: POST /api/invite/{token}/decline`; `spec/account-service-api.json` | B-07 | served |
| `J-10` | Owner / admin | List invitations and see status | API | `api: GET /api/groups/{groupId}/invitations`; `spec/account-service-api.json` | B-07 | served |
| `J-11` | Owner / admin | Resend an invitation (pending or expired) | API + job | `api: POST /api/groups/{groupId}/invitations/{invitationId}/resend`; `spec/account-service-api.json` · `job: SendGrid mail send`; `services/account-service/src/index.js` | B-07, B-09 | served |
| `J-12` | Owner / admin | Revoke an invitation | API | `api: POST /api/groups/{groupId}/invitations/{invitationId}/revoke`; `spec/account-service-api.json` | B-07 | served |
| `J-13` | System (lazy) | Invitation expires after 7 days | Job | `job: expireInvitations on token lookup/list/create/resend/revoke`; `services/account-service/src/index.js` | B-07 | served (lazy, no scheduler) |
| `J-14` | Owner | Promote a member to co-owner, then step down | API | `api: PATCH /api/groups/{groupId}/members/{userId}`; `spec/account-service-api.json` | B-06 | served |
| `J-15` | Owner / admin | Remove a member | API | `api: DELETE /api/groups/{groupId}/members/{userId}`; `spec/account-service-api.json` | B-05, B-06 | served |
| `J-16` | Any session holder | Sign out | API | `api: POST /api/auth/logout`; `spec/account-service-api.json` | B-03 | served |
| `J-17` | Operator | Check liveness | API | `api: GET /api/health`; `spec/account-service-api.json` | B-02 | served (recorded live check not re-run, `OQ-08`) |
| `J-18` | Owner / admin / customer | Desktop Groups app: create/list Agency, invite, members, roles, pending invitations, resend/revoke, remove | **None — not served in this slice** | `job: none — out of scope (Phase 2 desktop Groups UI; needs its own detailed plan)`; `plans/users-groups-agency-plan.md` | — | **not served** |
| `J-19` | Owner (via agent) | Agent intent path: "add Jeremy to my Agency" via tools | **None — not served in this slice** | `job: none — out of scope (later slice; agent tools not in this slice)`; `plans/users-groups-agency-plan.md` | — | **not served** |
| `J-20` | Customer | See "what has my Agency shared with me?" / resource shares | **None — not served in this slice** | `job: none — out of scope (Milestone 2; no grants/share tables in the migration)`; `plans/users-groups-agency-plan.md` | — | **not served** |
| `J-21` | Customer | Account recovery / phone change | **None — not served in this slice** | `job: none — declared gap (no recovery flow in this slice)`; `plans/agency-foundation-phase1.plan.md` | — | **not served** |
| `J-22` | Owner | Group delete / transfer to a non-owner / group suspension | **None — not served in this slice** | `job: none — out of scope (later slice; status suspended has no writer route)`; `plans/agency-foundation-phase1.plan.md` | — | **not served** |
| `J-23` | Operator | Retention purge (24 h OTP rows, sessions, invitations, events) | **None — not served in this slice** | `job: none — targets only in settings/policy.json; no scheduler and no delete endpoint`; `settings/policy.json` | — | **not served** |
| `J-24` | Owner | Real invitation/SMS/email to Jeremy or any customer | **None — not authorized** | `job: none — blocked on owner go-ahead (jeremyInvitation.goAheadGiven is false); no real message sent`; `settings/policy.json` | — | **not served / not authorized** |
| `J-25` | Owner / admin / customer | View own profile and active memberships | API | `api: GET /api/me`; `spec/account-service-api.json` | B-03 | served |

**Orphan / unserved check:** all 19 contract operations map to steps J-01–J-17 and J-25 (health = J-17; logout = J-16; current user + active memberships (`GET /api/me`) = J-25; preview/accept/decline/OTP start = J-06–J-09; group create/list/detail and member routes = J-02, J-03, J-14, J-15; invitation list/create/resend/revoke = J-04, J-10–J-12). No contract route is without a journey step (journey coverage check: 19 contract operations, 0 missing). Steps J-18–J-24 are **explicitly unserved** and must not be implied as delivered anywhere in the plan or completion claims; the manifest entries carry `servedBy[].kind: "job"` with a `none — …` ref and evidence in the approved options plan or this plan (or `settings/policy.json` for J-23/J-24).

---

## 25. Skills and role identities

> Artefact **A9** (AM-09). Identities are recorded by actual agent/session id or `human:<name>`; role labels alone do not establish independence. Every named skill resolves to a real `SKILL.md` in `.dsh/skills/` (matching frontmatter `name:`) or a declared plugin entry with a version pin. There is **no top-level `roles[]`** in the manifest; identities live here and in the review records.

**Roles**

| Role | Actual identity | Authored / responsible for | Skills loaded |
|---|---|---|---|
| Owner / final acceptor | `human:Jason` | Approved the options plan and decisions 9.1–9.4, 9.5B, 9.6–9.12; approved the plan-standard redefinition (06-approved-decisions, 2026-12-29); alone accepts finished work; decides T-792 acceptance after remediation | — |
| Researcher (prior art) | `researcher-sharing`, `researcher-workshops`, `researcher-plans` (subagents, 2026-12-28) | The three `research/cloudflare-os-*.md` notes (sanitized in place 2026-12-29) | schema-first |
| Planner / author (original plan) | `lead` (root agent; DSH session `session-1ddbc7b2-56a6-446e-9d92-6c1798362ef7`) | Original Phase-1 plan, manifest, `scripts/plan-gate.mjs`, `spec/plan-manifest.schema.json`, `plans/README.md`, `spec/account-service-api.json` | planning-runbook, schema-first, cloudflare-deploy-access |
| Planner / author (amendment revision 2) | `agency-plan-agent` (subagent, task-14 / T-803) | This plan revision 2, manifest v2.0, research bundle `research/agency-foundation-phase1/`, schemas `spec/schemas/agency-foundation-phase1/`, rollback SQL, contract metadata/provenance annotations, VALIDATION updates | planning-runbook, schema-first, critical-security-audit |
| Planner / author (repair revision 3) | `plan-repair-agent` (subagent, T-803 plan-standard repair pass) | Revision 3 repair of this plan, manifest, research bundle, VALIDATION, release record and readiness statements for the round-1 blockers (J-25 journey step; citation/stale-fact refresh; measured vault/credential readiness wording; SEC-008 disposal/scanner wording; revision bump) | planning-runbook, schema-first, critical-security-audit |
| Builder | `lead` (root agent; same session) for the delivered Phase 1 implementation | `services/account-service/**`, tests, service README and deployment tooling per the original plan | schema-first, cloudflare-deploy-access |
| Independent plan reviewers (historical review) | `mechanics-reviewer`, `repository-reviewer`, `security-reviewer`, `policy-router` (subagents; not the original author) | Authored only their assigned check returns for the historical plan review; no plan or code edits | plan-review |
| Independent plan reviewers (fresh review under checklist 1.1) | **round 1:** separate fresh reviewers (not `agency-plan-agent`, `lead` or the builder) who recorded decision fail with 5 blockers at `.review/gate-result-agency-foundation-plan-v2-round1.json`; **round 2:** fresh reviewers `plan3-mechanics-reviewer`, `plan3-repository-reviewer`, `plan3-security-reviewer`, `plan3-policy-router` (not the author/repairer or lead; 48 assigned/48 returned; recorded decision fail with 2 blockers `REP-029`, `SEC-008`); **round 3:** to be freshly named by the lead — must be identities other than `agency-plan-agent`, `plan-repair-agent`, `lead` and the builder; a plan-completeness reviewer is required for `REP-018`–`REP-029` | Reviewer returns only; no plan edits | plan-review, critical-security-audit, schema-first |
| Independent completion verifiers (historical) | `mechanics-reviewer`, `repository-reviewer`, `security-reviewer`, `policy-router` (re-dispatched; none is the builder) | Historical completed-work returns in `.review/returns-completed/` | completed-work-review |
| Quality gate lead | `lead` (root agent; same session) | Merges reviewer returns (`review_team_merge`), records/checks gate results (`review_gate_record`, `review_gate_check`); authors no reviewer verdicts | planning-runbook, plan-review |
| Release operator | `lead` (root agent; same session) | Deploys only after owner go-ahead, vault readiness and a passing plan review; **no deployment/redeploy while the hold is active** | cloudflare-deploy-access, critical-security-audit |

**Skills resolution (mirrored in manifest `skills[]`, 9 entries; required roles planner, builder, plan-reviewer, completed-work-reviewer, gate-lead, release-operator are each covered):**

| Skill name | Role | source | path (repo) / plugin (plugin) | versionPin | Verified how / date | Used for |
|---|---|---|---|---|---|---|
| `planning-runbook` | planner | `"repo"` | `path: ".dsh/skills/planning-runbook/SKILL.md"` | adopted 2026-12-29; adapted from canonical V2 governance runbook 03 v1.0.0 (gate PL, revision limit 3) | file + frontmatter `name: planning-runbook` read 2026-12-29 | Loop 1 planning procedure PL-1..PL-9 |
| `schema-first` | planner | `"repo"` | `path: ".dsh/skills/schema-first/SKILL.md"` | adopted 2026-12-29; adapted from canonical Harness `schema-first` skill | file + frontmatter `name: schema-first` read 2026-12-29 | research → documentation gate → schema → schema gate |
| `schema-first` | builder | `"repo"` | `path: ".dsh/skills/schema-first/SKILL.md"` | same as above | same | builds implement the approved schema/contract |
| `plan-review` | plan-reviewer | `"plugin"` | `plugin: "@local/dsh-review-gate"` | 1.3.0; live `review_gate_contract` serves checklist 1.1 (55 items; plan-applicable 48, 35 blockers; completed-work-applicable 45, 39 blockers) after the 2026-12-29 UTC DSH Host restart; 43 items at session start is historical | plugin version observed in the installed profile; live contract schemaVersion 1.1 / total 55 (`C-14`); gate cannot read the host profile — reviewer verifies | independent plan review |
| `critical-security-audit` | plan-reviewer | `"repo"` | `path: ".dsh/skills/critical-security-audit/SKILL.md"` | workspace skill (T-800 rewrite; no version metadata) | file + frontmatter `name: critical-security-audit` read 2026-12-29 | SEC-007/SEC-008/REP-016/REP-017 audit |
| `completed-work-review` | completed-work-reviewer | `"plugin"` | `plugin: "@local/dsh-review-gate"` | 1.3.0; live contract serves checklist 1.1 (55 items); 43 items at session start is historical | as `plan-review` | completed-work review |
| `planning-runbook` | gate-lead | `"repo"` | `path: ".dsh/skills/planning-runbook/SKILL.md"` | adopted 2026-12-29 | file + frontmatter read 2026-12-29 | gate sequencing, revision rules |
| `cloudflare-deploy-access` | release-operator | `"repo"` | `path: ".dsh/skills/cloudflare-deploy-access/SKILL.md"` | workspace skill rewritten for the vault/credential-ref route (T-800; no version metadata) | file + frontmatter `name: cloudflare-deploy-access` read 2026-12-29 | approved deployment route (not exercised under the hold) |
| `critical-security-audit` | schema-reviewer | `"repo"` | `path: ".dsh/skills/critical-security-audit/SKILL.md"` | workspace skill (T-800 rewrite) | as above | security review of schema/rollback/contract artifacts |

**Resolved / not claimed:** the live `review_gate_contract` now serves checklist 1.1 (55 items) after the 2026-12-29 UTC DSH Host restart (`C-14`); the 43-item state at the start of the amendment is recorded as history, and `OQ-agency-foundation-phase1-17` is resolved. The round-1 independent review under the live 55-item checklist returned decision **fail** with 5 blockers (recorded at `.review/gate-result-agency-foundation-plan-v2-round1.json`); revision 3 repairs them and round 2 is pending at `.review/gate-result-agency-foundation-plan-v2.json`. No skill is left with `reference unresolved`; `plan-review`/`completed-work-review` are plugin skills declared by plugin + version pin (the gate cannot read the host profile; the reviewer verifies registration). **Independence statement:** the original plan author was `lead`; the revision-2 author is `agency-plan-agent`; the revision-3 repairer/author is `plan-repair-agent`; none of them is an independent reviewer for the fresh review. Round-1 was judged by separate fresh reviewers; round-2 reviewers are freshly named by the lead and must exclude `agency-plan-agent`, `plan-repair-agent`, `lead` and the builder. Reviewer returns come only from named reviewer agents; the builder may not change acceptance criteria (REP-013). No combined-duty exception is requested in this amendment. Historical reviewer identities above relate to the historical results only and do **not** count as the fresh review.

---

## 26. Task cards and completion gates

> Artefact **A10** (AM-10). Ten plan-amendment cards were created as real board tasks on P-27 under goal **G-179** (`pm_task action=create`, owner `lead`, 2026-12-29 UTC); their actual board ids are mirrored in manifest `taskGates[].boardTaskId` and `relatedBoard.taskIds` (set-equal). PC-01..PC-09 were implemented in the revision-2 amendment and moved to `review` on 2026-12-29 UTC (pending owner acceptance and independent plan review); revision 3 repairs the round-1 blockers. The DSH Host restart is done and checklist 1.1 (55 items) is live. Round 1 (revision 2) returned fail with 5 blockers; round 2 (fresh reviewers of revision 3) returned fail with 2 blockers (`REP-029` stale section 2 facts + mis-pointed gate-evidence C-ids; `SEC-008` host-side AUD-02 copies not yet swept/retired), recorded at `.review/gate-result-agency-foundation-plan-v2.json`. This corrected revision 3 fixes the REP-029 defects; the SEC-008 remainder is an owner/host action (sweep/retire the AUD-02 host-side copies or record an owner-approved exception), after which the round-3 review runs at `.review/gate-result-agency-foundation-plan-v2-round3.json`. Each card carries a completion gate; none is authorized to redeploy or lift the T-792 / T-800 security hold. The cards are **not** a substitute for an independent review.

**Task cards and board ids**

| Card | Board task | Unit of work | Requirements | Files | Depends on | Completion gate | `behaviourSpecIds[]` | Evidence |
|---|---|---|---|---|---|---|---|---|
| `PC-01` | `T-804` | Research index + provenance register + 11-artefact bundle; fold in sanitized notes; source→schema/API mapping (AM-02) | EVIDENCE | `research/agency-foundation-phase1/research.md`, `provenance.json`, `open-questions.json`, bundle | — | `GATE-PC-01-CITATIONS` | `B-01` | index + register + parse/link check (`C-10`, `C-16`) |
| `PC-02` | `T-805` | Per-entity JSON Schemas, justification/crosswalk, rollback SQL, engine-validation evidence (AM-03) | EVIDENCE | `spec/schemas/agency-foundation-phase1/*`, `services/account-service/migrations/0001_init.rollback.sql` | PC-01 | `GATE-PC-02-SCHEMA-PROVENANCE` | `B-11`, `B-13` | schemas + `JUSTIFICATION.md` + rollback + `C-08`/`C-09` |
| `PC-03` | `T-806` | Fix plan §5 SQL block to 16 statements (incl. `idx_group_invitations_expires`); record REQ-023 accept-atomicity drift wording per D-11 (no code change) | REQ-023 | this plan §4/§5/§7/§21; `services/account-service/migrations/0001_init.sql`; `services/account-service/src/index.js` | — | `GATE-PC-03-SQL-TRUTH` | `B-08` | §5 == migration (`C-07`); REQ-023 wording |
| `PC-04` | `T-807` | Logic §21: context, dataflow, two sequences, invitation state machine, roles/last-owner flowchart, invariants INV-01–INV-15, failure modes FM-01–FM-12 (AM-04) | EVIDENCE | this plan §21; `services/account-service/src/index.js`; `services/account-service/test/api.test.mjs` | PC-01 | `GATE-PC-04-LOGIC` | `B-06`, `B-07` | plan §21 + D-1..D-6 anchors; gate PASS |
| `PC-05` | `T-808` | Application path structure + module map + REQ→file trace (AM-05) | EVIDENCE | this plan §16; `docs/APPLICATION_STRUCTURE.md`; `settings/cloudflare.json` | — | `GATE-PC-05-STRUCTURE` | `B-02` | plan §16; path existence check; `plan:check` PASS (`C-01`) |
| `PC-06` | `T-809` | Pinned API docs + capability verification; external docs UNVERIFIED stubs with probes (AM-06) | EVIDENCE | manifest `apiDocs[]`; `research/agency-foundation-phase1/pinned/*`; `04-capabilities.md` | PC-01 | `GATE-PC-06-PINNED-DOCS` | `B-09` | plan §22; `C-05`/`C-06`/`C-13`/`C-18`; probes `OQ-02`..`-06` |
| `PC-07` | `T-810` | Behaviour specifications and acceptance tests B-01–B-13; deploy-test command in manifest; declared gaps (AM-07) | REQ-031 | this plan §23; `services/account-service/test/api.test.mjs`; `services/account-service/deploy/deploy.test.mjs` | PC-04 | `GATE-PC-07-BEHAVIOUR` | `B-03`, `B-04`, `B-10`, `B-12` | `C-02`, `C-04`, `C-08`; gaps §23.3 |
| `PC-08` | `T-811` | Manifest v2.0 amendment + plan gate PASS; reconcile with schema/gate contract (AM-12) | EVIDENCE | `plans/agency-foundation-phase1.manifest.json`; `spec/plan-manifest.schema.json`; `scripts/plan-gate.mjs` | PC-01..PC-07 | `GATE-PC-08-MANIFEST-GATE` | `B-01`, `B-13` | manifest + `npm run plan:check` PASS (`C-01`, `C-11`) |
| `PC-09` | `T-812` | Housekeeping: contract description/servers wording, checklist counts 39→43→55, research-note sanitisation (9 mentions), VALIDATION counts | EVIDENCE | `spec/account-service-api.json`; this plan §11/§18; `services/account-service/VALIDATION.md`; `research/cloudflare-os-*.md` | PC-01 | `GATE-PC-09-HOUSEKEEPING` | `B-01` | `C-05`, `C-06`, `C-14`, `C-16` |
| `PC-10` | `T-813` | Independent re-review of the amended plan under the live checklist 1.1 (55 items) at a NEW result path; old results historical only (AM-01/AM-11). Round 1 (revision 2) recorded fail with 5 blockers; round 2 (revision 3) recorded fail with 2 blockers (`REP-029`, `SEC-008`); round 3 reviews this corrected revision 3 after the owner's AUD-02 host sweep | EVIDENCE | amended plan + manifest + all artifacts; `review_gate_contract` (live checklist 1.1/55); round-1 result `.review/gate-result-agency-foundation-plan-v2-round1.json`; round-2 result `.review/gate-result-agency-foundation-plan-v2.json`; round-3 target `.review/gate-result-agency-foundation-plan-v2-round3.json` | PC-01..PC-09 | `GATE-PC-10-REVIEW-FRESH` | `B-05`, `B-06`, `B-07`, `B-08` | round-1 recorded fail (5 blockers); round-2 recorded fail (2 blockers: REP-029, SEC-008); round-3 — **NOT PRESENT YET** |

**Completion gates (Gate id / Reads / Pass / Fail / Evidence)**

| Gate id | Reads | Pass (exact condition) | Fail (exact condition) | Evidence recorded |
|---|---|---|---|---|
| `GATE-PC-01-CITATIONS` | `research/agency-foundation-phase1/**`, `research/cloudflare-os-*.md`, `docs/*`, `spec/*`, plan §19 | index exists at `research/agency-foundation-phase1/research.md`; every row resolves to an existing file or URL; every gap marked MISSING/UNVERIFIED with an OQ id and probe; no invented provenance | any cited path absent; any URL/commit unpinned without UNVERIFIED flag; provenance id unresolved | `research/agency-foundation-phase1/research.md`, `provenance.json`, `open-questions.json`; `consistency-check.mjs` output; research-bundle and sanitised-notes evidence (`C-10`, `C-16`); `plan:check` PASS |
| `GATE-PC-02-SCHEMA-PROVENANCE` | `spec/account-service-api.json`, migration, rollback, tests, `provenance.json` | 10 JSON Schemas parse and mirror the OpenAPI components (or declare internal records); justification cites provenance + REQ/decision per entity; rollback drops all 8 tables + 8 indexes; engine evidence recorded (exit code + output) | schema drifts from contract; justification missing; rollback absent or not 16 statements; unexecuted validation claimed as passed | `spec/schemas/agency-foundation-phase1/*`, `JUSTIFICATION.md`, rollback SQL; `C-08`, `C-09` |
| `GATE-PC-03-SQL-TRUTH` | `services/account-service/migrations/0001_init.sql`, `services/account-service/src/index.js` (snapshot), plan §5/§7/§21/REQ-023 | plan §5 SQL block equals the migration verbatim (16 statements incl. `idx_group_invitations_expires`); REQ-023 wording matches D-11 and names the leftover-user risk; no product code changed | block still 15 statements or differs from migration; drift unacknowledged; code changed under hold | `C-07` (plan §5 == migration); plan §4/§7/§21 text |
| `GATE-PC-04-LOGIC` | plan §7/§21, `services/account-service/src/index.js`, `services/account-service/test/api.test.mjs`, `spec/account-service-api.json` | D-1–D-6 present as Mermaid blocks with `%% D-n` under their anchor headings; each flow matches delivered code or flags drift (REQ-023); INV/FM tables complete with evidence | diagram contradicts code/contract; missing workflow; untagged/non-Mermaid block | plan §21; `plan:check` PASS; rendering UNVERIFIED (`C-25`) |
| `GATE-PC-05-STRUCTURE` | repo tree, `services/account-service/src/index.js`, `scripts/`, `settings/`, `docs/APPLICATION_STRUCTURE.md`, `.dsh/skills/` | every REQ group maps to ≥1 real file and acceptance test; every mapped path exists or is honestly marked; manifest `applicationStructure` / `design.fileStructure` / `design.moduleMap` agree with §16 | mapped path does not exist; orphan requirement; drive-letter path or secret-file name | plan §16; `C-01`; `plan:check` PASS |
| `GATE-PC-06-PINNED-DOCS` | `research/agency-foundation-phase1/pinned/**`, `04-capabilities.md`, manifest `apiDocs[]`, contract, docs | each row has path/URL + version/commit/hash + read date + status; external rows explicitly UNVERIFIED with OQ id + probe; at least one `kind:"contract"`; no invented version/read date | unpinned row presented as verified; invented pin; capability with no row | plan §22; `C-05`, `C-06`, `C-13`, `C-18`; `OQ-02`..`-06` |
| `GATE-PC-07-BEHAVIOUR` | `services/account-service/test/api.test.mjs`, `services/account-service/deploy/deploy.test.mjs`, `package.json`, plan §9/§23 | every `REQ-001`..`REQ-032` covered by ≥1 behaviour spec; every spec has testRef + command in allowed commands; `npm run account:test` 12/12 and deploy tests 19/19 run green and outputs recorded; gaps declared | command absent from manifest; spec with no runnable test; gap papered over | `C-02`, `C-04`, `C-08`; §23.3 |
| `GATE-PC-08-MANIFEST-GATE` | manifest, plan, `spec/plan-manifest.schema.json`, `scripts/plan-gate.mjs` | `npm run plan:check` exits 0 validating the amended manifest; `npm run check` exits 0; `boardTaskId`s set-equal `relatedBoard.taskIds`; no old `.review` result overwritten | gate fail; unknown field rejected; board ids missing or mismatched; status claims approved before re-review | `C-11`, `C-01`; manifest |
| `GATE-PC-09-HOUSEKEEPING` | `spec/account-service-api.json`, plan §11, manifest `planReview`, `VALIDATION.md`, `research/cloudflare-os-*.md` | contract parses with unchanged 16/19/32 counts; wording no longer says "Not yet implemented"/"not yet deployed"; counts consistent and truthful about live tool caching (43 at start, historical; 55 live after the 2026-12-29 UTC Host restart); 0 host-path mentions in the three notes | behaviour/semantics changed; stale count claimed as live; unapproved contract change | `C-05`, `C-06`, `C-14`, `C-16` |
| `GATE-PC-10-REVIEW-FRESH` | amended plan + manifest + all artifacts; `review_gate_contract` (live checklist 1.1/55); round-1, round-2 and round-3 review results | independent reviewer (not author/repairer) records pass with 0 blocking failures under checklist 1.1 (55 items; plan-applicable 48, 35 blockers; INCLUDING REP-018–REP-029); policy items routed, not resolved; manifest `planReview.resultPath` points at the new result | any blocker fails; missing/contradicted artifact; old result reused as approval; self-review | round 1: `.review/gate-result-agency-foundation-plan-v2-round1.json` — recorded fail, 5 blockers; round 2: `.review/gate-result-agency-foundation-plan-v2.json` — recorded fail, 2 blockers (`REP-029`, `SEC-008`); round 3: `.review/gate-result-agency-foundation-plan-v2-round3.json` — **NOT PRESENT YET** |

**Gate families (proposed in AM-10 and retained as the naming scheme):** `GATE-PLAN-CITATIONS` (per-card citation truth: PC-01, PC-03, PC-05, PC-06, PC-07, PC-09), `GATE-PLAN-SCHEMA-PROVENANCE` (PC-02), `GATE-PLAN-LOGIC` (PC-04), `GATE-PLAN-FRESH-REVIEW` (PC-10). Each card's manifest `gateId` is the unique per-card id in the table above so the gate's uniqueness rule holds.

**Delivery / hold gates (do not lift anything):**

| Gate | Condition | Status today |
|---|---|---|
| `HOLD-1` | Security hold on T-792 acceptance lifted only when T-800 remediation is complete, independently verified and owner-approved; owner accepts delivery | **CLOSED / NOT MET.** `services/account-service/release-record.json` `securityHold.status: "active"`, remediation in progress — not complete; the vault is initialized (`vault/watchdog-schema.json` present; `vault_status` ok, digest `2b20d825…`, roles `coder`/`planner`/`researcher`/`watchdog`) and both credential refs are configured in the Host credential seam (`vaultReady: true`; owner entry completed 2026-12-29; metadata only), but a direct-shell deploy dry-run still reports `Overall readiness: NOT READY` (exit 2) because the approved host wrapper injects the refs only for a run; the Watchdog runner/Cloudflare adapter are inactive, the approved D1 host route is pending, `--apply` remains blocked by the hold, 14 owner/host-blocked profile link edges remain, and strict `security:check` exits 1 on them; `OQ-agency-foundation-phase1-20` |
| `HOLD-2` | No further deployment/redeploy/messaging while the hold is active | Active; nothing in this amendment proposes deployment, redeploy or messaging |
| `HOLD-3` | Any code change arising from PC-02/PC-03/PC-07 (e.g. moving user creation into the batch, adding the leftover-user negative test) requires fresh plan review + completed-work review + owner confirmation after the hold lifts | Not started; no code change in this amendment |

**Work breakdown / order (contract-first preserved):**

| Step | Work | Files / resources | Gate |
|---|---|---|---|
| 0 | Owner approval of the amended plan; fresh independent plan review passes under checklist 1.1; `npm run plan:check` PASS | this plan, manifest, new `.review/` result | `plan-review` pass (PC-10) |
| 1 | **Contract first (already done — no handlers before it):** freeze `spec/account-service-api.json` + `spec/schemas/agency-foundation-phase1/*`; validate | `spec/account-service-api.json`, `spec/schemas/agency-foundation-phase1/` | `C-05`, `C-06`, `C-07` |
| 2 | Schema + rollback artifacts and engine validation | `spec/schemas/agency-foundation-phase1/*`, `services/account-service/migrations/0001_init.rollback.sql` | PC-02 |
| 3 | Logic, diagrams, invariants, failure modes | plan §21 | PC-04 |
| 4 | File/module map + REQ trace | plan §16 | PC-05 |
| 5 | Pinned docs + capability table | manifest `apiDocs[]`, `research/agency-foundation-phase1/pinned/*`, `04-capabilities.md` | PC-06 |
| 6 | Behaviour specs + acceptance tests | plan §23, test suites | PC-07 |
| 7 | Journey map, skills, task cards, citation appendix | plan §24–§27 | PC-01, PC-08, PC-09 |
| 8 | Fresh independent review | new `.review/gate-result-agency-foundation-plan-v2.json` | PC-10 (not started) |
| 9 | After the hold lifts only: delivery re-review, owner acceptance of T-792 | `.review/`, board | `HOLD-1`..`HOLD-3` |

---

## 27. Validation, completion and citation verification

> Artefact **A11** (AM-11). This section keeps the heading keyword "Validation". Manifest `validationMethod`, `completionValidation` and `citationAppendix` agree with this section; the gate parses the 5-column appendix table below against those counts. Every command, path, `file:line` reference and count this plan cites has a row below with what actually ran and what came back; anything that could not be executed is `UNVERIFIED` with the reason and is worded as unresolved in the body (owner decision D-14: the author executes every cited claim; the independent reviewer re-runs a sample).

### Plan-time and while building

- `npm run plan:check` — `scripts/plan-gate.mjs` validates both manifests against `spec/plan-manifest.schema.json` (schema 2.0) and runs the cross-field, existence, provenance, diagram, behaviour, journey, skills, task-gate and citation-appendix checks. An `in_review` implementation plan is valid without a plan-review result file at `planReview.resultPath` (the round-2 review is not recorded yet). The live `review_gate_contract` serves checklist 1.1 (55 items) after the 2026-12-29 UTC DSH Host restart; the round-1 independent review of revision 2 is recorded at `.review/gate-result-agency-foundation-plan-v2-round1.json` (decision fail, 5 blockers); round 2 is pending at `.review/gate-result-agency-foundation-plan-v2.json`.
- `npm run check` — plugin checks + plan gate + `npm run security:gate`; must stay green.
- `npm run account:test` — `node --test services/account-service/test/api.test.mjs` against real `node:sqlite` (Node v24.6.0) with fake OTP verifier and fake email sender; no network (B-01–B-12).
- `node --test services/account-service/deploy/deploy.test.mjs` — 19 deployment-tooling tests; no npm script exists, so the explicit command is recorded in the manifest (B-13 sibling; TOOLING).
- `node --check services/account-service/src/index.js` — syntax.
- `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` — dependency-free check: contract counts and status wording, entity-schema↔OpenAPI mirror, migration statement/table/index counts, plan §5 SQL == migration, node:sqlite forward+rollback round-trip, `PROV:` citations, provenance register, research bundle presence, 0 host-path mentions in the sanitized research notes, Harness local-doc pins (B-13).
- `node --test scripts/security-structure-check.test.mjs` — 16 scanner tests: gate vs owner/host classification, absolute host path, secret-file reference, credential file read, in-repo secret file, token-bearing generated config under `extensions/`, token-literal detection, `extensions/` + `sidecar/` scan scope, clean fixture with ordinary extension/sidecar sources, exclusions, CLI contract.
- `npm run security:gate` — workspace-blocking findings must be 0 (current: 0; 14 owner/host-blocked OUT-OF-TREE-LINK profile link edges reported separately under owner/host action and not resolved by this plan). Strict `npm run security:check` exits 1 on those same 14 owner/host items (0 workspace-blocking) and is expected to stay non-zero until the owner/host profile-link relocation is done; `security:gate` and `npm run check` pass on the workspace-blocking view.

### Required test matrix

See §23.2: phone identity; auth; groups; invitations; accept; email; page; security; audit; schema/rollback. No area is empty; each case maps to B-01–B-13.

### Completion validation (after implementation, before the human accepts)

1. `node --check services/account-service/src/index.js` → exit 0 (C-03).
2. `npm run account:test` → 12/12 pass (C-02).
3. `node --test services/account-service/deploy/deploy.test.mjs` → 19/19 pass (C-04).
4. `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` → CONSISTENCY CHECK PASS (C-05–C-10, C-13, C-16).
5. `npm run plan:check`, `npm run check`, `npm run security:gate` → PASS (C-01, C-11, C-12).
6. Completed-work review gate (`completed-work-review`) recorded under the live checklist; no blocking failures. **Historical only:** `.review/gate-result-agency-foundation-phase1-completed.json` (32 checks: 28 pass, 4 advisory, 0 blocking; checklist 1.0 at review time). A delivery re-review under checklist 1.1 is **not done** (C-27).
7. Live checks (no messaging; recorded history in `services/account-service/deployment-result.json`, **not re-executed** this session, C-19): `GET https://aios-account-service.sparkling-sky-bb67.workers.dev/api/health` → 200 `{ok:true, db:"ok"}`; `GET /api/me` without session → 401; `GET /api/invite/<invalid>` → 404; malformed JSON POST → 400.
8. Inspect the deployed D1: migration applied; 8 tables + 8 indexes present (recorded in `services/account-service/VALIDATION.md` §3 and `deployment-result.json`, `migrationStatements: 16`; **not re-queried**, C-19). **Do not** create a real invitation, send SMS/email, or call Twilio/SendGrid in completion checks without the owner's explicit go-ahead (`jeremyInvitation.goAheadGiven: false`, C-26).
9. Evidence files: `services/account-service/VALIDATION.md`, `services/account-service/deployment-result.json`, `services/account-service/release-record.json`, test outputs, plan-gate PASS, review-gate results, board updates; owner review. Only the human marks done.
10. **Security hold:** while T-792 / T-800 is active, no deployment, redeploy or messaging is authorized; `deploymentAccess.vaultReady` is `true` — the vault is initialized (`vault_status` ok; schemaDigest `2b20d825…`; roles `coder`/`planner`/`researcher`/`watchdog`) and both required credential refs are configured in the Host credential seam (metadata only; source=file; masked values not recorded), owner entry having completed 2026-12-29. A direct-shell deploy `--dry-run` still reports `Vault readiness: READY` / `Overall readiness: NOT READY` (exit 2) because the refs are present in the credential seam but not in the process environment; only the approved host wrapper/runner injects them for a run; the Watchdog runner/Cloudflare adapter are inactive and the approved D1 host route is pending; `--apply` remains blocked by the hold (§17–§18). Nothing in this revision re-opens acceptance of T-792.
11. **Known coverage gaps (declared):** no live SMS/email or real invitation; no end-to-end browser automation of the hosted page; no load test beyond two concurrent accepts; no account recovery/phone change; no scheduled purge (not implemented); no DB fault injection; no negative test for the accept-drift leftover-user case; no Mermaid render check; production D1 parity with `node:sqlite` unverified; full JSON Schema semantic validation not executed. These limits must be stated in the completion report.

### Citation verification appendix

> Every command, path, `file:line` reference and count this plan cites has a row below with what **actually ran** and what **actually came back** in this session (2026-12-29 UTC). `Status` is `VERIFIED` or `UNVERIFIED` only. A claim that could not be executed (no network, missing checkout, uninstalled validator, owner/host gate, security hold) is `UNVERIFIED` with the reason and is worded as unresolved in the body. Planned commands that do not exist yet are `UNVERIFIED (planned)` and are never stated as current fact. Claim ids `C-n` are referenced from the body. Summary: total 34 rows; verified 23; unverified 11; planned 4.

| Id | Claim (as stated in the plan) | Command run | Real output or exit code | Status |
|---|---|---|---|---|
| `C-01` | `npm run plan:check` exits 0 and validates both plans on schema 2.0 (agency manifest PASS, options manifest PASS) | `npm run plan:check` | PASS: plan manifest gate — 2 plans validated; agency-foundation-phase1.manifest.json: PASS — schema 2.0, 13 behaviour spec(s)/25 journey step(s), 9 skill(s), 10 task gate(s), citation appendix 34 row(s) (23 verified, 11 unverified, 4 planned) [open: documentationGate MISSING; schemaGate MISSING; 11 UNVERIFIED/MISSING provenance entries; 20 open question(s)]; users-groups-agency-plan.manifest.json: PASS; exit 0 | `VERIFIED` |
| `C-02` | `npm run account:test` passes 12/12 (tests 12, pass 12, fail 0) | `npm run account:test` | tests 12; pass 12; fail 0; cancelled 0; skipped 0; duration_ms 129.5807; exit 0 | `VERIFIED` |
| `C-03` | `node --check services/account-service/src/index.js` exits 0 with no output | `node --check services/account-service/src/index.js` | exit 0; no output | `VERIFIED` |
| `C-04` | Deploy-tooling suite passes 19/19 (tests 19, pass 19, fail 0) | `node --test services/account-service/deploy/deploy.test.mjs` | tests 19; pass 19; fail 0; cancelled 0; skipped 0; duration_ms 235.1863; exit 0 | `VERIFIED` |
| `C-05` | Contract parses as OpenAPI 3.1.0 v0.1.0 with 16 paths / 19 operations / 32 component schemas / 13 shared error responses; status wording states deployed + security hold and is not "Not yet implemented" | `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` | ok contract openapi — 3.1.0; ok contract paths — 16; ok contract operations — 19; ok contract component schemas — 32; ok contract shared responses — 13; ok contract status wording — states deployed; security hold/not accepted recorded | `VERIFIED` |
| `C-06` | Amended contract sha256 pin (metadata wording + x-provenance annotations only; path/operation/schema counts unchanged) | `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` | contract sha256 0c250bc292d894507210256f827946a472c71b64e20498e104bb19dfe4ec7b37 | `VERIFIED` |
| `C-07` | Plan §5 SQL block equals the delivered migration verbatim (16 statements incl. idx_group_invitations_expires); migration is 8 tables + 8 indexes | `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` | ok migration statements — 16; ok migration tables — users, otp_starts, sessions, groups, group_members, group_invitations, group_events, invitation_events; ok migration indexes — idx_otp_starts_phone, idx_sessions_user, idx_group_members_user, idx_group_invitations_pending, idx_group_invitations_group, idx_group_invitations_expires, idx_group_events_group, idx_invitation_events_invitation; ok plan section 5 SQL equals migration — 16 statements incl. idx_group_invitations_expires | `VERIFIED` |
| `C-08` | Ten entity JSON Schemas exist; six mirror their OpenAPI components and four declare internal record shapes; 129 PROV citations resolve to 148 provenance entries | `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` | ok entity schema file count — 10; ok user.schema.json mirrors OpenAPI User — identical after $ref normalization; ok group/membership/member/invitation/invitation-preview mirrors OpenAPI components — identical; ok otp-start/session/group-event/invitation-event internal record shapes; ok schema PROV citations resolve — 129 citations across 10 schemas against 148 provenance entries | `VERIFIED` |
| `C-09` | Rollback round-trip on real node:sqlite: forward apply creates 8 tables + 8 indexes; rollback leaves 0 tables + 0 indexes; rollback is 16 statements covering every table and index | `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` | ok rollback statements — 16; ok rollback covers every table and index — 8 tables + 8 indexes; ok engine forward apply (node:sqlite) — 8 tables + 8 indexes created; ok engine rollback apply (node:sqlite) — 0 tables + 0 indexes remain | `VERIFIED` |
| `C-10` | Research bundle: 148 provenance entries, 27 sources, 20 open questions, 12 declared artefacts present; statuses 131 VERIFIED, 6 INFERRED, 8 UNVERIFIED, 3 MISSING | `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` | ok provenance register — 148 entries, 27 sources, 20 open questions; statuses {"VERIFIED":131,"INFERRED":6,"UNVERIFIED":8,"MISSING":3}; ok research bundle files — 12 declared artefacts present | `VERIFIED` |
| `C-11` | `npm run check` exits 0 (plugin checks + plan gate + security:gate) | `npm run check` | PASS: manifest, runtime factory, slots, registry lifecycle, in-desktop apps, home shell, data windows, design contract, deliverables contract, watchdog security assessment, browser capture contract, preserved developer spec, watchdog MCP server, watchdog agent permissions; PASS: plan manifest gate — 2 plans validated (agency manifest: 13 behaviour spec(s)/25 journey step(s), 9 skill(s), 10 task gate(s), citation appendix 34 row(s) (23 verified, 11 unverified, 4 planned)); security:gate — Scanned 88 artifact text files, 179 workspace entries; workspace-blocking: 0; owner/host-blocked: 14; RESULT: PASS; exit 0 | `VERIFIED` |
| `C-12` | `npm run security:gate` exits 0 with 0 workspace-blocking findings; owner/host-blocked findings are reported separately (pre-existing profile link edges); the scanner covers `extensions/` + `sidecar/` and token-bearing generated artifacts, with 0 findings in `extensions/` or `sidecar/` | `npm run security:gate` | Security & structure check (read-only; no secret values read); Scanned: 88 artifact text files, 179 workspace entries; WORKSPACE-BLOCKING FINDINGS: 0; OWNER/HOST ACTION REQUIRED: 14 (critical 0, high 14; all OUT-OF-TREE-LINK in the desktop profile package.json); Summary: 14 findings - critical 0, high 14, medium 0; workspace-blocking: 0 (critical 0, high 0, medium 0); owner/host-blocked: 14 (critical 0, high 14, medium 0); RESULT: PASS; exit 0; no findings in `extensions/` or `sidecar/`; no VAULT-NOT-INITIALIZED finding | `VERIFIED` |
| `C-13` | Harness local docs pins: desktop-shell-api.json specVersion 1.0.0, observedAt 2026-12-28, host @deepseek-ai/dsh 0.4.0-rc.1, bundle 0.1.0; ui-shell reference has 9 files; none relied on by Phase 1 | `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` | harness local docs: desktop-shell-api specVersion 1.0.0; observedAt 2026-12-28; host @deepseek-ai/dsh 0.4.0-rc.1; bundle 0.1.0; ui-shell files 9; not relied on by Phase 1 | `VERIFIED` |
| `C-14` | Live review-gate checklist after the 2026-12-29 UTC DSH Host restart: schemaVersion 1.1, 55 items (plan-applicable 48 with 35 blockers; completed-work-applicable 45 with 39 blockers), including REP-018–REP-029; the 43-item checklist 1.0 at the start of the amendment is historical | `review_gate_contract section=checklist (session tool; verified by lead and round-1 reviewers)` | schemaVersion 1.1; total 55 items; plan-applicable 48 (35 blockers); completed-work-applicable 45 (39 blockers); includes REP-018..REP-029; historical at session start: schemaVersion 1.0, total 43 items | `VERIFIED` |
| `C-15` | Repository has no local git commits; commit pins are unavailable and SHA-256 content pins are used | `git log --oneline -1` | fatal: your current branch 'master' does not have any commits yet; exit 128 | `VERIFIED` |
| `C-16` | Sanitized research notes pins and 0 host-path mentions: people-sharing a50c79f9…, plans cf9481ca…, workshops d1ac86b1… | `node spec/schemas/agency-foundation-phase1/consistency-check.mjs` | research note cloudflare-os-people-sharing.md sha256 a50c79f9a6f199631e33530e069a49e914336045d1b7398f6772883bd44a7c0d hostPaths 0; cloudflare-os-plans.md sha256 cf9481ca21bab02eef47e036f0f157aeaf9de19378de105651092807e5a68431 hostPaths 0; cloudflare-os-workshops.md sha256 d1ac86b1b8859c09b84a377d25a45954c54821f6867aeb3739e4a51a2a60482b hostPaths 0; ok research notes sanitized — 0 host-path mentions | `VERIFIED` |
| `C-17` | Upstream cloudflare/cloudflare-os commit f348329877d85e98087aa80f5ff984f1d20b2b67 and prior-art file:line citations | `git -C <upstream checkout> log -1` (not run) | not executed — no upstream checkout under an approved root; pin recorded from the research notes; OQ-agency-foundation-phase1-01 | `UNVERIFIED` |
| `C-18` | External docs pins: Cloudflare Workers, Cloudflare D1, Cloudflare API — D1, Twilio Verify, Twilio SendGrid v3 Mail Send (versions, sections, read dates) | `web_fetch` on the five doc URLs (not run) | not executed — external docs not fetched; recorded UNVERIFIED requirement stubs under research/agency-foundation-phase1/pinned/; OQ-agency-foundation-phase1-02..-06 | `UNVERIFIED` |
| `C-19` | Live Worker checks and live D1 schema (8 tables + 8 indexes; 16 statements applied; deployed revision) | `curl -sS https://aios-account-service.sparkling-sky-bb67.workers.dev/api/health` and read-only D1 inspection (not run) | not executed — recorded evidence only in services/account-service/VALIDATION.md and deployment-result.json; OQ-agency-foundation-phase1-07, OQ-agency-foundation-phase1-08 | `UNVERIFIED` |
| `C-20` | Independent documentation gate and schema gate results (.review/research-gate-agency-foundation-phase1.json and .review/schema-gate-agency-foundation-phase1.json) | independent reviewer runs both gates (not run) | not executed — decisions MISSING in manifest; no result files written; OQ-agency-foundation-phase1-13 | `UNVERIFIED (planned)` |
| `C-21` | Fresh independent plan re-review under checklist 1.1 (55 items): round 1 (`.review/gate-result-agency-foundation-plan-v2-round1.json`) and round 2 (`.review/gate-result-agency-foundation-plan-v2.json`) recorded; round 3 target `.review/gate-result-agency-foundation-plan-v2-round3.json` | round-1 and round-2 independent review results read; round-3 review not yet run | round 1 recorded decision fail with 5 blockers (REP-016, REP-026, REP-029, SEC-007, SEC-008); round 2 recorded decision fail with 2 blockers (REP-029, SEC-008); round 3 not yet run; `.review/gate-result-agency-foundation-plan-v2-round3.json` not present; this corrected revision 3 fixes REP-029 and awaits the owner's AUD-02 sweep for SEC-008 | `UNVERIFIED (planned)` |
| `C-22` | RS-1 five-leader landscape (URL + capture date) and Arazzo 1.0.1 workflow spec + drift check | web research and Arazzo generator (not run) | not executed — 01-landscape.md content MISSING (OQ-agency-foundation-phase1-11); 03-specs/arazzo.yaml status MISSING (OQ-agency-foundation-phase1-12) | `UNVERIFIED (planned)` |
| `C-23` | DSH 0.4.0-rc.1 and Wrangler 4.173.0 versions recorded in the plan header | `wrangler --version` and DSH version check (not run) | not executed — header values are recorded history, not re-checked this session; OQ-agency-foundation-phase1-09 | `UNVERIFIED` |
| `C-24` | Full JSON Schema 2020-12 semantic validation of the entity schemas | `npx ajv-cli validate ...` (not run; would add a dependency) | not executed — structural mirror + PROV citation check + node:sqlite engine evidence only; OQ-agency-foundation-phase1-14 | `UNVERIFIED` |
| `C-25` | Mermaid rendering of diagrams D-1..D-6 | Mermaid CLI render (not run; renderer not installed) | not executed — blocks are tag-checked by the plan gate (%% D-n under anchors); rendering UNVERIFIED | `UNVERIFIED` |
| `C-26` | No real SMS/email/invitation sent; live provider behaviour not exercised | controlled live send (not run; requires owner go-ahead) | not executed — settings/policy.json jeremyInvitation.goAheadGiven is false; OQ-agency-foundation-phase1-15 | `UNVERIFIED` |
| `C-27` | Delivery re-review under checklist 1.1, T-800 remediation complete, T-792 acceptance | independent completed-work review + owner acceptance (not run) | not executed — T-792 security hold active; T-800 remediation in progress / not complete; vault initialized and both credential refs configured (`vaultReady: true`; metadata only; owner entry completed 2026-12-29), but the approved host wrapper/runner run, the approved D1 host route, and the remaining AUD-02 sweep/retirement, rotation and profile-link relocation are pending; direct-shell deploy dry-run still exit 2; OQ-agency-foundation-phase1-20 | `UNVERIFIED (planned)` |
| `C-28` | Vault initialized (re-checked 2026-12-29 ~08:40 UTC): `vault/watchdog-schema.json` present (768 B, written 2026-12-29 07:05:47 UTC); `vault_status` ok with schemaDigest `2b20d825ccb55622906b03604733cd8dfdeaf836a6fcc10c6812cb3d5bc15b06`, roles `coder`, `planner`, `researcher`, `watchdog`, audit `n=3`, no issued records | `vault_status` (session tool); `Get-ChildItem vault -Force` | `{"ok": true, "schemaDigest": "2b20d825ccb55622906b03604733cd8dfdeaf836a6fcc10c6812cb3d5bc15b06", "roles": ["coder", "planner", "researcher", "watchdog"], "counts": {"total": 0, "live": 0, "revoked": 0, "superseded": 0}, "audit": {"n": 3}}`; `vault/watchdog-schema.json` 768 bytes, LastWriteTime 2026-12-29 07:05:47 UTC | `VERIFIED` |
| `C-29` | Credential-seam metadata (names only; no value read or recorded): both required refs are now configured after the owner entry/confirmation completed 2026-12-29 — `CLOUDFLARE_API_TOKEN` configured = true (source=file) and `CLOUDFLARE_ACCOUNT_ID` configured = true (source=file); `deploymentAccess.vaultReady: true` | `watchdog_credential_status_get` for `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (session tool, re-checked 2026-12-29 ~08:40 UTC) | CLOUDFLARE_API_TOKEN: configured true, source "file", writable true; CLOUDFLARE_ACCOUNT_ID: configured true, source "file", writable true; masked values not recorded | `VERIFIED` |
| `C-30` | Direct-shell deployment tooling dry-run with both refs configured in the Host credential seam but absent from the process environment: `Vault readiness: READY`; `Overall readiness: NOT READY`; both credential refs NOT SET in the process environment (the approved host wrapper injects them only for a run); exit 2; no network call; `--apply` not run and remains blocked by the hold | `node services/account-service/deploy/deploy.mjs --dry-run` | `Required credential refs (names only; values are never read from files or printed): CLOUDFLARE_API_TOKEN: NOT SET — the approved host wrapper must supply it; CLOUDFLARE_ACCOUNT_ID: NOT SET — the approved host wrapper must supply it`; `Vault readiness: READY — vault/watchdog-schema.json present (host vault_status must also report operational)`; `Overall readiness: NOT READY`; `STOP: credential/vault readiness is absent`; exit 2 | `VERIFIED` |
| `C-31` | Watchdog admin runner / Cloudflare adapter inactive: runner false, cloudflare false, github false; approval routing and owner approval surface enabled; approved D1 host route pending | `mcp__watchdog__activation_status` (session tool) | `{"ok":true,"status":200,"runner":false,"findings":true,"github":false,"approvalRoutingEnabled":true,"approvalRouting":true,"cloudflare":false,"ownerApprovalSurface":true,"missing":["runner.relay","cloudflare","github"]}` | `VERIFIED` |
| `C-32` | SEC-008 code side: in-repo generated token-bearing extension config `extensions/aios-companion/config.js` disposed (value never recorded; disposal record `docs/audits/disposal-record-2026-12-29.md`); bridge stages the unpacked extension + generated config outside the repository and refuses in-repository config/staging paths; `npm run sidecar:check` passes; the local bridge token file is absent from the repo tree | `Get-ChildItem extensions -Recurse -Force; npm run sidecar:check; Test-Path docs/audits/disposal-record-2026-12-29.md` | `extensions/aios-companion` contains 6 static files (background.js, content.js, manifest.json, README.md, sidepanel.html, sidepanel.js) and no config.js; `PASS: sidecar bridge auth, owner OTP lock, observe/send/deliver, lock hides panel, start throttle, external extension staging and in-repo write guard (fake verifier, no SMS)`; disposal record present (DISPOSAL-2026-12-29-01); `sidecar/bridge.mjs` `DEFAULT_STAGING_DIR` is a DSH storage path outside the repository with `AIOS_COMPANION_STAGING_DIR` override and an in-workspace refusal guard | `VERIFIED` |
| `C-33` | Scanner coverage landed: `scripts/security-structure-check.mjs` scans `extensions/` and `sidecar/` and detects token-bearing generated artifacts (an `AIOS_COMPANION_CONFIG` assignment with a token literal; a generated config under `extensions/`; a token-keyed quoted literal of at least 32 characters) as workspace-blocking `IN-REPO-SECRET-FILE` findings (pattern/size only; token value never printed); scanner test suite passes 16/16 (5 new tests) | `node --test scripts/security-structure-check.test.mjs` | tests 16; pass 16; fail 0; cancelled 0; skipped 0; 5 new tests — `IN-REPO-SECRET-FILE: token-bearing generated config under extensions/ is high, blocks the gate, and its value is never printed`; `IN-REPO-SECRET-FILE: a quoted token literal in an extensions/ config artifact is caught without the AIOS assignment`; `IN-REPO-SECRET-FILE: the generated companion config shape is caught anywhere in the scanned tree`; `scan scope: extensions/ and sidecar/ text artifacts are scanned for absolute paths, secret-file refs and credential reads`; `clean fixture with ordinary extensions/ and sidecar/ sources passes`; exit 0 | `VERIFIED` |
| `C-34` | Strict `npm run security:check` (owner view) exits 1 on the 14 pre-existing owner/host-blocked profile link-edge findings; 0 workspace-blocking, so `security:gate` and `npm run check` still pass | `npm run security:check` | Summary: 14 findings - critical 0, high 14, medium 0; workspace-blocking: 0 (critical 0, high 0, medium 0); owner/host-blocked: 14 (critical 0, high 14, medium 0); RESULT: FAIL - critical/high findings are blockers (SEC-007, SEC-008, REP-016, REP-017; skill critical-security-audit).; exit 1 | `VERIFIED` |

**Summary:** `total` = 34 rows; `verified` = 23; `unverified` = 11; `planned` = 4 (`C-20`, `C-21`, `C-22`, `C-27`). Manifest `citationAppendix` `heading: "Citation verification appendix"`, `total: 34`, `verified: 23`, `unverified: 11`, `planned: 4` matches this table. **Reviewer note:** re-run C-01–C-16 and C-28–C-34 directly; C-17–C-27 are deliberately unresolved and are not claimed as done anywhere in this plan.

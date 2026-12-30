# AI OS account service — Agency Foundation Phase 1

Standalone Cloudflare Worker + D1 service for **phone-verified identity**, **Agency groups**, **memberships**, **phone-bound email invitations**, and the **hosted acceptance page**. It implements the frozen contract [`spec/account-service-api.json`](../../spec/account-service-api.json) (OpenAPI 3.1, v0.1.0, 16 paths / 19 operations) and the approved plan [`plans/agency-foundation-phase1.plan.md`](../../plans/agency-foundation-phase1.plan.md).

**Status:** **deployed and live-verified** (2026-12-29 UTC). New Worker `aios-account-service` at https://aios-account-service.sparkling-sky-bb67.workers.dev and new D1 `aios-account-service` (id `05fe7d28-4b05-4912-9084-609da347e014`) are live; all 12 tests and the four non-messaging live checks pass. No SMS/email/invitation has been sent. Independent completed-work review: **pass** (32 checks: 28 pass, 4 advisory policy signoffs outstanding, 0 blocking; `.review/gate-result-agency-foundation-phase1-completed.json`).

**Security hold (T-800, 2026-12-29 UTC):** the delivered revision is under a security hold pending the owner-approved remediation recorded in [`docs/audits/security-structure-audit-2026-12-29.md`](../../docs/audits/security-structure-audit-2026-12-29.md). T-792 is not accepted as done until remediation is complete and independently verified. Remediation is **in progress**; this README records the delivered revision's facts and the approved route forward (see [`docs/APPLICATION_STRUCTURE.md`](../../docs/APPLICATION_STRUCTURE.md), [`settings/cloudflare.json`](../../settings/cloudflare.json) and the deployment record below).

## What it does

- **Phone-only identity.** US phones are normalized to `+1XXXXXXXXXX`; sign-in and invitation acceptance use an SMS OTP sent through the existing verified `glaude-harness-signup` Worker (`POST /api/verify/start`, `POST /api/verify/check`). This service never generates, returns or stores an OTP code. Email is delivery/contact only — there is no email sign-in or email OTP.
- **Sessions.** 256-bit random token; only its SHA-256 hash is stored; 30-day TTL; `Authorization: Bearer` or HttpOnly `Secure; SameSite=Lax` cookie `aios_session`; logout revokes. Every request re-checks expiry/revocation.
- **OTP throttle.** 3 starts per phone per rolling 15 minutes, recorded in D1 `otp_starts`; a failed provider send releases the slot.
- **Agency groups and memberships.** `owner`, `admin`, `customer`; **co-owners allowed**; at least one active owner is enforced in SQL; the last owner cannot be demoted or removed; owners are peers; an admin can invite/remove customers only; only an owner changes roles. Customers see only their own membership/group — never the roster.
- **Invitations.** Single-use, hashed (SHA-256 only), 7-day expiry, bound to group + invited phone + delivery email + role; owner/admin creates; admin role only by an owner; email sent via SendGrid from **Glaude Gode \<jason@glaudegode.com\>**; `sent` only when SendGrid returns 202; failure keeps the invitation pending and returns the one-time `inviteUrl` (copy-link fallback). Resend rotates the token (old link dies); revoke/decline/expire invalidate it. No account-existence oracle.
- **Hosted page.** `GET /invite/<token>` is self-contained mobile-first HTML/CSS/JS; untrusted values are written with `textContent` only; CSP `default-src 'none'` with inline style/script and `connect-src 'self'`; no third-party assets.
- **Audit.** Append-only `group_events` / `invitation_events` with actor/time/action; no tokens, hashes, OTPs or full contact data.

## Files

- `src/index.js` — the Worker (`createApp({ now, verify, sendEmail })` for tests; default export `fetch`).
- `migrations/0001_init.sql` — phone-keyed schema for the **new** D1 only.
- `test/helpers.mjs`, `test/api.test.mjs` — Node test runner + `node:sqlite` D1 adapter + injected fake OTP verifier/email (no network).
- `wrangler.jsonc` — Worker name `aios-account-service`, new D1 binding `DB` → `05fe7d28-4b05-4912-9084-609da347e014`, SendGrid Secrets Store bindings by reference, `VERIFY_BASE_URL` default. Observability/invocation logging is off while invitation tokens appear in request URL paths.
- `deploy/` — reviewed deployment tooling relocated into the repository (`README.md`, deploy script, tests): dry-run by default, parameters resolved from [`settings/cloudflare.json`](../../settings/cloudflare.json), credentials only from the approved credential-ref route (never a host secret/parameter file); `--apply` only through the approved host route.
- `release-record.json` — release record citing the quality gate result and the owner release authorization separately, plus the T-800 `securityHold` (see `VALIDATION.md` §9–§10).
- Contract: `spec/account-service-api.json`; parameter source: [`settings/cloudflare.json`](../../settings/cloudflare.json); policy settings: `settings/policy.json`; structure contract: [`docs/APPLICATION_STRUCTURE.md`](../../docs/APPLICATION_STRUCTURE.md); instruction: `docs/AGENCY_INSTRUCTIONS.md`.

## Bindings and environment

| Name | Kind | Value / note |
|---|---|---|
| `DB` | D1 binding | New database `aios-account-service`, id `05fe7d28-4b05-4912-9084-609da347e014` (the signup D1 is not shared). |
| `SENDGRID_API_KEY` | Secrets Store | Store `f0b62e98acb644849608c9e214d42bb9`, secret `SENDGRID_API_KEY` — **by reference**. |
| `SENDGRID_APPROVED_SENDER` | Secrets Store | Same store, secret `SENDGRID_APPROVED_SENDER` — must be the owner-approved `jason@glaudegode.com`; the sender fails closed if it differs. |
| `VERIFY_BASE_URL` | plain var | Default `https://glaude-harness-signup.sparkling-sky-bb67.workers.dev` (existing verified OTP Worker; untouched). |
| `PUBLIC_ORIGIN` | optional plain var | Base for invite links; defaults to the request origin. |

No secret values are stored in this repo or in `settings/policy.json`.

Deployment parameters (account id, `workers.dev` subdomain, Worker/D1 names and ids, Secrets Store id, Worker and verify URLs) are recorded once in [`settings/cloudflare.json`](../../settings/cloudflare.json); `wrangler.jsonc` must agree with it. Credentials are referenced by name only (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) and live in the DSH Host credential service / owner-only Vault.

## Test locally

```powershell
# from the repository root (resolved from platform config; no literal host path)
npm run account:test
```

The suite covers: contract/manifest/policy alignment; health/routing/method/body limits; phone-only auth, sessions, hashing, logout and expiry; OTP throttle and released failed sends; groups, roster privacy and role enforcement; owner preservation/co-owner transfer; invitation lifecycle (create, email, preview, resend rotation, revoke, expiry, decline); atomic accept, wrong OTP, replay and existing-user match; two concurrent accepts (exactly one succeeds; one membership/event/session); email-failure copy-link fallback; hosted page CSP/safe DOM; audit contents; provider-outage fail-closed.

## Deployment record (2026-12-29 UTC) and reproduce steps

**Completed:** D1 `aios-account-service` created (`05fe7d28-4b05-4912-9084-609da347e014`; US/WNAM location preference requested; 16 migration statements applied = 8 tables + 8 indexes verified). Worker `aios-account-service` deployed at `https://aios-account-service.sparkling-sky-bb67.workers.dev` with bindings `DB` → that D1, `SENDGRID_API_KEY` and `SENDGRID_APPROVED_SENDER` by Secrets Store reference, and `VERIFY_BASE_URL` → the existing signup Worker. Live checks: `/api/health` **200** `{"ok":true,"db":"ok"}`, `/api/me` **401**, invalid invite **404**, malformed JSON **400**. The signup Worker (`glaude-harness-signup`, tag `86c4a93b8f4f4fcf9d0cd01972d3acc7`, modified 2026-12-07) and its D1 (`f60aadf3-d926-4885-94fa-c6c7b37803ef`) are unchanged. Evidence: [`deployment-result.json`](deployment-result.json), [`release-record.json`](release-record.json), [`VALIDATION.md`](VALIDATION.md).

**Access route used for the delivered revision (obsolete route; historical record):** the original deployment used a Cloudflare account admin key held in a host secret/parameter file (obsolete route) in-process for D1, plus a 45-minute token minted from it with Workers Scripts Read/Write + Secrets Store Read/Write for the Worker upload; the minted token was revoked in a `finally` block. No token values were printed, stored or committed. [`docs/audits/security-structure-audit-2026-12-29.md`](../../docs/audits/security-structure-audit-2026-12-29.md) records this route as critical finding AUD-01/AUD-09, and T-800 places the delivery under a security hold.

**Approved route forward:** credentials come only from the DSH Host credential service / owner-only Vault by reference (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`); the owner enters values in the secure Host window, and agents/tooling never read a host secret/parameter file or take an admin key from disk. Parameters come from [`settings/cloudflare.json`](../../settings/cloudflare.json). Use the reviewed tooling under [`deploy/`](deploy/) (dry-run by default; `--apply` only through the approved host route; refuses when vault/credential readiness is absent). Known quirk: a minted API token holding D1 Read + D1 Write still gets 401 on the D1 REST endpoints, so D1 operations go through the owner-approved credential reference / Watchdog-admin runner when active. See `.dsh/skills/cloudflare-deploy-access/SKILL.md` and `docs/APPLICATION_STRUCTURE.md`.

**Reproduce steps:**

1. Resolve parameters from [`settings/cloudflare.json`](../../settings/cloudflare.json) (`accountId`, `workersDevSubdomain`, `workerName`, `workerUrl`, `d1Name`, `d1Id`, `secretsStoreId`, `verifyBaseUrl`, `publicOrigin`). The config is the source of truth; do not hardcode these in scripts.
2. Create the **new** D1 database `aios-account-service` through the approved host credential route (US/WNAM location preference), and record its id in `settings/cloudflare.json` and `wrangler.jsonc` (`database_id`). Apply the migration to the new database only:

   ```powershell
   wrangler d1 execute aios-account-service --remote --file=services/account-service/migrations/0001_init.sql
   ```

3. Deploy the new Worker `aios-account-service` with the reviewed tooling under [`deploy/`](deploy/) (dry-run first; `--apply` only through the approved host route, credentials supplied by the host credential seam; do **not** touch `glaude-harness-signup`). The equivalent manual command is:

   ```powershell
   wrangler deploy --config services/account-service/wrangler.jsonc
   ```

   No deployment or redeploy is authorized while the T-800 security hold is active. The vault/credential preflight is now met (vault initialized; both `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` configured in the Host credential seam — metadata only; `deploymentAccess.vaultReady: true`), but the approved host wrapper/runner must supply the refs for a run and the D1-capable host route is still pending.
4. Non-messaging live checks:
   - `GET /api/health` → `200 {"ok":true,"db":"ok"}`
   - `GET /api/me` without a session → `401`
   - `GET /api/invite/<invalid>` → `404`
   - malformed JSON POST → `400`
   - **No real SMS, email or invitation** without the owner's explicit go-ahead (including Jeremy).

## Policy / retention notes

`settings/policy.json` holds the advisor's editable defaults: transactional email/OTP only; no marketing; owner/admin-initiated invitations; "why you received this" line; no roster in email; masking (phone last 4, email local part); retention targets (users active + 30 days after verified closure; otp_starts 24h; sessions 30d + 7d purge; invitations 7d link + 90d post-terminal; events 24 months). **The scheduled purge job is not implemented in this slice** — the frozen contract has no delete endpoint, so nothing is deleted automatically yet. No real invitation (including Jeremy's) is authorized by these defaults; `jeremyInvitation.goAheadGiven` is `false`.

## Known gaps / limits

- No live SMS/SendGrid calls in automated tests or initial live smoke; no browser automation of the hosted page; no broad load test; no account recovery/phone change; no pen test; no purge job.
- Workers observability/invocation logging is intentionally off in `wrangler.jsonc` while invitation tokens sit in request URL paths; the deployed Worker reports `observability: null`. Keep invocation logging off on any future deploy.
- D1 is the single source of truth (no cache). The live signup Worker/D1 are unchanged.
- **Security hold (T-800):** the delivered revision is under a security hold pending remediation of the audit findings; deployment tooling, the credential route and documentation are being moved to the approved vault/credential-ref and structure contract ([`docs/APPLICATION_STRUCTURE.md`](../../docs/APPLICATION_STRUCTURE.md)). See [`docs/audits/security-structure-audit-2026-12-29.md`](../../docs/audits/security-structure-audit-2026-12-29.md).
- Sharing grants, desktop Groups UI, agent tools, AI Gateway 50-free gate/API keys, billing, IdP sync, view-only/public links, shared collaborative containers and templates are later slices (Milestone 2+).

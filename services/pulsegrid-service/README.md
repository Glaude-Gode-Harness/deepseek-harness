# Pulsegrid leaderboard Worker — reference backend

**Status:** reference slice for the [AI OS game-creation runbook](../../docs/runbooks/aios-game-creation.md). **Not deployed.** Its `wrangler.jsonc` contains a placeholder D1 database id. No Cloudflare resource, database, route or credential was created or changed by this slice.

A small Cloudflare Worker + D1 API for the Pulsegrid plugin's public leaderboard:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Worker + D1 readiness; returns service name/version/time only. |
| `GET` | `/api/leaderboard?limit=1..20` | Top scores (default 10), highest first; earlier entry wins ties. |
| `POST` | `/api/scores` | Validate and store one completed run; idempotent on `clientRunId`. |

Contract: [`spec/pulsegrid-api.json`](../../spec/pulsegrid-api.json) (OpenAPI 3.1.0). Schema: [`migrations/0001_init.sql`](migrations/0001_init.sql); rollback: [`migrations/0001_init.rollback.sql`](migrations/0001_init.rollback.sql).

## What is stored

`scores`: `id`, `client_run_id`, `callsign`, `score`, `collected`, `duration_ms`, `created_at`.

No IP address, account id, email, device id, user agent, raw request body or secret is stored or logged. Worker observability is off in the template. The callsign is public and unauthenticated.

## Validation and limits

| Rule | Value |
| --- | --- |
| Body size | ≤ 2048 bytes; `Content-Type: application/json` required |
| `callsign` | 3–16 chars, `^[A-Za-z0-9][A-Za-z0-9 _-]{1,14}[A-Za-z0-9]$` after trim/space collapse; control characters rejected |
| `score` | integer 0–100000; the game can reach at most 60000 in 60s; plausibility checks below |
| `collected` | integer 0–300 |
| `durationMs` | integer 1000–65000; the game hard-caps runs at 60000ms |
| `clientRunId` | 8–64 chars, `^[A-Za-z0-9][A-Za-z0-9_-]{7,63}$`; unique |
| Plausibility | `score <= collected × 500`; if `collected === 0`, `score` must be 0 |
| Rate limit | 5 stored runs per callsign per rolling 60 seconds → `429`, `Retry-After: 60` |
| Idempotency | Same `clientRunId` + same payload → `200` with `duplicate: true`; same id + different payload → `409 idempotency_conflict` |
| CORS | Exact origin allowlist via `ALLOWED_ORIGINS`; no wildcard; no credentials; `Vary: Origin` |
| Errors | JSON `{ ok: false, error, message }` with no internal details |

**Not anti-cheat.** Scores are client-authoritative. These checks stop malformed payloads, obvious junk and casual spam; a modified client can still submit a plausible score. A future slice can add deterministic replay verification: the server re-runs the same seeded rules against an action log. That needs a shared rules module and a reviewed plan; it is not in this slice.

**Rate limit is best-effort per callsign.** It is not identity-based; a new callsign resets it. Add real abuse controls (origin/edge rate limiting, moderation, reporting, age gate) before exposing a leaderboard publicly.

## Run tests offline

From the repository root:

```powershell
node --test services/pulsegrid-service/test/worker.test.mjs
```

In a confined DSH shell where Node's test runner cannot spawn workers (`spawn EPERM`), run it in-process:

```powershell
node --test --test-isolation=none services/pulsegrid-service/test/worker.test.mjs
```

The suite uses `node:test` plus an in-memory D1-shaped adapter over `node:sqlite`; it needs no network, no Wrangler, no Cloudflare credentials and no installed dependencies. It covers: contract ↔ route-manifest agreement, health/D1 fail-closed behaviour, leaderboard ordering/limits, idempotent retries and conflicts, 19 malformed/implausible submissions, body size/content type/JSON failures, exact-origin CORS, rate limiting and recovery, 404/405 handling, and migration apply/rollback plus a check that no identifying columns exist.

## Build and deploy are separate, gated steps

**Local demo mode (no Worker):** leave `PULSEGRID_API_BASE` empty when building the plugin; scores stay in the browser only.

**Future deployment — not authorised today.** At the time of writing, the P-27 security hold (T-792/T-800) is active, the Watchdog admin runner/Cloudflare adapters are inactive, and the D1-capable host route is pending. `docs/APPLICATION_STRUCTURE.md` §6 states that no deployment or redeploy is authorized until those are resolved. This service must **not** reuse the account-service Worker, its D1 database, or its deploy script; those belong to a frozen identity/invitation contract under the same hold.

An owner-approved deployment plan would need to:

1. Record the new Worker/D1 resources and extend the single-worker `settings/cloudflare.json` shape (or an approved multi-worker convention) in a reviewed plan/manifest with `applicationStructure`, `secretsAndCredentials` and `deploymentAccess`.
2. Create a separate D1 database for `pulsegrid-service`, apply `migrations/0001_init.sql`, and replace `REPLACE_WITH_CREATED_D1_DATABASE_ID` in `wrangler.jsonc` with the real non-secret id.
3. Set `ALLOWED_ORIGINS` to the exact DSH Web Client origin(s) that serve the game plugin. A `127.0.0.1` port may change; a deployed DSH origin must be an exact `https://` origin. Never use `*`.
4. Deploy only through the approved Watchdog/host credential route. Credentials are `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` by Vault reference; agents never read, print, log, commit or paste values. The approved host wrapper, not an agent shell, injects short-lived credentials and revokes them in `finally`.
5. Verify: `/api/health` 200; leaderboard empty or existing; OPTIONS/GET from the exact allowed origin returns that single `Access-Control-Allow-Origin`; disallowed origin receives none; submit a test score and read it back; invalid payloads fail closed. Record the observed outputs, not just "deployed".
6. Roll back with the previous Worker version; run `0001_init.rollback.sql` only on an owner-approved fresh database and only after confirming no data must be kept. Never roll back a shared database without an approved plan.

The repository's current deploy tooling is hard-wired to `services/account-service`; a new reviewed deployment recipe is required before this Worker can be deployed. Do not improvise one in a game run.

## Files

| File | Purpose |
| --- | --- |
| `src/index.js` | Web-standard `fetch` handler, `createApp({ now })` for tests, default export for Workers; validation, CORS, D1 queries. |
| `migrations/0001_init.sql` | D1 schema and indexes. |
| `migrations/0001_init.rollback.sql` | Drops indexes then table. |
| `wrangler.jsonc` | Reference Worker/D1/vars template with an explicit placeholder id; not deployable as-is. |
| `test/d1.mjs` | D1-shaped adapter over in-memory `node:sqlite`. |
| `test/worker.test.mjs` | Offline API, security, rate-limit, idempotency and migration tests. |
| `package.json` | `"type": "module"` and the local test script. |

## Limits

- Unauthenticated public leaderboard; callsigns are not unique and no one owns a callsign.
- No moderation, reporting, profanity filter, age gate, retention job or delete endpoint.
- No anti-cheat, no replay verification, no server-side game simulation.
- Rate limit and idempotency are D1 best-effort; concurrent requests may race within the stated rules (the unique `client_run_id` constraint prevents duplicate rows).
- No multi-region tuning, load test or D1 backup/restore drill was performed.
- CORS does not protect the API from non-browser clients; it only controls browser origins. If abuse appears, add edge rate limiting/authentication in a reviewed slice.

# Pinned doc stub — Cloudflare Workers documentation

- **Status:** UNVERIFIED — the external documentation was **not fetched** in this session. This stub records what the plan relies on and the probe that would pin it. It is **not** a snapshot of the vendor page.
- **URL:** https://developers.cloudflare.com/workers/
- **Version / commit:** not recorded (`unversioned`); **retrievedAt:** not recorded (never fetched).
- **Capability:** `CAP-006` (Cloudflare Workers runtime/fetch handler, D1 binding, workers.dev routing).
- **Open question:** `OQ-agency-foundation-phase1-02`.
- **What the plan must see (to be verified against the doc):** the Worker module `fetch(request, env)` runtime contract (compatibility date), binding access on `env`, the `workers.dev` route, and `Secrets Store` binding behaviour (`type: "secrets_store_secret"`, store id, secret name).
- **What is repo-verified today:** the delivered Worker source `services/account-service/src/index.js`, binding configuration `services/account-service/wrangler.jsonc`, and the recorded deployment evidence in `services/account-service/VALIDATION.md` §3 (recorded history, not re-queried in this session).
- **Probe:** fetch the URL at a recorded version/date, quote the runtime/binding sections, set `versionPin` / `retrievedAt` / `section`, and replace this stub with a dated snapshot or supersede it.

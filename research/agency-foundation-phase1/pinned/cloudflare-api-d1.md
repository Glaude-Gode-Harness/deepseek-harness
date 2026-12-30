# Pinned doc stub — Cloudflare API: D1

- **Status:** UNVERIFIED — the external documentation was **not fetched** in this session; this is a requirements stub, not a snapshot.
- **URL:** https://developers.cloudflare.com/api/resources/d1/
- **Version / commit:** not recorded (`unversioned`); **retrievedAt:** not recorded.
- **Capability:** `CAP-007` (Cloudflare API D1 REST endpoints used by the deployment tooling: list/create/query; token permission behaviour).
- **Open question:** `OQ-agency-foundation-phase1-04`.
- **What the plan must see (to be verified):** the D1 database list/create/query endpoints, required API-token permission groups, and the documented behaviour behind the recorded 401/10000 quirk on D1 endpoints for tokens minted with D1 Read/Write.
- **What is repo-verified today:** the deployment tooling `services/account-service/deploy/deploy.mjs` (dry-run default; `--apply` only through the approved route; refuses when readiness is absent) and its 19 tests; the quirk is recorded in `services/account-service/VALIDATION.md` §5 and the `cloudflare-deploy-access` skill.
- **Probe:** fetch the D1 resource reference at a recorded version/date and quote the endpoints/permissions; no token value is read or recorded.

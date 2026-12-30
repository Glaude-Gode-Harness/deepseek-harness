# Pinned doc stub — Cloudflare D1 documentation

- **Status:** UNVERIFIED — the external documentation was **not fetched** in this session; this is a requirements stub, not a snapshot.
- **URL:** https://developers.cloudflare.com/d1/
- **Version / commit:** not recorded (`unversioned`); **retrievedAt:** not recorded.
- **Capability:** `CAP-005` (D1 SQL dialect parity: CHECK constraints, partial unique index, ISO-8601 TEXT timestamps, foreign-key enforcement/limits, statement/batch size).
- **Open question:** `OQ-agency-foundation-phase1-03`.
- **What the plan must see (to be verified):** supported SQL features (`CHECK`, `CREATE UNIQUE INDEX ... WHERE`, `TEXT` timestamps), whether foreign keys are enforced, `batch()` atomicity semantics, parameter binding, and the D1 SQL limits.
- **What is repo-verified today:** the migration `services/account-service/migrations/0001_init.sql` executes against Node `node:sqlite` via the service tests (`npm run account:test`, 12/12 pass) and a rollback round-trip is run by `spec/schemas/agency-foundation-phase1/consistency-check.mjs`; recorded D1 apply (16 statements, 8 tables, 8 indexes) in `services/account-service/VALIDATION.md` §3 was **not re-queried** in this session.
- **Probe:** fetch the SQL/limits sections at a recorded version/date; optionally confirm against the D1 through the approved credential route (`vaultReady` is now true; the approved D1 host route/runner remains pending and the live schema was not re-queried).

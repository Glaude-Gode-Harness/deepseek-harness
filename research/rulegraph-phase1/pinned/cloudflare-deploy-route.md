# Pinned Cloudflare deployment route for RuleGraph

Derived from `docs/APPLICATION_STRUCTURE.md` §3–§9 and `settings/cloudflare.json` on 2026-12-29 UTC.

- Parameters resolve from `settings/cloudflare.json`; no account IDs, subdomain, Worker/D1 names or resource IDs are hardcoded in plans, scripts or profiles.
- Credentials come only from the DSH Host credential service / owner-only Vault by reference: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, plus new `RULEGRAPH_INGEST_TOKEN` and `RULEGRAPH_QUERY_TOKEN` for the graph service.
- No agent reads a host secret/parameter file. The owner enters new values through the secure Vault; the Worker bindings are set by the owner-approved Watchdog runner.
- Deployment tooling must be repository-resident, dry-run by default, and `--apply` only through the approved Host/Watchdog route. It never uses a broad admin key from disk.
- T-792/T-800 security hold is active until the owner completes SEC-008 and authorizes deployment. This planning slice does not provision or deploy anything.
- The Worker config uses D1 binding `DB`; D1 migrations are the repository contract files under `spec/schemas/rulegraph-phase1/migrations/`. Observability logs/traces are enabled with no request-body or reasoning-content logging.

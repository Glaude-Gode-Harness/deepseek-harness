# SEC-008 owner-approved exception — 2026-12-30

## Decision

- **Owner:** Jason Trindade
- **Recorded:** 2026-12-30 (America/Los_Angeles)
- **Gate:** `GATE-SEC008`
- **Authority:** owner response in the active DSH session; mirrored on board task `T-836`.
- **Disposition:** **temporary exception approved** for the AI OS plugin-distribution Phase 1 plan review and implementation only.

The three host-side MCP token files described in the value-free residual audit may remain temporarily in place. They are treated as **non-blocking for this local Phase 1 scope only** because the repository-side work is frozen to the already reviewed plan, and the prior build work is intended to be resumed and completed without further host-profile or credential changes.

## Exact boundary

This exception does **not** authorize any of the following:

- reading, copying, printing, moving or deleting token values;
- creating or changing a credential reference or Vault value;
- editing the DSH desktop profile or MCP consumer configuration;
- installing a plugin or mutating a live profile;
- publishing, deploying, creating a repository, or migrating bundles;
- Phase 2 repository or Open Chat extraction work;
- changing the approved Phase 1 requirements, file structure, task gates or acceptance criteria.

The existing `T-792/T-800` security/release hold remains active for profile, installation, publication, deployment and migration work. The implementation freeze remains in effect until a fresh independent plan review passes. `T-837` must not start before that pass.

## Expiry and follow-up

The exception expires when the Phase 1 implementation is handed back to the owner for review. Full SEC-008 closure through credential-reference migration and value-free retirement remains owner/Host follow-up and is not waived for later plans, profiles, installation, publishing, deployment or Phase 2 migration.

## Evidence (value-free)

- `.review/gate-result-aios-plugin-distribution-r4.json` — prior formal failure identifying the single SEC-008 blocker.
- `docs/audits/disposal-record-2026-12-29-vault-sweep.md` — residual host token-file record; values are not present.
- `docs/audits/SEC-008-owner-action-2026-12-29.md` — the Route B exception option.
- Board `T-836` — owner decision and narrow scope recorded on 2026-12-30.

No secret value, masked value, fingerprint or token content was read or recorded for this decision.

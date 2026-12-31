# SEC-008: Cordis installation runtime tokens are ignore-listed, not Vault-owned secrets

- **Recorded:** 2026-12-30 (UTC)
- **Authority:** human owner (Jason Trindade), owner message 2026-12-30
- **Task:** P-22 / G-199 / T-866 follow-up; SEC-008 / GATE-SEC008
- **Related:** `secrets.sweep`, `docs/audits/SEC-008-owner-exception-2026-12-30.md`, `docs/audits/disposal-record-2026-12-29-vault-sweep.md`, `docs/audits/aios-container-service-implementation-2026-12-30.md` §7, K-780, K-781.

## Owner citation

> "The SEC-008 tokens relate to the current Cordis installation and I was concerned about swapping them out as they would be tied to the package manifest and boot sequence if that sweep was done. I dont think those tokens are the responsibility of the vault and should have been on the ignore list."

## Decision

| ID | Decision |
|---|---|
| D-SEC008-01 | The three host MCP token files listed in `secrets.sweep` as sources `token-cloudflare-mcp`, `token-findings-mcp` and `token-board-mcp` (under `~/.dsh`) are **Cordis installation/manager runtime tokens** tied to the current Cordis package manifest and boot sequence. They are **not vault-owned secrets** and are not SEC-008 residual items requiring Vault migration or retirement. |
| D-SEC008-02 | The files **stay in place**. The Vault sweep must not read, copy, print, move, swap, rewrite, or delete them. Their consumers continue to read the files directly; no package manifest, consumer configuration, desktop profile, credential reference or boot sequence is changed by this decision. |
| D-SEC008-03 | The three sources are added to the `ignore.sources` list in the value-free `secrets.sweep` map (`token-cloudflare-mcp`, `token-findings-mcp`, `token-board-mcp`) so future sweeps skip them. `scripts/verify.mjs` asserts they remain ignore-listed. |
| D-SEC008-04 | The earlier Phase 1 temporary exception (`docs/audits/SEC-008-owner-exception-2026-12-30.md`) is **superseded for these three files** by this scope decision: they are out of Vault scope rather than temporarily excepted. The security/release hold for deployment, publishing, install, profile mutation and other credential migration is unaffected. Other SEC-008 requirements for repository stray secret files, new secret files, and non-Cordis host credentials remain in force. |

## Effect on review and evidence

- The completed-work review of `e37507a` recorded SEC-008 as a blocker because the Phase 1 exception had expired and the reviewer treated the three files as unretired vault migration candidates. With this owner clarification they are **not vault migration candidates**, are ignore-listed, and no SEC-008 blocker remains for these three files. The review record at `.review/gate-result-aios-plugin-distribution-t866.json` is not rewritten (append-only evidence); the next review and the ledger addendum should cite this decision.
- `secrets.sweep` remains value-free. No token value, masked value or fingerprint was read, printed, written or changed for this decision. The token files were not opened, moved or deleted.
- No code, profile, package manifest or boot-sequence change was made to accommodate a sweep.

## Verification

- `secrets.sweep` parses as JSON and `ignore.sources` contains the three source ids.
- `node scripts/verify.mjs` passes the new ignore-list assertions.
- The sweep map still lists the three sources for documentation; ignored sources are skipped by the sweep per the map's `note`.

## Follow-up

- The remaining T-866 blockers are tracked in `docs/audits/aios-container-service-implementation-2026-12-30.md` §7: review of the SEC-001 fix commit `d33ed63`, plan/schema/workflow/diagram/spec/journey/task-gate integration (REP-016, 020, 021, 022, 023, 025, 026, 028), the OPEN role matrix, and advisory policy signoffs POL-001/002/006/007.

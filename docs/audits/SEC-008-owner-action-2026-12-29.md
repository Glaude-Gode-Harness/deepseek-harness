# SEC-008 owner action notice — 2026-12-29

**Status: OPEN blocker.** This is the owner/host action required to clear the remaining formal plan-review blocker for the AI OS plugin-distribution plan (T-836). No secret value is recorded here; do not open or paste the file contents.

## Fresh formal review

- Result: **fail**, 39 pass, **1 blocker fail (SEC-008)**, 8 policy/legal advisory items, 0 gate errors.
- Evidence: `.review/gate-result-aios-plugin-distribution-r4.json` (validated by `review_gate_check`, declared and computed decision `fail`).
- T-837 / Phase 1 implementation remains blocked.

## Exact host locations (from value-free security audit and disposal record)

The three active MCP token files are under the user DSH home:

| Host file | Recorded size | Consumer recorded in the audit |
| --- | ---: | --- |
| `C:\Users\jason\.dsh\cloudflare-mcp.token` | 53 B | Read by absolute path in `C:\Users\jason\.dsh\profiles\desktop\cordis.patch.yml` line 179 |
| `C:\Users\jason\.dsh\findings-mcp.token` | 43 B | Read by absolute path in `C:\Users\jason\.dsh\profiles\desktop\cordis.patch.yml` line 194 |
| `C:\Users\jason\.dsh\board-mcp.token` | 127 B | Used by the board MCP tooling |

Sources: [security-structure-audit-2026-12-29.md](security-structure-audit-2026-12-29.md) AUD-02 lines 108–110 and 165; [disposal-record-2026-12-29-vault-sweep.md](disposal-record-2026-12-29-vault-sweep.md) lines 50 and 60–62. The disposal record labels the same three sources `token-cloudflare-mcp`, `token-findings-mcp`, and `token-board-mcp`; each was saved under a `SWEPT_…` credential-seam ref with `sourceState: "file_kept"` and was **not** unlinked because the DSH profile/MCP tooling still reads the files.

## Owner resolution — choose one route

**Route A — migrate consumers to credential refs and retire the files (full closure):**

1. Switch the DSH desktop profile config for the Cloudflare and Findings MCP consumers from the token-file reads at `cordis.patch.yml` lines 179 and 194 to credential references resolved from the DSH credential seam (using the existing `SWEPT_…` refs already stored or owner-entered canonical refs).
2. Switch the board MCP tooling consumer from the third token file to its credential reference.
3. After consumers are verified on refs, delete/retire the three files from the DSH home. Do not paste their values into chat, config, or logs.
4. Write a value-free disposal record: each file path, ref name, disposition, and UTC date.
5. Update `GATE-SEC008`, the plan's §10/§20 security-hold statements, and the manifest `securityHold`; keep the hold active until verified; then re-run the formal plan review.

**Route B — owner-approved documented exception:**

1. Record an explicit owner-approved exception with scope, rationale, and date for the three host files.
2. Update `GATE-SEC008`, the plan's §10/§20, and the manifest `securityHold`/exception record; keep the hold state truthful.
3. Re-run the formal plan review.

## Boundaries

- Agents must not read, copy, move, delete, or print token values. The locations above come from value-free audit/disposal records; the files themselves were not opened for this notice.
- The repository secret/structure gate is clean (`workspaceBlocking.total = 0`; the 15 remaining findings are owner-host out-of-tree profile links). The formal review's single blocker is the host-side SEC-008 residual above.
- The baseline-tree content manifest was captured before this notice and the fresh formal result; those post-review evidence files are expected additions and are not a code change.

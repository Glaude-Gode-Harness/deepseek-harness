# Project board source of truth and paid mirror

- **Recorded:** 2026-12-31 (working date; UTC 2026-12-31T20:3xZ)
- **Authority:** human owner (Jason Trindade), owner direction of 2026-12-31:
  > "the local project board was going to become the source of truth and the remote project board would be a mirror on the paid version. This has been causing a problem for the project with writing to the project board and it should be fixed."
  and owner approval of the lead's proposal: "Local→remote mirror: I recommend local-only writes now (agents use pm_* only; remote board read-only/write tools disabled) and a one-way local→remote mirror as the paid backup. Confirm that direction..." → owner: "Agreed."
- **Status:** **Local-only writes are the rule.** The desktop profile's agent-facing remote board MCP server is disabled. The one-way local→remote mirror is **designed below but not implemented**; no agent, script or Watchdog operation writes to the remote board as a mirror in this change.
- **Related:** [README](../README.md), [Watchdog capability inventory](WATCHDOG.md), local knowledge record K-778 (owner direction + 2026-12-30 import), [Container deployment](containers/README.md), [Project Manager Container](containers/PROJECT_MANAGER_CONTAINER.md).

## 1. The two boards

| Surface | Where it lives | Role | Who may write |
| --- | --- | --- | --- |
| **Local board** | `$DSH_HOME/project-office/state.json` (this host's DSH home is `~/.dsh`) | **Single source of truth** for projects, goals, tasks, knowledge, repos, skills, watchdog events | Local `pm_*` tools (`pm_board`, `pm_goal`, `pm_task`, `pm_knowledge`, `pm_repo`, `pm_watchdog`, ...), the project-office plugin, and the desktop Project Manager UI routes (`/project-office/state`, `/project-office/agents`, `/project-office/control`) |
| **Remote board** | `race-team-findings` Worker (`https://race-team-findings.glaudegode.workers.dev`) over D1 `race-team-findings` (`fdfa0143-9dff-4868-b8aa-b65d7da51023`, account `6ebd6fd405000633fd2129468f69c9da`) | **Paid external mirror / backup** only | No agent write path is enabled. The remote board is populated by an explicit, owner-approved one-way mirror operation (not implemented) or a recorded owner-directed import/restore. Watchdog's own approval-routing/findings calls are a separate Host-seam channel, not an agent board write. |

The remote board is **not** a second live board and it is **not** where the team works. On 2026-12-31 the remote P-22 showed only 2 goals and 13 tasks (the 2026-12-30 import), while the local P-22 had 139 tasks and the local store had 216 goals / 912 tasks / 833 knowledge entries. Writes made through the remote MCP did not appear locally; some remote transitions failed (`wip_denied`, `invalid_transition`). That split is the problem this record fixes operationally.

## 2. What changed in the desktop profile (owner-approved)

`$DSH_HOME/profiles/desktop/cordis.patch.yml` → `mcp-manager.servers.board`:

```yaml
board:
  transport: streamable-http
  url: https://race-team-findings.glaudegode.workers.dev/mcp
  enabled: false          # local board is source of truth; remote mirror is paid backup only
  headers: { ... }        # bearer from the existing runtime token file; unchanged
```

- The `board` MCP server is switched **off** (`enabled: false`); its `mcp__board__*` tools disappear from the model tool catalog after the desktop DSH Host restarts/reloads. This is a DSH MCP-manager setting; it is read at activation, so it is **not** live in sessions that started before the restart.
- The remote Worker, D1 and existing bearer token are left in place for the future one-way mirror and for a deliberate owner-approved read-only inspection. Nothing was deleted, rotated or copied.
- The local board and the `pm_*` tools are unchanged and remain the working write path. Watchdog's `findings` + `approvalRouting` config uses the Host credential seam (`HOST_TOKEN`, `FINDINGS_TOKEN`), not this disabled agent MCP connection, so Watchdog approval routing is not broken by this change.
- **Until the Host is restarted:** agents in a running session must treat `mcp__board__*` as read-only legacy and must not write through it. Use `pm_*` only. If a running session was started before the profile change, its stale `mcp__board__*` tools are not authority for board state.

## 3. Rules for agents and the Project Manager Container

1. Read board state with `pm_board` (local). Create/update goals and tasks with `pm_goal` / `pm_task`; record durable knowledge with `pm_knowledge`; register repos with `pm_repo`. The local Project Manager UI reads the same state.
2. **Do not call `mcp__board__*` for writes.** Remote tool names in old transcripts/plans are legacy. Do not write D1 directly.
3. Report the local board task id (for example `T-923`, `G-217`) to the owner; do not claim a remote mirror has the change until a mirror operation has run and its receipt is recorded.
4. A task is only `done` by owner acceptance. Agents move work to `review`; local board transitions use `pm_task`.
5. The Project Manager Container binds the local board through its policy (`pm_*`) and deliberately binds **no** `board` MCP connection. It uses FlowGate (`flow_*`) for process and `mcp__watchdog__*` for governed provider requests.

## 4. Paid one-way mirror — design (not implemented yet)

Goal: protect the local board as an external backup/mirror on the paid Cloudflare Worker/D1 **without ever making the remote copy authoritative or allowing remote writes to flow back**.

Design constraints:

- **Direction:** local → remote only. No remote → local path; no conflict resolution from remote; remote edits are either refused or ignored and reported as drift.
- **Source:** a snapshot of the local board state (`$DSH_HOME/project-office/state.json`) for the selected project(s), read by the Host/Watchdog process, never by an agent with a credential.
- **Identity:** stable project/goal/task ids and a recorded source revision/hash. Collisions such as remote goal `G-192` already belonging to another project (recorded in K-778 mapping local G-192 → remote G-245) must be handled by an explicit mapping table stored with the mirror run, not by rewriting local ids.
- **Writes:** idempotent upserts through the remote Worker's approved API (or a D1 migration) executed under an owner-approved Watchdog operation with short-lived minted credentials that are revoked in `finally`; record only token ids. No delete propagation by default; a local archive/delete is reported, not mirrored destructively.
- **Runner:** the WSL `dsh-web-host` Watchdog executor (or the later single approved executor) — not a second Windows runner against the same relay (see README, "Watchdog executor"). The mirror must be a governed Watchdog/Host operation, not an agent script reading `FINDINGS_TOKEN`/`HOST_TOKEN`.
- **Receipts:** store per-run counts (projects/goals/tasks upserted/skipped/failed), source hash, remote readback, token id(s), expiry and `secretsExposed:false` under `docs/audits/` or the Watchdog request receipt; never store token values.
- **Failure:** fail closed on remote errors; retry is whole-snapshot idempotent; a partial run records the failure and does not mark the mirror complete. Local board stays authoritative and writable during a failed mirror.
- **Verification:** diff local snapshot vs remote readback for the mirrored project; record `localRemoteMatch` and drift; never overwrite local state from remote.
- **Not built in this change:** no mirror script, Watchdog operation, schedule or remote backfill was added. The 2026-12-30 import (K-778) remains the last recorded remote population. The next change is a governed mirror operation under Watchdog.

## 5. Verification of this change

- Local write proof: `pm_goal action=create` created `G-217`; `pm_task action=create` created `T-923` (plus subtasks `T-924`–`T-927`) in local P-22, and `pm_board project=P-22` reads them back.
- Profile change proof: `mcp-manager.servers.board.enabled: false` is in the desktop profile patch; it takes effect after the desktop Host restarts/reloads. Before restart, `mcp__board__*` still exists in the already-running Host.
- Remote board was **not** modified by this change.
- Watchdog registration state: see [README](../README.md) "Project board, Watchdog executor and provider access" and `mcp__watchdog__activation_status` after reload.

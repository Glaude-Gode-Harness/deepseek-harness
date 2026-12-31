# README and Container parity — 2026-12-31

**Task:** P-22 / G-213 / T-908 · **Status:** README and parity records updated in the working tree; owner acceptance pending. No UI, application source, budget or `.flowgate` state was changed by this task.

**Owner direction (2026-12-31, workspace path elided):** *"and the other document that will need to be in parity is the [workspace]/README.md file and the super container and container artifacts which we had been working on. Its like Desktop AI OS (Super Container) and Apps (Container). You can check the commits for the planning files."*

**Authority read:**
- Super Container target: [2026-12-30-super-container-product-bundle.md](../decisions/2026-12-30-super-container-product-bundle.md) — D-SUPERCONTAINER-01..07, D-CONTAINER-13.
- First-class Container service, docs pin, legacy mirror, OAuth, Six-role target: [2026-12-30-container-first-class.md](../decisions/2026-12-30-container-first-class.md) — D-CONTAINER-01..12; [2026-12-30-container-role-matrix-adopted.md](../decisions/2026-12-30-container-role-matrix-adopted.md).
- Container artifact evolution: [2026-12-30-container-artifact-evolution.md](../decisions/2026-12-30-container-artifact-evolution.md) — D-CONTAINER-19..24; plan §8.18; [settings/container-artifact-pipeline.json](../../settings/container-artifact-pipeline.json).
- Completed-loop target and limits: [2026-12-30-container-completed-agent-loop.md](../decisions/2026-12-30-container-completed-agent-loop.md).
- Super Container manager UI: [audit 05](aios-dsh-ui-fork-merge-2026-12-31/05-super-container-manager-existing-ui.md).
- Watchdog content-first and Reviews: [2026-12-30-watchdog-content-first.md](../decisions/2026-12-30-watchdog-content-first.md) — D-WATCHDOG-01..03; [2026-12-30-watchdog-review-artifacts.md](../decisions/2026-12-30-watchdog-review-artifacts.md) — D-REVIEW-01..08.
- README-attached FlowGate/source-of-truth contract: [FLOWGATE_AGENT_ACK.md](../FLOWGATE_AGENT_ACK.md); evidence [evidence.json](aios-flowgate-agent-ack-2026-12-31/evidence.json).
- Planning commits checked: `e37507a` (first-class Container/OAuth), `0affd53` (role matrix), `7d1f925` (Super Container bundle), `7f41677` (container artifact / graph), `7e2c335` (completed loop), `14994b0` (loop DESIGN shape), `264030c`, `c80ad98` (plan/spec slices), `7dc0733` (UI merge audit), `6e3869f` (Watchdog content-first), `a9b7d1b` (Watchdog review artifacts).
- README's last pre-edit commit was `b884df9` (2026-12-30T00:22:28-08:00), **before** all of those container/Watchdog/FlowGate commits.

## 1. What was observed (2026-12-31)

- **Live Container store** `~/.dsh/storages/aios_containers.json`: one flat record `cnt_ac9da952e2f2` ("Containers"), record revision 3, mode `developer`, owner `usr_8f9d670ab08e088a`, repo root this workspace, branch `master`, `resources.docs: null`, connections `cloudflare, identity, microsoft_learn, watchdog, board`, one attached session `session-da4812b0…`. **No `kind`, parent, members or release fields.**
- **Container artifact ledger** `~/.dsh/aios/container-artifacts.jsonl`: r1–r3 existed; r3 was recorded at FlowGate ledger seq 21 while live state was seq 28. Recorded **r4** through the designed CLI only (append-only, no hand edit; backup `relay/_t908-backups/container-artifacts.jsonl.before-r4`):
  - r4 digest `cb7e4b5aaf0fa79f72de787d14d4ef714d941f4e08b4c9b8ba749404a32df2e5`, recorded `2026-12-31T11:04:39.865Z`, stage `S1`, gate `G1` in-progress, role `repo-container` (candidate), ledger head seq 28.
  - `node scripts/container-artifact.mjs verify` → `PASS container artifacts: 4 revision(s), 1 container(s)`.
- **Governance graph** rebuilt to `b_8c3527770166b3de`: **664 nodes, 1,555 edges**, content digest `2f2f03e60c76597e8d881db6d2e30a5fa6504ff6895b16c34a0358dc318a986f`, parity **pass**, integrity **9/9**, **17 gaps**; 4 `ContainerArtifactRevision` nodes verified; runtime bindings remain **0**.

## 2. README drift found

| ID | Severity | Drift | Source of truth |
|---|---|---|---|
| F-README-CONTAINER-PARITY-01 | major | README said pinning a docs repo stores it in `aios_chat_container` and attaches it to future prompts as the **authoritative docs source of truth**. Contradicts the authoritative-store rule and the no-attach rule. | `index.js` lines 1258–1286 (`aios_containers` authoritative; `aios_chat_container` deprecated mirror, never authoritative); D-CONTAINER-01/04/05/07; `lib/containers.js` lines 25–27, 652; [implementation record](aios-container-service-implementation-2026-12-30.md). |
| F-README-CONTAINER-PARITY-02 | major | README had **no** Super Container / App Container model, container-artifact ledger/CLI/gate/parity, or implemented-vs-target status. A reader could not tell that Super Container is an adopted target and that the live record is flat. | D-SUPERCONTAINER-01..07; D-CONTAINER-13/19..24; live `aios_containers.json` and `container-artifacts.jsonl`; graph build above. |
| F-README-CONTAINER-PARITY-03 | major | README listed **Watchdog** among chat + content split windows and said **OAuth MCP connections are not available** (mcp-manager 0.2.2-rc.5). Current code is content-first and OAuth-capable. | `client.js` lines 2370–2378 (`windowUsesContentChatSplit` excludes `watchdog`); D-WATCHDOG-01..03; `index.js` lines 522–660 (OAuth); D-CONTAINER-10; `client.js` OAuth labels/controls around lines 1549–1559, 12270–12295. |
| F-README-CONTAINER-PARITY-04 | minor | README said the Host adds "three read-only routes" and "two owner-only connection-bridge routes" and opens two storage domains. Current Host registers 13 routes and opens seven storage domains; Containers was also missing from the README home/Menu/Admin lists. | `index.js` route table lines 3105–3459; `ROUTE_PREFIXES` line 85; domains `aios_containers`, `aios_chat_container`, `aios_profiles`, `aios_watchdog_connections`, `aios_watchdog_policy`, `aios_review_artifacts`, `aios_video_reviews`; `client.js` lines 2182–2196, 14725, 14805; D-CONTAINER-04. |
| F-README-FLOWGATE-PARITY-01 | major | README had no FlowGate/source-of-truth parity, session-start acknowledgment, governance-graph or budget-change-control status, so the root README did not point agents to the process contract. | [FLOWGATE_AGENT_ACK.md](../FLOWGATE_AGENT_ACK.md); [AGENTS.md](../../AGENTS.md); graph rebuild above; budget decisions proposed, none approved. |
| F-CONTAINER-ARTIFACT-PARITY-01 | resolved | Container artifact ledger was stale at r3 (FlowGate ledger seq 21) vs live seq 28. | Recorded r4 via `scripts/container-artifact.mjs record`, verified, rebuilt graph. No hand edit. |

## 3. README changes applied

`README.md` SHA-256 before: `229c91df7808ce7cdee6e7afb73508cb798fc4dbcbbb023f6ef3cf706bb30b0c`; after: `acb7f739e330150ea9adb5571052200b52207f49d2cabf85c2677c783a70c989` (working tree, uncommitted).

1. **Open Chat → Container paragraph (line 13):** now says the tab is a view over the authoritative `aios_containers` record (name/revision/attach state, Attach/Detach, link to Containers); a docs pin writes the container docs resource and a deprecated `aios_chat_container` compatibility mirror, **never authoritative**, and **never attaches a session**; links to D-CONTAINER-01..07 and the new section.
2. **Content-window list (line 18):** adds **Containers** and the other window apps to the chat + content split; moves **Watchdog** out and states it is content-first with chat from the footer Chat launcher (D-WATCHDOG-01..03).
3. **Menu/Admin/home lists (lines 19–20):** adds **Containers** to the Admin drawer, user Menu drawer and home-tile description (D-CONTAINER-04).
4. **New section “Containers, Super Container and container artifacts”:** owner framing Desktop AI OS = Super Container, Apps/repositories = Containers; implemented first-class service, docs-pin/mirror rule, OAuth, container artifact schema/ledger/CLI/gates/observed r4, graph projection; explicit **target model — not yet implemented** (Super Container kind/parent/members/release; six-role matrix/Host Workers/Kernel/Shell; completed loop); source-of-truth/parity rule.
5. **New section “FlowGate governance and source-of-truth parity”:** pinned FlowGate 0.1.0 on DSH 0.2.1-rc.5; `.flowgate/` single source of truth and stage-authored vs plugin-owned files; session-start acknowledgment (`FLOWGATE-AGENT-ACK-v1`, skill `flowgate-session`, `FLOWGATE ACK v1 — read and accepted.`); current A-001 S1/G1 state; budgets unchanged and no approved change; governance graph build/size/parity/gaps; open gaps F-FLOWGATE-GRAPH-01, F-FLOWGATE-SETUP-01..03 and HMAC/runtime-binding limits.
6. **Watchdog paragraph (line 144):** OAuth now documented as supported for streamable-http with credential key/client-id/scope and Authorize/Sign out, with the "external provider sign-in not exercised end-to-end" limit; **Reviews** documented (review artifacts above video reviews, sourced blockers only, owner-only Accept/Decline/Defer/Comment); Container guard added to the guard sentence.
7. **Host routes/domains paragraph (line 146):** replaces the stale "three read-only / two connection-bridge routes / two domains" text with the current route and domain inventory and links [docs/DEVELOPER_API.md](../DEVELOPER_API.md).

## 4. Parity boundaries kept explicit

- **Implemented:** first-class Container service (`aios_containers`, `aios.container/1`, Containers app, Host guard, `container_status`), legacy mirror rules, OAuth form/registration (external sign-in not exercised), container-artifact revisions r1–r4, graph projection and verify.
- **Owner-adopted target, not implemented:** Super Container as first-class product Container with per-repository child Containers (no `kind`/parent/members/release in schema or live record); six-role matrix/access levels; Host reusable Workers/delegations/execution events; Kernel/Shell platform Containers; end-to-end container-completed loop.
- **Not claimed:** automatic artifact capture on every container mutation; guard-denial persistence; runtime bindings above 0; HMAC verification; full S0–S6 FlowGate completion; local `pnpm verify:host` gate; final project.md.

## 5. Checks run

| Check | Result |
|---|---|
| `node scripts/container-artifact.mjs verify` | PASS — 4 revisions, 1 container |
| `node scripts/container-artifact.mjs list` | r1 S0 pending; r2–r4 S1 active; r4 digest `cb7e4b5a…` |
| `node --disable-warning=ExperimentalWarning scripts/governance-graph.mjs parity` | `result=pass`, build `b_8c3527770166b3de`, digest `2f2f03e6…` |
| `node --disable-warning=ExperimentalWarning scripts/governance-graph.mjs status` | 664 nodes / 1,555 edges; gaps 17; ContainerArtifactRevision:4; Container:1; runtime bindings 0 |
| Graph SQL `ContainerArtifactRevision` | r1, r2, r3, r4 all `VERIFIED` |
| README local link sweep | 74 local links, all resolve (after this audit file is present) |
| `node --check` / UI / budget | no source/UI/budget change by this task; not rerun for README-only edits |

## 6. Files changed by T-908

- Modified: `README.md`.
- Added: `docs/audits/aios-readme-container-parity-2026-12-31.md`.
- Updated (T-905 records): `docs/FLOWGATE_AGENT_ACK.md`, `docs/audits/aios-flowgate-agent-ack-2026-12-31/evidence.json` (graph build, 4 revisions, new findings).
- Outside the repository (derived/local state, not hand-edited): `~/.dsh/aios/container-artifacts.jsonl` (r4 appended by CLI), `~/.dsh/aios/governance-graph.sqlite` (rebuilt), `relay/_t908-backups/*` (pre-r4 backups).
- Not changed: `.flowgate/**`, `.flowgate/config.yaml` budgets, `index.js`, `client.js`, `lib/**`, `settings/**`, UI/review artifacts owned by other agents.

## 7. Remaining work / follow-ups

- T-906: fix static FlowGate `evidence_ref` path mapping and add an existence check (F-FLOWGATE-GRAPH-01).
- T-907: record `verify:host` evidence or an owner waiver; finalize `.flowgate/project.md`; supersede stale D-BASE-03 wording (F-FLOWGATE-SETUP-01..03).
- Super Container schema/migration/UI (kind, parent/members, release) and the adopted six-role/Worker/ExecutionEvent loop remain planned slices (G-201/T-868, G-202/T-869; D-SUPERCONTAINER-01..07; role-matrix record).
- Budget proof-gated change control remains proposed; owner decisions D-BUDGET-CHANGE-01/02 pending; no budget value approved or applied.
- All working-tree changes are uncommitted; the repository's pre-existing review-ledger debt remains outside this task.

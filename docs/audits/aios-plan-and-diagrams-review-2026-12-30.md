# Reviewer analysis — AIOS plugin-distribution plan and the three diagrams (2026-12-30)

**Reviewer role:** independent reviewer (review only; no code, plan, profile, install or registry change made).
**Repository HEAD reviewed:** `1e86a6d` (`docs: add connected-plugin connection map for the running AI OS Desktop (T-858)`).
**Plan reviewed:** [plans/aios-plugin-distribution.plan.md](../../plans/aios-plugin-distribution.plan.md) + [manifest](../../plans/aios-plugin-distribution.manifest.json), baseline `4944dbf`, revisions through `ed4579b` / `1c47c89` and the later documentation-only commits.
**Diagrams reviewed:** `deepseek_mermaid_20261230_23d60e.mermaid` (layers), `deepseek_mermaid_20261230_235eb8.mermaid` (gating), `deepseek_mermaid_20261230_ea6c91.mermaid` (review ledger).
**Companion inventory:** [aios-controlled-bundle-and-plugin-inventory-2026-12-30.md](aios-controlled-bundle-and-plugin-inventory-2026-12-30.md) and [63-item classification CSV](aios-plugin-inventory-63-classification-2026-12-30.csv).

## Owner focus correction (received 2026-12-30, after the first review pass)

The owner clarified the main product focus: **take what DeepSeek Harness has and bring it into the AI OS and the Open Chat Container. The Container pins the related resources like a node and significantly improves performance.**

This is a different center of gravity from the plugin-distribution gate. Applied to the plan and code, it means:

- **The current plan is an enabler, not the main-focus plan.** [plans/aios-plugin-distribution.plan.md](../../plans/aios-plugin-distribution.plan.md) line 56 explicitly puts "Changing `index.js`, `client.js`, Open Chat app behaviour, shell/kernel boundaries or the Container tab" out of scope; line 154 marks `OQ-aios-plugin-distribution-09` (resource/Container-tab declaration) as a non-blocking Phase 2 product decision; line 486 puts Container resource declarations inside the future shared client/kernel contract. Passing this plan's gates is therefore **not** evidence that the owner's Container/resource-pinning objective is implemented.
- **What the Container does now (verified in code and the two screenshots):**
  - Screens show Workspace `C:\Apps\ai-os-desktop-2027`, Repo branch `master` with no docs repo pinned, DataSource connections (Coding Lab Board/`board` 91 tools, Cloudflare 8, Identity 2, Microsoft Learn 3, Stripe failed, Watchdog 7), and Publishing providers Cloudflare Off / GitHub Off. Guardrail status is shown for cloudflare/github credential refs; the CTA is **Connect / manage in Watchdog**.
  - The only **persisted pin** is `docsRepo`, stored in the DSH storage domain `aios_chat_container` as `{ version, revision, pins }`, keyed by workspaceId/cwd/sessionId (`index.js` lines 839–874, 1037–1068; `client.js` lines 3443–3670). `normalizeContainerDocument` accepts only a pin that has a `docsRepo`.
  - Workspace/cwd is read from the selected DSH session; Repo is read live by `readRepositoryAt(cwd)` (git root/branch/remote); DataSource is read live from `/api/aios-watchdog/connections` (the DSH MCP manager list + tool counts); Publishing is read live from the provider/credential bridge. Those are **displayed**, not pinned into the Container document.
  - The docs pin's runtime effect is a `<system-reminder>` appended to each outgoing user message naming the pinned repo as the authoritative docs source (`client.js` lines 8140–8141). No cache, node/resource graph or tool/connection pin is stored.
- **The "pins related resources like a node / significantly improves performance" capability is not yet evidenced in this repo.** There is no general resource-pin schema (only docsRepo), no DSH-capability-to-AI-OS resource mapping, and no benchmark or telemetry showing a performance improvement. The verified code does not support claiming that feature is live.
- **Review implication for the next agent:** treat DSH capability import + Open Chat Container resource pinning as its own reviewed scope, separate from the distribution gate. At minimum it needs (a) the DSH capability set to be brought into the AI OS, (b) the Container resource-node model — what is pinned, by what key, how invalidated/cached, what is a reference vs a value — and (c) measured evidence for the claimed performance gain. `OQ-09` remains open and is now central to the stated objective, not a non-blocking side question. The screenshots' connected/off/failed states are current observations, not proof of the proposed pinning or speed benefit.
- **Related capability surfaces the owner named (2026-12-30): Video Reviewer / video playback ("video browser") and autonomous desktop hands.**
  - **Video Reviewer** is the inline built-in app shown in the owner's screenshot (`id: video-reviewer`, `VideoReviewerApp`, chat + content split). It records a desktop or titled window with `ffmpeg`/`gdigrab`, plays the MP4 with byte-range `GET /aios-video-reviewer/media`, generates a contact sheet and frames via `ffprobe`/`ffmpeg`, and saves findings/timings to the Watchdog review ledger (`aios_video_reviews`). The owner and the agent share it: the app/API default reviewer is `owner`; the callable `video_reviewer` tool records `desktop-agent` for `start`, `stop`, `status`, `list`, `review`, `save_review`, `update_review`, `delete_review`, `list_reviews`, `get_review`. See `docs/VIDEO_REVIEWER.md` lines 22–28, 51–57, 84–115 and `docs/DEVELOPER_API.md` line 140. The screenshot shows two recordings, a 30-second video player and the save-findings form in the right pane, with the native chat in the left pane.
  - **Browser capture** is separate and also inline: the Browser app's screenshot button calls `GET /aios-browser/capture` with a marker header; the Host captures the visible browser-pane rectangle and the client attaches it to chat. It does not record or pin a video.
  - **Autonomous desktop hands = the DSH CUA capability.** `cua_run_code` is available in this agent session, and `docs/VIDEO_REVIEWER.md` lines 111–115 explicitly instruct the agent to drive the UI with CUA while `video_reviewer` records, then inspect frames and save findings. No CUA implementation exists in this controlled bundle's `index.js`/`client.js`/`lib/`; the optional `@deepseek-ai/dsh-cua-mcp` bundle is **disabled** in the profile. This is therefore a DSH runtime capability exposed to the agent, not an AI OS bundle feature.
  - **Container relationship today:** none of Video Reviewer, recordings/frames, browser capture, or CUA tools is persisted as a Container resource. Video Reviewer is an inline app with its own tool/ledger; CUA is a session tool; Container only pins `docsRepo`. If these are to be brought into the Container as resources, their pin descriptors and permission boundaries are new design work, not current behavior.
- **Watchdog — the security control plane and agent administration boundary (owner: "an in depth watchdog security agent").** The owner's screenshot shows the Native Watchdog window: a menu-first "What do you want to check?" with Protections, Activity, Identity, Vault, Agents, Connections, Permissions and Reviews; header controls Run checks / Auto-watch; current posture "Checking..." and Auto-watch off.
  - **It is not one program.** [docs/WATCHDOG.md](../../docs/WATCHDOG.md) lines 6–14 separate four surfaces: the Native Watchdog shipped in this bundle; the project-office governance watchdog; the installed `dsh-watchdog-admin` owner-approval/runner/provider boundary; and reference-only shell/harness material.
  - **What Native Watchdog actually covers:** read-only Windows device checks for antivirus, firewall, BitLocker, sign-in lock and Windows updates (Protections); remote-control apps, Defender detections, failed sign-ins, new services, system-named processes and listening ports (Activity); UAC, RDP, Guest, built-in Administrator and local accounts (Identity); owner Vault plus the swept-secret cleanup (Vault); staged MCP connections and providers (Connections); per-agent Host-enforced tool/connection policy (Permissions); owner approvals, live agent roster and project-office governance posture (Agents); and the Video Reviewer ledger (Reviews).
  - **Agent/admin side:** the bundle starts the loopback `watchdog` MCP server (7 tools: admin request create/get/list, activation status, resource copy request/receipt, Cloudflare parity inventory); the installed `dsh-watchdog-admin` plugin supplies the direct owner-approval/credential/admin tools and the Host-owned runner/provider boundary. Agents cannot approve their own privileged requests; the Host binds decisions to request/payload digests. Provider mutation is currently limited on this profile: Runner/Cloudflare are Off and GitHub disabled; the MCP bridge is loopback-only.
  - **Limits that matter to the "security agent" framing:** Native device checks are read-only and on-demand; **Auto-watch only re-fetches every 30 seconds while the window is open**. There is no background device monitoring, automatic remediation, automatic takeover, elevation, process termination or settings change. Per-agent permissions are server-level in the UI (not per MCP tool), keyed by DSH session id; the guard does not hide tools from the model catalog; the Native Agents view does not expose pause/steer yet. The Vault is an owner-entry secret vault, not a consumer password manager.
  - **Container relationship:** Watchdog is a separate inline app and Host service, not a Container-pinned resource. Container reads the connection list and publishing provider/credential state through the Watchdog bridge and links to Watchdog for management; it does not pin Watchdog policies, approvals, credentials or checks. Any future Container resource model that includes Watchdog must keep secret values by reference and preserve the owner-approval boundary.

This addendum does not change the plan or authorize implementation; it records the owner direction and the gap between it and the current plan/code. The original review verdict below stands for the distribution plan as written.

## Verdict

**Not approved as a current-state/owner-accepted record.** The Phase 1 implementation itself is technically green on the repository gates I re-ran, and I found no new code or packaging blocker in the Phase 1 slice. However:

1. **Diagram C is factually wrong about the ledger**: entry 5 is a completed-work **pass**, not owner acceptance. Owner acceptance of T-837 is **not recorded**, and the plan still says `in_review`.
2. **Diagram B describes a FlowGate / seven-gate / Session Container system that is not active** in this installation and is not implemented by this plan. The evidence artifacts exist, but they are separate repository gates and a review gate, not FlowGate stages G0–G6.
3. **The missing inventory is real**: the T-856 draft and the 63-item audit do not contain the controlled-bundle seam map or a base/plugin/example/reference classification of the 63 items. They also cover two different populations (27 installed bundles vs 63 migration-scan records); the controlled bundle is not in the 63.
4. **Board traceability is broken**: both P-22 board readbacks in this session know only T-647/T-648 under G-132; they do not contain T-836/T-837/T-856/T-857/T-858 or G-192, although the repo records cite those IDs.

Until items 1–4 are corrected, the correct status statement is: **Phase 1 code and gates pass; T-837 remains in review; owner acceptance is absent; the diagrams must be labelled draft/target, not as-built.**

## Blocking

### R-1 — Diagram C misstates the append-only ledger and claims owner acceptance that never happened

- **Diagram claim:** `deepseek_mermaid_20261230_ea6c91.mermaid` line 5: `seq 5 — owner accepts T-837 / human:Jason`.
- **Actual ledger:** [.review/review-ledger.jsonl](../../.review/review-ledger.jsonl) lines 1–5 record exactly five events, and all five are `record`/`supersede` review events:
  - seq 1 — `fc945d2`, completed_work **fail**, 13 blockers.
  - seq 2 — `b107584`, **pass**, supersedes seq 1, resolvedBlocking 13.
  - seq 3 — `ed4579b`, **pass** (fresh), supersedes seq 2.
  - seq 4 — `ed4579b`, **pass** (addendum), supersedes seq 3 without rewriting it.
  - seq 5 — `1c47c89fad08d7194bdcee40c0248a4d70e1f069`, **pass** (governance correction), 45 checks = 41 pass + 4 policy, 0 fail; supersedes seq 4.
- **No owner-acceptance event exists** anywhere in the ledger; the ledger schema has only review events.
- **The authority records agree with the ledger, not the diagram:**
  - plan line 3: status `in_review`; line 168: remains `in_review` pending owner acceptance.
  - [docs/updates/2026-12-30-P-22-02.json](../updates/2026-12-30-P-22-02.json) line 175: "T-837 remains in review; only the owner accepts it."
  - [reconciliation audit](aios-plugin-distribution-review-reconciliation-2026-12-30.md) line 162: owner acceptance is a separate owner act; T-837 remains in `review`.
- **Related rule overstatement:** Diagram C says "Review freeze — no edits while a formal review is open (F-REVIEW-FREEZE-001)" is one of the rules that make the chain hold. The reconciliation audit line 215 says code enforcement of the review freeze remains a follow-up and "the freeze is still a recorded rule only in this revision." Append-only and evidence-only extension are enforced by `scripts/review-ledger.mjs`; review freeze is not code-enforced.
- **Required correction:** redraw Diagram C from the five ledger rows above. Show owner acceptance only when an owner act is actually recorded; do not increment the review ledger with an acceptance event. Label review freeze as a recorded rule, not an enforced control.

### R-2 — Diagram B presents FlowGate G0–G6 / Session Container as the active operating chain

- **Diagram claim:** `deepseek_mermaid_20261230_235eb8.mermaid` shows "Gate 0 — Session Container / SessionResourceManifest", a FlowGate S0→S6 sequence with G0→G6, computed artifact checks, `ctx.tools.guard`, project/container watchdogs and a review gate as one active chain. The accompanying text says these are "the 7 gates".
- **What is actually installed/implemented:**
  - FlowGate is **not evidenced as active/loaded**: no `dsh-flowgate` in the profile bundle list, no module resolution, zero `flow_*` calls in the audited session, and its declared host range ends below the running DSH version ([FlowGate session audit](flowgate-session-constraint-audit-2026-12-29.md) lines 10, 36, 42; [repo-rule-guard plan](../../plans/repo-rule-guard.plan.md) line 66).
  - No `SessionResourceManifest`, no "Session Container", and no FlowGate stage chain appears in this repository's plan requirements, `index.js`, `client.js` or `lib/`. The plan's Phase 1 scope is bundle packaging, inventory, registry validation and review controls, not a FlowGate implementation.
  - `ctx.tools.guard` **does** exist in `index.js` (lines 2453–2458), but as the Watchdog per-agent permission guard, not a seven-stage FlowGate. The repository-rule guard is a separate `in_review` plan ([plans/repo-rule-guard.plan.md](../../plans/repo-rule-guard.plan.md)) with no product code claimed.
  - The two loopback MCP servers (`watchdog`, `identity`) and the review gate plugin exist, but they are not a unified policy chain in which all actions pass through G0–G6.
- **What does exist (the artifacts the diagram probably means), mapped to the plan:** see the gate-evidence table below. These are repository scripts/tests/gates and review records, not FlowGate stages. G6 is **not complete** because owner acceptance is absent.
- **Required correction:** either label Diagram B explicitly as a proposed target/design reference (not as-built, not FlowGate-loaded), or replace it with an as-built map of DSH sandbox/approval, Watchdog, review gate, plan gate, bundle gate, inventory/evidence checks and the two loopback MCP servers. Do not attribute current compliance to FlowGate.

### R-3 — The missing inventory is not in T-856 or the 63-item audit; the two populations are different

- **T-856** ([aios-base-plugin-inventory-2026-12-30.md](aios-base-plugin-inventory-2026-12-30.md)) covers 27 enabled bundles, 12 inline apps and the marketplace surfaces. It does not enumerate the packaged contents, does not separate each built-in app from its route/service dependencies, and has no 63-item base/plugin/example/reference classification.
- **The 63-item audit** ([JSON](aios-plugin-inventory-2026-12-29.json) / [MD](aios-plugin-inventory-2026-12-29.md)) records `kind` (bundle/skill/harness), `ownerPlane` and `targetAction`. It has no base/plugin/example/reference field. All 16 reference-only repositories have `itemCount: 0` (`GAP-REFERENCE-PIN-ONLY`, audit MD line 17); all 63 items come from the six primary sources.
- **The controlled bundle is not one of the 63 items.** The current workspace is a local alias of `Glaude-Gode-Harness/ai-os-merge-docs`, not a primary scan root; the scope's six primary sources are other repositories. So the 63-item scan cannot answer "what is in `@local/dsh-aios-desktop-native`" and the 27-bundle list cannot answer "what are the 63 migration records".
- **What I supplied instead:**
  - controlled bundle: identity, 174-file dry-run pack breakdown (407 workspace files), Host routes, two loopback MCP servers, all 12 inline apps with route/service dependencies, the three external example plugins, and the MCP/tool surface;
  - 63-item overlay: **2 base/harness-workspace records, 60 plugin assets (14 bundle packages + 46 skill assets), 1 example/template, 0 reference items**, plus 13 duplicate-name pairs and the 16 reference pins separately.
- **Required correction:** adopt/attach the two companion artifacts as the missing deliverable. In any summary, say "27 enabled bundles" and "63 migration-scan items" as separate counts. Do not describe the 63 as covering the current product or as containing reference-only items.

### R-4 — The board records cited by the documents do not exist on either P-22 board readback

- The repository docs and commits cite **T-836, T-837, T-856, T-857, T-858 and goal G-192**. On 2026-12-30 this session queried both P-22 board surfaces (local `pm_board` / `project_task_list` and the remote `mcp__board__project_task_list`); both returned only **T-647** (review) and **T-648** (in_progress) under **G-132**. `project_task_get` for T-856, T-857 and T-858 returned `task_not_found` on the remote board.
- **Why it matters:** the documents say "board task T-856/T-857/T-858" and report owner acceptance/gates against board IDs; without matching board rows, the work cannot be verified from the board, and the "only the human moves done" rule cannot be checked. The P-22 board may be stale or a different store, but neither readback supports the cited IDs.
- **Required correction:** create or repair the board goal/tasks (or correct every document to the live IDs), link the inventory/review artifacts to them, and record the owner's acceptance on the real T-837 row when the owner chooses. Until then treat the cited IDs as unresolved references, not authority.

## Policy / legal signoff still required

These remain open owner questions in [docs/updates/2026-12-30-P-22-01.json](../updates/2026-12-30-P-22-01.json); the owner deferred all 11 in [P-22-02](../updates/2026-12-30-P-22-02.json). They were not answered by this review:

| Question | Open subject |
|---|---|
| `D-POL-001` | Retention/disposal rule for local Phase 1 evidence (audit JSON/MD, baseline/reference manifests, verification report, optional derived SQLite ledger) |
| `D-POL-002` | Confirmation that Phase 1 evidence processes no personal/regulated data beyond labels, relative paths, hashes, package metadata and digests |
| `D-POL-006` | Confirmation that no outreach-consent obligation applies and no messaging is authorized |
| `D-POL-007` | Confirmation that the root and three example `icon.svg` files are original or licensed for redistribution |

The plan-r5 record carries 8 policy items routed to the owner; the completed-work seq-5 record carries 4; the four above are the live P-22-01 policy questions. **r5 / seq-5 passing is not a pass on these policy items.** Phase 2 questions `D-OQ-01/02/03/06/07/08/09` also remain open and blocking Phase 2, not Phase 1 technical review.

## Advisory

### A-1 — Diagram A layer corrections

`deepseek_mermaid_20261230_23d60e.mermaid` is directionally useful but its Layer 1/Layer 2 wording does not match the code:

- **Layer 1 "kernel · guard · routes · desktop UI · app registry · dock · cordis.patch.yml":** the bundle has the shell UI, Host routes, `aiosDesktopApps` service and root patch. There is no separate "kernel" artifact; the existing `tools.guard` is the Watchdog per-agent permission guard, not a repository/FlowGate guard; `aiosDesktopApps` is a **UI registration** service, not an install catalog/registry.
- **Layer 2 "Base plugins / apps: Open Chat · Browser (OTP) · Canvas · Project Manager · Video Reviewer · Memory · Watchdog · Admin":** Open Chat, Browser, Canvas, Project Manager, Video Reviewer, Profile, Platform Accounts, Memory, Watchdog, API, Design and Deliverables are **12 inline apps in the controlled bundle's `client.js`**, not separate base plugins. Their data dependencies are other plugins (Project Manager → project-office + token-monitor; Memory → project-office; Watchdog → watchdog-admin + project-office; voice TTS → older shell-studio). "Admin" is not one app id. Only **Will Run** is an enabled separate app plugin; Hello and Pulsegrid are separate but not enabled.
- **Layer 3 examples:** correct direction (three examples, with Will Run enabled). The root tarball nevertheless includes all three examples as nested packages because `files` contains `examples`.
- **Layer 4 "16–17 repos":** should be **16 reference-only repositories** at scope v1.3.0; the 17th was collapsed/removed as an alias. 16/16 verified on this review.
- **Layer 5 "6 primary repos · 63 classified items":** correct, but the 63 items are only the six primary sources' migration scan and exclude the current controlled bundle. The reference layer contributes 0 items.
- **Screenshot check:** the user-provided desktop screenshot (six home tiles: Open Chat, Browser, Canvas, Project Manager, Video Reviewer, Will Run; Developer Mode / Player Mode) agrees with the code's six primary tiles and the external Will Run registration.

### A-2 — Root bundle pack contents are broader than the product runtime

`package.json` `files` includes `docs`, `spec` and `examples` (lines 17–25). The computed dry-run pack has 174 files, including:
- all three nested example packages (49 files; three nested `package.json` files), and
- 29 internal audit/decision/update documents under `docs/audits`, `docs/decisions`, `docs/updates`.

The gate passes, and the package is currently `private: true` with warning `BUNDLE-LOCAL-IDENTITY: local/private license identity; local mode only, not publish-ready`. This is not a current Phase 1 failure because nothing is published. Before any publication or owner identity choice, the owner should know the tarball currently carries those examples and internal governance documents; whether that is intended is a separate distribution decision.

### A-3 — Operational notes

- `npm run check` requires `AIOS_REFERENCE_CACHE` (or `--cache-root`). Without it, the composite check fails closed at `reference:verify` with `REFERENCE-CACHE-ROOT-REQUIRED`; with `C:/Apps/ai-os-references`, `reference-cache --check` is 16/16 and the full `npm run check` exits 0. This matches the plan's documented requirement, but a reviewer/agent running `npm run check` without the cache will see a red result that is environmental, not a product regression.
- Node `spawnSync git` is blocked (`EPERM`) under this Windows sandbox. `plan:check`/`review-ledger` initially failed for that reason only; run outside the sandbox they pass. Do not record sandbox `EPERM` as a repository defect.
- The remote DSH Discover index and the missing-tool causes for `mcp__rea__*`, `mcp__supabase__*`, `mcp__stripe__*` were not re-tested. The library ingest remains failed at `entries[107] (dsh-rea): tools may contain at most 100 items`; 670 entries are listed despite the failed batches.

## Gate evidence that does exist

| Diagram B stage / gate | Actual artifact or gate (not FlowGate) | Result on this review |
|---|---|---|
| G0 Scope | `settings/plugin-inventory-scope.json` v1.3.0 owner-approved; audit `COMPLETE` with 4 declared gaps | present; 6 primary + 16 reference; 63 items |
| G1 Research | `research/aios-plugin-distribution/research.md`, provenance, pins; 16 reference pins | 16/16 cache verification pass |
| G2 Schema | plugin-distribution schemas, migration + engine proof; `schemaGate` record | recorded pass (12/12) per owner decision record; not re-run as a schema gate here |
| G3 Plan | `node scripts/plan-gate.mjs`; plan r5 review | **PASS**, 5 plans; aios manifest pass; r5 pass 40/0/8 policy; 7 open questions |
| G4 Build | 55 `fileStructure` entries; 86 changed paths = 55 declared + 31 acknowledged evidence + 0 orphan | review-ledger PASS |
| G5 Verify | bundle gate, inventory check, reference cache, tests, `npm run check` | bundle gate PASS (4 bundles; local-identity warnings); inventory check exit 0; reference 16/16; `npm run check` exit 0 with cache |
| G6 Release | completed-work review seq 5 + owner acceptance | seq 5 **pass** (41/4 policy/0 fail); **owner acceptance absent**; no deployment/publish — **not complete** |

## Verification commands actually run

Run outside the Windows sandbox only because Node's `git` spawn is blocked there; all are read-only:

- `node scripts/plan-gate.mjs` → `PASS: plan manifest gate — 5 plans validated`; the aios manifest reports 55 files in structure, 8 diagrams, 12 verified citations, 7 open questions.
- `node scripts/review-ledger.mjs check` → PASS, 5 ledger entries; completed_work pass at `1c47c89…` applies to candidate HEAD `1e86a6d` via evidence-only diff (14 files); 86 changed paths = 55 declared + 31 acknowledged + 0 orphan; 2 recorded history operations; 0 unrecorded head-moving rewrites.
- `node scripts/bundle-manifest-gate.mjs --all` → PASS for root, will-run, pulsegrid, hello-desktop-app; each emits `BUNDLE-LOCAL-IDENTITY` local/private warning.
- `node scripts/plugin-inventory.mjs --check` → exit 0.
- `node scripts/update-artifact.mjs check` → exit 0.
- `AIOS_REFERENCE_CACHE=C:/Apps/ai-os-references node scripts/reference-cache.mjs --check` → checked 16, verified 16, unverified 0, globalErrors 0.
- `AIOS_REFERENCE_CACHE=C:/Apps/ai-os-references npm run check` → exit 0 (the same command without the cache exits 1 at `reference:verify` with `REFERENCE-CACHE-ROOT-REQUIRED`).
- `plugin_manager list_bundles` → `total: 47`; 27 enabled. `plugin_library status` → 670 entries, last ingest failed. `pm_plugins tags` → 278 total, 252 enabled.
- P-22 board readbacks: local and remote both return only T-647 and T-648 under G-132; no T-856/T-857/T-858 and no G-192.

## What this review does not decide

- It does not approve or reject the Phase 1 plan as an owner; the formal r5 and seq-5 records remain the recorded review outcomes, with the four policy items outstanding.
- It does not answer any P-22-01 question, select a registry/marketplace target, or authorize Phase 2, publication, deployment, install or profile mutation.
- It does not modify code, plan, manifest, profile or board. The two companion inventory files are review artifacts only.

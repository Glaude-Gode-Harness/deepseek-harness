# Research stage — AI OS component claims, DSH match map, component flows, intent-driven shell

**Status:** RESEARCH STAGE output for owner review (**Gate R1**). No implementation, no worker dispatched, no production/spec/fork change. This replaces the prose-led plan (`../plan-open-chat-and-office-suite-ui-2026-12-31.md`, now **on hold**) as the basis for the next plan.
**Date:** 2026-12-31 · **Goal:** G-212 · **Northstar:** G-170 · **Task:** T-898 · **Owner direction:** "Why do we not have a list of claims with each component on our list in my AI OS and map the actual deepseek components or the closest match. This is a plan for failure. You have a bunch of prose written. Looks like we need a research stage before plan." Plus: "Watchdog is not set up properly, thats why you need a structure component flow and intent driven shell, not some adhoc interface like we have now."

## What is in this folder

| File | What it is |
|---|---|
| [`register.json`](register.json) | **Source of truth.** 68 component claims, 19 intents, 6 flows, each with evidence, DSH match, decision, action and an acceptance check. Machine-readable; generated from the data files and validated. |
| [`COMPONENT-REGISTER.md`](COMPONENT-REGISTER.md) | Readable view generated from `register.json`: claim tables by area, owner decisions, structural gaps, intent map, flow steps. |
| [`dsh-component-index.json`](dsh-component-index.json) | Pinned DSH 0.4.0-rc.1 actual component exports per package (43 packages) scraped from the pinned checkout; every DSH component name cited in the register is checked against it. |
| [`data-claims-shell.mjs`](data-claims-shell.mjs), [`data-claims-chat.mjs`](data-claims-chat.mjs), [`data-claims-apps.mjs`](data-claims-apps.mjs), [`data-intents-flows.mjs`](data-intents-flows.mjs) | Authoring inputs; the builder resolves evidence lines and DSH names from them. |
| [`build-dsh-index.mjs`](build-dsh-index.mjs), [`build-register.mjs`](build-register.mjs) | Reproducible generators (read-only against repo/pin; write only this folder). |
| [`verify-register.mjs`](verify-register.mjs) | **Deterministic gate.** `node .../verify-register.mjs` validates the research register; add `--completion` to require every claim and flow verified. |

## The deterministic method

1. **One claim per component, not a paragraph per topic.** Each claim has: a target assertion, the AI OS source line(s), the actual DSH component(s) or closest match, a decision, a concrete action, and an acceptance check (`AC-<claim>`).
2. **Research gate (now):** `verify-register.mjs` exits 0 only if the register is structurally complete and every cited evidence line and DSH package/component/slot is real. It currently **PASSES**: 68 claims; 42/42 top-level AI OS components covered; 43 DSH packages indexed; 163 valid slots; 19 intents; 6 flows.
3. **Plan from claims (next):** each implementation slice lists claim IDs and nothing else; a slice with no claim/check is rejected. Owner approves the register + slice plan at Gate R1/Gate 0.
4. **Implementation:** a claim moves `not_started -> in_progress -> implemented -> verified`. `verified` requires its `AC-<claim>` check to pass and evidence attached (test output, runtime probe, DOM snapshot, token audit, screenshot hash, owner sign-off).
5. **Completion gate:** `verify-register.mjs --completion` exits 0 only when **every** in-scope claim and flow is verified with attached evidence. Right now it exits 1 with **74 unverified items (68 claims + 6 flows)** — the honest state.
6. **Drift rule:** if implementation proves a mapping wrong, update that claim with new evidence and re-review it; no silent return to prose.

Commands:

```
node docs/audits/aios-component-claims-2026-12-31/build-dsh-index.mjs
node docs/audits/aios-component-claims-2026-12-31/build-register.mjs
node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs              # research completeness -> PASS
node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs --completion # not complete yet -> exit 1
```

## Headline findings

**Coverage.** 68 claims: shell/frame 28, Open Chat/chat core 16, app windows 18, Watchdog subviews 6. Every one of the 42 top-level React components in `client.js` is claimed; named shell regions and Watchdog subviews are claimed as well.

| Match | n | What it means |
|---|---|---|
| `exact` | 7 | DSH already owns the same component/behaviour; AI OS duplicate should be retired: `ChatThread`, `ChatComposer`, `FormattedChatText`, `TrajectoryPanel`, plus DSH-target surfaces absent today (session facts panel, deliverables turn-tail) and the explanatory Deliverables app. |
| `already-native` | 4 | Already on native DSH surfaces: desktop shell in `main` + `sidebar.panellist`, sidecar desktop tab, companion tab + title (`ui-sidebar-right`). |
| `closest` | 40 | Nearest real DSH component/slot exists but differs in part (e.g. Open Chat overlay → `ui-conversation` Conversation/view registry; Browser → `ui-sidebar-browser`; Project Manager → `ui-goal`/`ui-plan`/`ui-schedule`; Design → `ui-theme`; approvals → `ui-approval`/`ui-user-questions`). |
| `none` | 17 | No DSH equivalent in pinned packages; AI OS extension stays: orb/home, virtual desktops, window manager, Player Mode, voice layer, Video Reviewer, Memory, board docs tabs, brand icons, device-security probe, review-artifact ledger. |

**Decisions:** `retire-aios-duplicate` 9 (custom chat surface/thread/composer/markdown, Trajectory/Statistics/Reasoning panels, Deliverables info app, orphan NativeActionsApp); `reuse-dsh` 6 (DSH-target components to wire/replace directly); `adapt-via-slot` 15 (keep AI OS surface, wire DSH inside: Open Chat overlay, app-window chat, Browser, Canvas, Design bridge, Watchdog approvals/vault/connections, chat node/capture); `keep-aios-extension` 33; `owner-decision` 5.

**Structural gaps flagged: 19** — the "ad hoc interface" the owner called out:
- **Watchdog/approvals.** No single approvals inbox. An owner decision card appears in Watchdog → Reviews **only** when a review artifact cites a blocker + source and proposes options; a plan or request alone creates no item (this session's Gate 0 items were invisible until hand-recorded as review artifacts). DSH pending approvals appear only as a composer takeover in native DSH; AIOS chat mounts no DSH approval/question overlay; credential requests use custom Watchdog forms rather than the DSH secret prompt; connection authorizations are separate from DSH Connectors; no shared item schema, state propagation or single audit record. See **FLOW-03 / INT-11** and `AC-FLOW-03`.
- **Intent-driven shell (FLOW-05).** The Menu is a right drawer listing profile/app shortcuts/controls, not an intent-first screen; there is no focused Chat options or App settings screen; admin/developer tools live in app chrome (left drawer); footer is Chat·Light·Menu·User while the contract says Chat·PTT·Menu·User.
- **Open Chat.** Custom `ChatSurface`/`ChatThread`/`ChatComposer`/markdown render over DSH session services and mount no DSH slots, so `ui-attachment`, `ui-reference`, `ui-deliverables`, `ui-session-panel`, `ui-approval`, `ui-user-questions` never appear inside it; the five pills are a second view-tab system.
- **Theme.** AI OS tokens never reach `--dsw-*`, so DSH components mounted inside AI OS surfaces would render DSH default; footer Light toggles AI OS only; two appearance controls.
- **Super containers.** Desktop cards do not expose container identity/artifact/revision; app launches are not bound to child containers; outputs/sources/workers are not derived from DSH session data because no DSH slots are mounted.

## Watchdog — what "not set up properly" means and the structured fix

Recorded as **FLOW-03** and **INT-11** (current status `gap`):
- **Raise.** Agent approvals/questions (`ui-approval`, `ui-user-questions`), plan/gate/owner decisions (review artifact with blocker + options), credential requests, connection authorizations → one shared **structured approval item** (source, subject, summary, evidence refs, options with one recommended, risk, expiry, decision route).
- **Aggregate.** One intent **Review approvals** → Watchdog → **Approvals** inbox showing every pending item regardless of source.
- **Decide.** DSH approval overlay family styled with AI OS tokens; owner accepts/declines/defers/comments; recorded by the owner route, never by an agent.
- **Propagate.** Decision updates the source (composer resumes, credentialRef ready, connection enabled, artifact decision recorded, gate passes) and writes one audit event with **no secret values**. A plain record without options is never shown as an approval.
- **Acceptance:** `AC-FLOW-03` — create one item from each source class; each appears under Watchdog → Approvals with the same fields; deciding from there updates the requesting component and writes one audit record; no hand-recorded artifact needed; no secret value in session history.

## Owner decisions flagged (8)

- **SH-09 Footer** — keep Light in the footer (current) or conform to Chat·PTT·Menu·User from the contract?
- **SH-11 Admin/Options drawer** — which admin/dev entries stay in the AI OS builder entry vs move to DSH Settings/Plugin Manager?
- **OC-02 Open Chat five pills** — preserve the five visible pills mapped to DSH targets (`Chat`, `Trajectory`, DSH-native Statistics/Reasoning, AIOS Container) vs rely on DSH view tabs?
- **OC-09 Statistics panel** — retire the duplicate and place per-session usage in the DSH dock/Inspector, keeping only the AIOS cross-session rollup?
- **OC-10 Reasoning panel** — retire the duplicate reasoning reader and use DSH reasoning/work-details, keeping only live Pause/Steer?
- **AP-04 Project Manager** — absorb Projects/Goals into DSH `ui-goal`/`ui-plan`/`ui-schedule` and keep only the AIOS overview/telemetry rollup, or keep Project Manager and link to DSH goals?
- **AP-15 Design Settings** — keep AI OS presets/ergonomics as the theme layer and bridge `--dsw-*` from `--aios-*`, or delegate appearance to DSH `ui-theme`?
- **WD-05 Permissions** — keep the AIOS per-agent tool/MCP policy editor or align with DSH permission presets (do not run two conflicting models)?

Related structural decisions for the owner: whether Watchdog gets a unified **Approvals** surface (recommended; FLOW-03), whether the Menu becomes intent-first (FLOW-05; contract-aligned), and confirmation of the advertised page/surface list for the office suite (unchanged from the held plan's Q2–Q4; not part of this research).

## Honest limits

- Static source + pinned inventory analysis only. **No runtime mount, DOM probe, screenshot, browser play or technical spike was run** for these claims. Match classes are lead analysis against pinned source; the actual mount path (embedded Chat View vs a small fork-only shell change) is still a technical spike and the first implementation slice.
- `dsh-component-index.json` lists source-level uppercase exports per package, not runtime visibility; slot names come from the pinned slot catalog in `dsh-ui-inventory.json`.
- Owner decisions are proposals, not approvals. No claim is implemented (`implementation_status: not_started`); `--completion` fails by design.
- The old plan and the three pending Gate 0 approval items are **on hold**; see the board update (T-898/T-895/T-896). The new plan will be generated from this register after Gate R1.

## What happens next (after owner review)

1. Owner reviews the register + flows + intent map (Gate R1): accept as the basis for the plan, or return specific claims/decisions for correction.
2. Answer the 8 flagged decisions (or accept the recommended action for each); approve the structured Watchdog approvals flow and intent-first Menu direction.
3. Lead regenerates the plan as claim-ID slices (no prose-only work), with the technical spike (supported DSH mount preserving the Open Chat frame + AI OS tokens) as slice 0 and the office-suite UI (Lumina template) as a parallel claim set once the owner guide arrives.
4. No worker, no code, no fork change until that revised plan is approved.

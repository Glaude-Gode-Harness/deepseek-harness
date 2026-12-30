# Decision record — Open Chat Reasoning tab: supervision view plus per-step detail (both, kept separate)

**Decision ID:** DEC-2026-12-29-01
**Recorded:** 2026-12-29 (America/Los_Angeles; 2026-12-30 UTC)
**Authority:** owner direction, 2026-12-29 17:17 PT and design correction same session ("Keep the Reasoning tab a supervision surface … Add per-step expansion … offer Summary/Preview/Raw on each step's reasoning block — not replace one surface with the other.")
**Related work:** P-27 / G-174 / T-848; `docs/updates/2026-12-29-P-27-03.json` U-13 / `GATE-OPENCHAT-POLISH`.
**Kind:** display-settings decision (which surface the tab presents), **not** a data decision — both surfaces read data that already exists.

## Decision

The Open Chat **Reasoning** tab is **both** surfaces, kept visually and functionally separate inside the tab:

1. **Supervision (primary, stays at the top).** Session-level state for the watchdog / owner controlling a live agent: session title, live status, role, activity, last tool, goal/started time from the project-office live-agent snapshot, the live "current thinking" text, and **Pause** / **Steer** through the project-office control route. This is the surface the container watchdog steers from.
2. **Thinking steps (secondary, expandable).** A per-step reader over the selected session's own reasoning from the native DSH `trajectory` target: assistant `eventNodes` reasoning blocks (`kind: 'reasoning'`) in order, plus the in-flight `snapshot.partial` reasoning as the live last step. One step is shown at a time with **Back** / **Forward** buttons and a compact `N / M` counter/progress (the human reviewing a step navigates; the list is not a long scroll). The reader opens on the latest step and follows live thinking while the viewer stays on the latest step.
3. **Summary / Preview / Raw are per-block rendering modes on that step's reasoning text**, not a separate view of the model's thinking:
   - **Summary** — a deterministic compact summary of the step's thinking (first meaningful line/paragraph, markdown markers stripped, clamped). It is not a model-generated summary and invents no facts.
   - **Preview** — the full step reasoning rendered as comfortable markdown in a centered reading column.
   - **Raw** — the original reasoning text in a monospace block, whitespace preserved (with the native `<signature>…</signature>` prefix stripped if present, as native `reasoningText` does).

## Why (the two consumers)

- The **container watchdog / live supervisor** steers from the session-level view (role / activity / last tool / running) and needs Pause/Steer plus the current thinking text.
- The **human reviewing a step** wants per-step detail: what the model was thinking at that step, with the verbosity they choose (Summary, Preview or Raw).
- They are different consumers of the same `trajectory` data. Replacing the supervision header with a Turn/Step reader would strip the steering surface; turning the tab into only a transcript would duplicate the native Trajectory view and leave the supervision controls without a home. Therefore: **keep the supervision view, add the step list from the trajectory target as expandable detail, and offer Summary/Preview/Raw on each step's reasoning block.**

## Native shell facts confirmed before deciding

- **Screenshot 1 (owner's reference, "ASSISTANT Turn 123 · Step 15" with Summary / Preview / Raw and "Thinking") is the native DSH Trajectory view**, not the native chat reasoning row: `@deepseek-ai/dsh-client-ui-trajectory` `src/client/locales.ts` has `kind.assistant: 'ASSISTANT'`, `tab.summary: 'Summary'`, `tab.preview: 'Preview'`, `tab.raw: 'Raw'`, `record.thinking: 'Thinking'`, `turn.label: 'Turn {turn}'`, `group.step: 'Step {step}'`; `layout.ts` builds an assistant record with `previewMarkdown` (answer text or thinking text), `thinkingDetail` (joined reasoning text) and `sourceBlocks` (raw blocks). These facts were read from the extracted DSH 0.4.0-rc.1 package sources on the host; per REP-016 the host path is resolved at run time and is not recorded here — the package names above identify the source.
- **The native chat reasoning display** is `dsh-client-ui-chat/src/client/chat/ReasoningRow.tsx`: a collapsed "Think" row whose preview is the first line (or latest completed paragraph first line while streaming), expanding to the markdown body (`ReasoningContent.tsx`).
- **Before this change the Reasoning tab did not read `bound.target('trajectory')`.** Only the Trajectory and Statistics panels did. The Reasoning panel polled `/project-office/agents` and `/project-office/state` and rendered project-office supervision data (role / last tool / activity / goal / Pause / Steer) plus stored session summaries and historian "Summarize/Analyze in chat" actions.
- **Native user-facing display setting:** Chat "work details" preference in Host user settings namespace `ui-chat`, field `transcriptView` ∈ `compact | standard | detailed | verbose` (default on Desktop `standard`), plus `collapseTiming` and `foldedReplies`; configured in DSH Settings via `dsh-client-ui-chat/src/client/settings/TranscriptViewRow.tsx`; policy in `presentation-policy.ts` (`compact`: no settled reasoning preview / no live process detail; `standard`: settled preview on, grouping collapsed; `detailed`: grouping history, preview on; `verbose`: turns not folded, grouping none).
- **CoT translation** (`@deepseek-ai/dsh-experimental-client-ui-cot-translation`) is an optional experimental plugin that machine-translates expanded reasoning while preserving original Session text. It is not a default desktop display setting; this decision adds no translation.

## How the Reasoning tab respects the native setting

- The plugin attaches `configForms` optionally and reads the same `ui-chat` config form (`transcriptView`) instead of inventing a new persisted verbosity setting.
- Mapping used for the step detail: `compact` / `standard` → step detail collapsed by default, default rendering mode **Summary** (matching the native "first-line preview" behaviour); `detailed` / `verbose` → step detail expanded by default, default rendering mode **Preview** (matching native detailed/verbose showing more work detail).
- The user can still switch **Summary / Preview / Raw** on each step's reasoning block regardless of the setting.
- If `configForms` / `ui-chat` is unreachable from the AI OS client at runtime, the fallback is collapsed detail + Summary default; that is recorded as a limitation rather than replaced by an invented preference.

## Changes to what the tab showed (clutter removed)

- Removed the long explanatory intro note and the repeated "Reasoning" headings/labels; the word appears as the tab label. The supervision card is headed "Supervision" (with "Current thinking" for the live text) and the detail panel "Thinking steps".
- Removed the **Stored reasoning summaries** card (`/project-office/state`, `watchdog.sessionSummaries`, Show all sessions) and the **Analyze reasoning** card (`Summarize in chat` / `Analyze in chat` prompts that asked the session to use `pm_session_historian`). They are historian tooling, neither supervision nor the thinking view, and were the extra content taking attention away from the agent's thinking.
- Supervision data (`/project-office/agents`) and controls (`/project-office/control`, Pause / Steer) remain; the live-agents list fallback remains when the selected session is not a live agent.

## Styling principle for the surfaces (owner, 2026-12-29 17:30 PT)

> "modern chat screens do not have all of the bounding boxes … look at the styling Deepseek used for spacing and borders and thats what modern looks like."

- **Flat and text-first.** The Reasoning tab is two flat sections separated by space and a hairline, not nested cards: no bordered/backgrounded supervision card, no nested "Current thinking" box, no bordered step card, no bordered segmented control, no bordered arrow buttons or raw-code box. Session metadata is one muted inline line (no chip boxes). Back/Forward are ghost icon buttons with a plain `N / M` counter and a thin progress line.
- **Summary / Preview / Raw are plain text tabs** on the step row (active accent/primary + underline or weight), mirroring the native Trajectory view's plain tabs — not a bordered segmented box.
- **Reference primitives in the native shell:** `dsh-client-ui-chat/src/client/chat/ReasoningRow.module.css` (no borders; 2px dot separator; 13px secondary summary; indented plain markdown body), `MessageItem.module.css` (`border: none; background: none; border-radius: var(--dsw-radius-sm)` on rows; spacing by padding/gap), and the trajectory view's `border-bottom: 0.5px solid var(--dsw-alias-border-l2)` hairlines.
- **Open Chat header + options:** the Open Chat window gets a modern brand header bar matched to the OpenChatIcon (accent-tinted gradient/glass, icon badge, display-font title, ghost window controls). The five views (Chat / Trajectory / Statistics / Reasoning / Container) are a **pill-style options menu** — one quiet pill container with the active pill filled by the brand treatment, trajectory counts as plain muted text — and the tab row is the quiet continuation of the header, not another banded box. Other apps keep the generic window head and tab styling.

## Consequences and limits

- The tab now makes live supervision requests (unchanged) and reads the session's `trajectory` target (no new route, no new store, no new backend data).
- Both surfaces read existing data; no data model, route, project-office payload or session record changes.
- The native Trajectory tab and the Reasoning tab's step detail show overlapping information by design: Trajectory is the full event ledger; the Reasoning step detail is a focused reader for thinking text only, with the supervision surface above it.
- This decision covers the Reasoning tab and the Open Chat icon only; it makes no claim about other tabs or features.

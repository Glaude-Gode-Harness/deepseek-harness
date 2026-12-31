# 05 — The super-container manager already exists in the UI (Virtual desktops)

**Audit:** `aios-dsh-ui-fork-merge-2026-12-31` · **Task:** T-887 (`G-210`) · **Date:** 2026-12-31
**Owner observation (screenshot + message):** "technically your super container manager is already built into the UI." The screenshot shows AI OS Desktop (Native) on the **Virtual desktops** view: heading "Virtual desktops", note "You have one desktop, User 1. Paid accounts can set up multiple users with up to 4 desktops.", `+ Add desktop`, a `User 1` card marked Active with "0 open window(s)" / "No open windows on this desktop." and `Open User 1`, the top bar with `Expand`, `Developer Mode`, `Player Mode` and two icon buttons, and the footer with Chat, Light, Menu and the user chip.
**Status:** VERIFIED in `<workspace>` source/spec. This is a clarification of structure, not new code. It means T-885/T-889 must **extend the existing Virtual desktops + window manager as the super-container manager**, not build a new manager screen.

## 1. What is already built

| Super-container concept | Existing UI / code | Evidence |
|---|---|---|
| Super container instance | A virtual desktop: `desktops` state starts as `['desktop-1']` with `activeDesktopId`; each desktop keeps its own open windows and app instances | `client.js:12966-12967` (`const [desktops, setDesktops] = useState(['desktop-1'])`); `client.js:1855` (`desktops.note`: "Each desktop keeps its own open windows. Switch between them or add another desktop, up to four.") |
| Super-container manager | The **Virtual desktops** view (`displayModes` includes `desktop`, `desktops`, `agents`): cards per desktop with Active state, open-window count, Open button, Add desktop, Remove | `client.js:1850-1863` (strings `vdesk.aria`, `desktops.heading`, `desktops.note`, `desktops.windowCount`, `desktops.empty`, `desktops.active`, `desktops.open`, `desktops.add`, `desktops.max`, `desktops.remove`, `desktops.removeHint`); `spec.shellExperience.displayModes`; screenshot |
| Ownership / entitlement | Each desktop belongs to a user; label comes from `account.desktops[i].name` ("User 1" on Free); plan sets `maxDesktops` (Free 1, Paid 4); the add-desktop control is disabled on Free with the paid hint | `spec.shellExperience.virtualDesktops` (`initialCount: 1`, `maximum: 4`, "The account plan sets maxDesktops (Free 1, Paid 4); the desktop labels come from account.desktops"); `client.js:694,742,852-853,9311-9314`; `client.js:13715-13716` |
| Create / enter / remove super container | `addDesktop`, `removeDesktop` (removal refused while any window has that `desktopId`), `Open {name}` sets the active desktop; Player Mode's user menu switches desktop/user (`aios-player-user-<desktopId>`) | `client.js:13978-13995`; `client.js:14217-14227`; `client.js:13370-13385` |
| Child containers | Windows/apps carry a `desktopId`; open window count is per active desktop; the active window is looked up per desktop; registered apps come from the built-in `APPS` list and the public `aiosDesktopApps` registry | `client.js:13378-13383` (`desktopId: activeDesktopId`, count filter), `client.js:14152` (`(win.desktopId || desktops[0]) === activeDesktopId`), `client.js:2182-2196` (built-in apps), `client.js:2223-2356` (registry) |
| Scaffold / building blocks | Desktop shell/home/stage/topbar/dock/orb/overviews, window manager, footer Chat launcher, User menu, Admin drawer, theme tokens/presets, Open Chat overlay, Player Mode (Play/Learn/Build) | `02-aios-current-ui.md` §2-§3; `client.js:12922-14908` |
| Work modes | `Developer Mode` (full desktop with tools/apps) and `Player Mode` (game-first view with Play/Learn/Build, users, sharing); persisted in `aios.workmode.v1` | `client.js:55-71`, `client.js:1099-1115`; `spec.shellExperience.virtualDesktops` context; screenshot |
| Full-canvas behaviour | Apps render full-canvas above the persistent footer; while an app is visible the desktop topbar/virtual-desktop strip hide and the app title bar supplies minimize/close; the root carries `data-aiosn-app` | `spec.shellExperience.fullCanvasLayout`; `spec.shellExperience.canvasMode` |
| Commands | Desktop next/previous commands wrap across `current.desktops` | `client.js:13721-13725` |
| Web-profile filter | Web profile hides `chat-browser`, `video-reviewer`, `deliverables`, `watchdog` | `client.js:2201-2202` |

So the manager layer is present: **desktop = super container, open windows/apps = its child containers, the Virtual desktops view = the manager, Developer/Player mode = the shell, app registry = the catalog.** "Create a container" should not be a new blank form or a second manager screen.

## 2. What is missing (to extend, not rebuild)

1. **The desktop is UI state, not yet an artifact.** `desktops` is React state (`useState(['desktop-1'])`); the spec itself says "Switching or adding desktops in the UI is not persisted beyond the account default list in this slice." There is no super-container record (id, owner, plan, base/scaffold version + digest, child containers, pipeline stage, revisions) and no digest chain.
2. **Child containers are untyped.** Windows carry only `desktopId`/size/z-order; apps are `APPS`/`aiosDesktopApps` entries with launch kinds. They lack container artifact fields: type/domain, parent super container, template provenance, base/scaffold, required capabilities/connections, gates, publish state, lessons.
3. **No template-first app creation.** Apps are opened from the dock/menu/registry, not instantiated from a template (Will Run, Just Kidding, spreadsheets, documents, calendars, email) with a preview of base + scaffold + capabilities + gates.
4. **No pipeline state on the manager or the child container.** Virtual desktops cards show open-window count only; the concept → plan → container/app → build → review → publish stages/gates/evidence are not projected on the desktop card, window, or app canvas (G-211/T-890).
5. **The app registry is not typed as templates.** `aiosDesktopApps` has launch kinds (`panel`, `window`, `companion`, `action`), `player` and `chat` metadata; it has no template id/version, capabilities/connections, or gate requirements.
6. **The super-container artifact is not linked to the scaffold/building blocks.** The base + scaffold (extracted DSH shell/UI library + AI OS ui-kit + template package) is not recorded on the desktop.
7. **Spec/code drift to fix in the port:** `builtInWindows`/`builtInIdsReserved` omit `platform-accounts` (12 vs 13 built-ins); orphan `NativeActionsApp`; duplicate `--aios-*` theme stack; second shell `aios-shell-studio` also registers a `main` panel; `DEVELOPER_API.md`/`ai-os-desktop-ui-flow.md` cite removed components; ZH 26/1,426.

## 3. How the super-container manager maps to the target model

| Target element | Existing UI / code | Extension required |
|---|---|---|
| Super-container manager | Virtual desktops view (`displayModes: 'desktops'`) + top bar + window manager | **Extend** the cards: super-container artifact summary (id, owner/plan, base + scaffold version, template-derived child containers, pipeline stage/gate, evidence, revision/digest); `Add desktop` = provision a super container from the base + scaffold (plan-capped); `Open` = enter; remove = close child containers first (already enforced) |
| Super container | One virtual desktop (`desktop-1`…), owned by user | Persist and record as `containerType: "super"`; link to account/plan/desktops; revision/digest |
| Child container | A window/app on a desktop (`win.desktopId`), app from `APPS`/`aiosDesktopApps` | Record as `containerType: "child"` with parent desktop id, domain, template (Will Run / Just Kidding / …), base/scaffold, capabilities/connections, gates, tests, lessons, publish state |
| Create app / create container | Currently open app from dock/menu/registry | **"Add child container"** = choose project/app or template (games, spreadsheets, documents, calendars, email) → preview base + scaffold + required capabilities/connections + gates → instantiate under the active desktop; `aiosDesktopApps.register` remains the plugin API |
| Base + scaffold | Desktop shell + ui-kit + theme + chat/Open Chat + Player Mode + app registry | Package as `packages/aios/scaffold` + `ui-kit`; expose component/capability catalogue and registration recipes to agents |
| Plugins = templates | `examples/will-run`, `examples/hello-desktop-app`, `examples/pulsegrid`; DSH bundles/presets; `<ai-os-bundle>/repos/workers-sdk` | Template catalogue: DSH plugin game pattern (`will-run`), static game bundle (`just-kidding`), then other domains; template metadata + version + provenance |
| Pipeline parity | None on the manager; review artifacts live in Watchdog → Reviews; container artifact ledger exists in Host | Project stage/gate/evidence on the desktop card and child-container canvas; chat as structured intake; publish receipt (T-890) |

**Consequence for the plan:** Phase 5 of `03-diff-and-merge-plan.md` is not "build a container manager". It is "turn the existing Virtual desktops/window manager into the super-container manager and the existing windows/apps into typed child containers, by adding the structured artifact/state/projection, template selection, and pipeline links". The `Create a container` blank form concern (owner 2026-12-30) is resolved by making `+ Add desktop` / template picker the two creation paths: a desktop is a super container; an app is a child container from a template/project. No parallel manager UI.

## 4. Sources

- `<workspace>/client.js`: `55-71` (work mode storage), `694,742,852-853` (desktop plan copy), `1099-1115` (Developer/Player mode labels), `1850-1863` (Virtual desktops strings), `2182-2196` (APPS), `2201-2202` (web profile filter), `2223-2356` (`aiosDesktopApps`), `9311-9314` (`desktopLabelFor`), `12966-12967` (desktops state), `13370-13385` (window desktopId/count), `13715-13725` (maxDesktops / desktop-next/previous), `13978-13995` (add/remove desktop), `14152` (active window per desktop), `14217-14227` (Player Mode user/desktop switch).
- `<workspace>/spec/desktop-shell-api.json`: `shellExperience.virtualDesktops`, `displayModes`, `canvasMode`, `fullCanvasLayout`, `appMenuDocking`, `homeShell`, `builtInWindows`, `homeApps`.
- `02-aios-current-ui.md` §2-§3; `aios-current-ui-capabilities.json` (appList/surfaces/subsystems).
- Owner screenshot (Virtual desktops view, 564×991 preview) and message 2026-12-31: "technically your super container manager is already built into the UI."

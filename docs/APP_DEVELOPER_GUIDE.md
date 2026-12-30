# Turn a DSH plugin into an AI OS desktop app

The AI OS Desktop is a tile host. It does not require developers to edit the shell, build an iframe, or run a second server.

A DSH **Client plugin** registers a compact descriptor through the shared `aiosDesktopApps` service. The desktop subscribes to that registry, draws the tile, launches it, and removes it when the registration is disposed.

The complete copyable plugin is in [`examples/hello-desktop-app/`](../examples/hello-desktop-app/).

## 1. Inject the registry

In the Client module factory:

```js
return {
  inject: ['slots', 'aiosDesktopApps'],
  apply(ctx) {
    // register a panel, action, or window app
  },
}
```

`aiosDesktopApps` is provided by `@local/dsh-aios-desktop-native` on the same DSH Web Client. If the desktop bundle is disabled, a plugin that declares it as a hard dependency waits until the service exists.

## 2. Register a tile

```js
const dispose = ctx.aiosDesktopApps.register({
  id: 'my-report-app',
  title: 'My report app',
  description: 'Launch my plugin panel from the desktop',
  tone: 'success',
  glyph: 'files',
  launch: { kind: 'panel', panelId: 'my-plugin-panel' },
})
```

Wrap the call in `ctx.effect` so the tile disappears when your plugin unloads:

```js
ctx.effect(
  () => ctx.aiosDesktopApps.register({ /* descriptor */ }),
  'my-report-app.tile',
)
```

## 3. Pick a launch kind

**`window` is the in-desktop launch kind.** The desktop's own Open Chat, Browser, Canvas, Project Manager, Memory, Watchdog, API Specs, Design Settings, and Deliverables apps all use it. The `companion`, `panel`, and `action` kinds intentionally open native DSH surfaces outside the desktop, so use them only when leaving the desktop is the desired behavior.

### Companion launch — native right-Sidebar tab

The app screen is native DSH chat plus your component in a companion tab in the right Sidebar:

```js
launch: {
  kind: 'companion',
  title: 'My canvas', // optional tab title
  render: ({ app, t, design, close, openApp, openPanel }) => (
    <MyCanvasCompanion />
  ),
}
```

Selecting the tile calls `ctx.layout.selectPanel('conversation')` and opens an `aios-companion` tab in the right Sidebar. The main column remains the native DSH Conversation; the right tab renders your view. `close()` closes the companion tab. `openApp(id)` returns to the desktop panel and opens another app by id.

The official `@deepseek-ai/dsh-client-ui-sidechat` bundle adds `/side`, the **Side conversation** Start card, and `Ctrl+Alt+S` for side conversations in this native surface. Side conversations require a started turn in an existing conversation.

The bundled **Starter app** uses a window launch, so it stays inside the desktop. The companion launch is still supported for plugins that want a right-Sidebar tab.

### Panel launch

Best for a plugin that already has a native DSH main panel:

```js
launch: { kind: 'panel', panelId: 'my-plugin-panel' }
```

Selecting the tile calls `ctx.layout.selectPanel('my-plugin-panel')`. DSH owns the panel and its lifecycle. Your plugin must register that key in the native `main` slot, as shown in the example.

### Action launch

Best for a command, picker, or navigation already owned by your plugin:

```js
launch: {
  kind: 'action',
  run: async ({ app }) => {
    // call your plugin's own service/command here
  },
}
```

The callback runs when the tile is selected. A returned Promise's rejection is logged by the desktop.

### Window launch

Best for a React surface that should live inside the AI OS desktop as a full-canvas app, including a full Chat + companion split view:

```js
launch: {
  kind: 'window',
  defaultSize: { w: 560, h: 420 },
  render: ({ app, t, design, close, openApp, openPanel }) => (
    <MyPluginView />
  ),
}
```

The `render` prop receives:

| Prop | Meaning |
| --- | --- |
| `app` | `{ id, title, description, tone, glyph }` for this tile |
| `t` | AI OS desktop translator. Custom app strings may use your own plugin locale instead. |
| `design` | Live normalized AI OS design state: mode, preset, accent, glass, radius, font, style sheet, verbosity, spacing. |
| `close` | Closes this app window. |
| `openApp` | Opens another desktop app by id, for example `openApp('api')`. |
| `openPanel` | Calls `ctx.layout.selectPanel(panelId)` for a native DSH panel. |
| `fill` | `true` when the desktop is showing the app in **Player Mode**: fill the available pane (Will Run uses this to run its game at full height and drop the windowed chrome). |

Your view is rendered inside `.aiosn-window-body`, so it inherits the scoped AI OS custom properties such as `--aios-surface-elevated`, `--aios-text-primary`, `--aios-accent`, and `--aios-border-subtle`. It may also use your own styles. It is not sandboxed; you own your component's behavior and cleanup.

## 4. Optional icon, tone and Player Mode metadata

```js
icon: MyIconComponent, // receives { size }; fills the 54px dock tile with no outer frame, 24px in a window title
tone: 'brand',         // brand | info | success | warn | neutral
glyph: 'code',         // used when icon is absent
player: true,          // opt in to Player Mode (only player apps are listed there)
chat: {                // pin the DSH conversation that belongs to this app
  sessionId: 'session-…',        // the conversation to open; ignored when absent
  label: 'My Game — game chat',  // label shown in the chat pane instead of the raw title
},
```

Built-in glyphs are `chat`, `browser`, `canvas`, `code`, `files`, `grid`, `sliders`, `terminal`, `lab`, `shield`, and `app`. Every tile is shown in the labelled app menu with its title; `title` is the visible name, not `glyph`.

**Icon rule.** System apps use the framed 54 px tile with their line glyph at 26 px. A plugin that supplies `icon` owns the whole 54 px tile: the desktop drops the outer tile frame (background, border and inset) and renders the icon at 54 px edge-to-edge, so the app's own icon is the tile rather than a picture inside a frame. Design the icon as a full-bleed rounded square (the Will Run SVG is 36×36 with a rounded clip and no transparent margin) and let it read at 24 px in the window title.

**Work modes.** The top bar switches between **Developer Mode** and **Player Mode**; the choice is remembered in `localStorage` under `aios.workmode.v1` and defaults to Developer Mode. Developer Mode is the full desktop (apps dock, virtual desktops, footer tools, windows). Player Mode is **surface-first**: the player app fills the whole stage as the base. **Play** opens game-first with the game chat closed; the **Chat** control in the top bar opens it as an opaque card overlaid on the right of the stage (`aiosn-player-chat`: right 12px, top/bottom 12px, width `min(400px, 42%)`; `#0c141f`, light mode `#eef2f7`; the composer card inside is `#121d2c` / `#ffffff` with no backdrop blur) with a **×** hide control (`data-testid="aios-player-chat-hide"`). **Learn** and **Build** are a learning session: switching to them opens the right-side chat automatically (`playerChatOpenForView(view)`; Play closes it again) and the course makes room for it — `.aiosn-player-surface.is-learning.is-chat-open .aiosn-player-game` reserves `calc(min(360px, 44%) + 24px)` while the chat takes `min(360px, 44%)`, so the lesson's bullets and primary Next button are never covered. The × hides the chat and the lesson returns to full width; the Chat control reopens it. On phones (`@media (max-width: 700px)`) and narrow sidecar containers (`@container (max-width: 700px)`) the learning chat becomes a full overlay instead of squeezing the lesson; for Play it fills the surface at `max-width: 820px` and in narrow sidecars. The top bar keeps the brand, game name, Close, Expand (sidecar) and mode switch; the old active-app rule that hid the top bar now applies only to the full-canvas Developer Mode desktop. A game plugin opts in with `player: true`. **Full screen stays in-app:** a plugin's Full screen control (or a game's Play button) must not call the browser Fullscreen API. The shell listens for `aios-player-mode-request` (`{ appId, view }`) and switches to Player Mode in that view, so the game fills the AI OS canvas while the AI OS top bar and footer remain; the desktop shell itself contains no `requestFullscreen` call. The Will Run game iframe is not granted `fullscreen`.

**Voice input in desktop chat.** `DesktopChatPane` accepts a `speech` prop (the desktop passes `getSpeech`); when present, the composer shows a **mic** button (`data-testid="aios-chat-mic"`). It records with the shared `VoiceRecorder` (16 kHz mono WAV) in the click gesture, reads `speech.catalog()`, transcribes through `speech.transcribe` — the same DSH speech Remote the native composer uses — and inserts the transcript into the draft for review before sending. While active it shows "Starting microphone…", "Listening… tap the mic to stop" and "Transcribing…" states; errors use `speechFailureText`. No transcript is sent automatically and no audio is stored.

**Developer chat vs player chat.** In Developer Mode, a plugin that declares `chat.sessionId` gets that conversation pinned beside its window: the chat pane's scope contains only that session and it is labelled with `chat.label`, so opening the game cannot land on an unrelated session. If the pinned session is not in the live session list (for example on another machine), the pane falls back to the normal scoped default. **Player Mode never shows that developer conversation.** On first entry the desktop creates a clean game conversation in the active host workspace through `startProfileSession` (`native.connectWorkspace`), remembers its id per app under `localStorage` key `aios.playerchat.v1.<appId>`, scopes the left chat to only that session, and labels it with `chat.label`. If creation fails, the pane shows the error with a **Try again** button. The raw DSH session title is overridden by `chat.label` in the pane. `Will Run` is the reference: `player: true`, a pinned developer/game-build chat, a clean player chat, and `fill` so the game fills the Player Mode pane. Player Mode has its own window control: a **Close** button beside the game name in the top bar closes the player app and any matching desktop window and returns to Developer Mode; `data-testid="aios-player-close"`. The desktop remains the primary surface; Player Mode is not a separate app or login.

**Where AI OS Desktop opens.** The left-sidebar entry **AI OS Desktop (Native)** selects the full-canvas desktop in the main panel. The right-Sidebar Start card of the same name opens the desktop in a sidecar tab beside the current conversation (`DesktopPane`, `data-aiosn-sidecar="desktop"`), and the plugin's startup check prefers that sidecar when `ctx.sidebarRight.isExpanded()` is true; a closed sidecar falls back to selecting the main panel. The sidecar desktop shows an **Expand** control in its top bar (`data-testid="aios-sidecar-expand"`) that closes the tab and selects the main panel. Both surfaces render the same `Desktop` component over the shared registry, design store and bridge; the sidecar layout stacks Player Mode's chat above the game when its container is narrow. No extra login or data store is involved.

## 5. Validation and lifecycle

- `id` must match `^[a-z0-9][a-z0-9._-]{1,63}$`.
- Built-in ids are reserved: `open-chat`, `chat-browser`, `chat-canvas`, `project-manager`, `memory`, `watchdog`, `api`, `design`, `deliverables`.
- Duplicate ids are refused with an error.
- `title` is required and limited to 80 characters.
- `description` is optional and capped at 320 characters.
- `register` returns an idempotent disposer. Calling it removes the tile live.
- `list()` returns a copy of current descriptors.
- `get(id)` reads one descriptor.
- `subscribe(listener)` observes register/dispose changes and returns an idempotent disposer.

Disposing a registration closes ownership of that tile. An open app for a removed registration is dropped from the desktop app list.

## 6. Copyable example

The example in [`examples/hello-desktop-app/`](../examples/hello-desktop-app/) registers a native main panel and one desktop tile. It has no server routes, no iframe, and no parallel data store.

> The bundled `starter-app` tile itself is registered through this same public API. Open **Starter app** on the desktop to see the minimal registration, or open **API Specs & Developer Guide** for the live registry count.

## 7. Test checklist

1. Install the desktop bundle and your plugin bundle in the same DSH profile.
2. Open **AI OS Desktop (Native)** in the sidebar.
3. Confirm your tile appears with its visible title in the labelled app menu.
4. Launch it and verify the window/companion/panel/action behavior you chose.
5. Disable your plugin and confirm the tile disappears.
6. Re-enable it and confirm the tile returns without reloading the desktop source.

# AI OS Companion (Chrome side panel)

A local, user-loaded Chrome Side Panel extension that sits next to the **Cloudflare dashboard** tab and relays messages between the DSH coding agent and the **Ask AI** chat that is already open there. It does **not** embed Cloudflare in an iframe, so Cloudflare's framing policy (`X-Frame-Options` / `frame-ancestors`) does not apply. It uses the existing signed-in tab.

The sidecar is a local development bridge, not a published extension. The first target is `https://dash.cloudflare.com/*` Ask AI. It reads only the visible Ask AI panel text and only inserts a message when the owner presses **Send to Cloudflare** (or explicitly turns on **Auto-send from agent**).

## How it works

```text
DSH agent ── POST /api/send ──> sidecar/bridge.mjs (127.0.0.1:47821, local token)
                                      │
                                      │ GET /api/state (poll, side panel)
                                      v
Chrome side panel (sidepanel.html/js) ── chrome.tabs.sendMessage ──> content.js
        ^                                                              │
        │  observation (visible Ask AI panel text, input detection)  │  injects text + submits
        └──────────────────────────────────────────────────────────────┘
                                      │
                                      v
                        existing Cloudflare Ask AI chat
```

- **Bridge (`../../sidecar/bridge.mjs`)**: loopback-only HTTP server on `127.0.0.1:47821`, authenticated with a local bridge token supplied by `AIOS_BRIDGE_TOKEN` (owner vault / host credential seam) or, when that is unset, a token file outside this repository under the DSH storage directory (`~/.dsh/storages/aios_companion_bridge.token`, override with `AIOS_COMPANION_TOKEN_PATH`). No bridge token file lives in the repository tree. On start it stages an unpacked copy of this extension — the static extension files plus a generated `config.js` with the bridge URL and local token — in a staging directory outside the repository (`~/.dsh/storages/aios_companion_extension`, override with `AIOS_COMPANION_STAGING_DIR`). It refuses any staging or config path inside the workspace tree. It is locked until the owner OTP is verified. It queues agent messages, stores observations, and records delivery results.
- **Content script (`content.js`)**: runs only on `https://dash.cloudflare.com/*`. It finds the right-side Ask AI input/panel heuristically, reports the visible panel text and button diagnostics, and injects a queued message when the side panel asks it to. It makes no network requests and reads no cookies or credentials.
- **Side panel (`sidepanel.html`, `sidepanel.js`)**: opens beside the active tab (click the toolbar icon). It shows the owner OTP lock, the latest Cloudflare panel text, queued messages with **Send to Cloudflare** buttons, an off-by-default **Auto-send** checkbox, and a **Lock now** button.
- **Background (`background.js`)**: sets the toolbar action to open the side panel. The generated `config.js` (bridge URL + local token) exists only in the staged unpacked-extension copy outside the repository; it is never written into `extensions/aios-companion/`, must not be committed, and its token value is never printed by the bridge.

## Owner OTP gate

The sidecar requires a fresh owner OTP before use:

1. The bridge starts **locked**. While locked, `/api/state` returns no Cloudflare transcript and no queued messages, and `/api/observe`, `/api/send`, and `/api/delivered` return `423 Locked`.
2. The side panel asks the bridge to send an OTP. The owner phone is the active local owner profile's verified phone (read from `aios_profiles`); set `AIOS_COMPANION_OWNER_PHONE` to override it. The OTP is sent through the same **Twilio Verify** route via the existing `glaude-harness-signup` Worker that onboarding uses (`lib/verification.js`). No code is generated, returned, or stored by the bridge.
3. The owner types the 6-digit code in the side panel. The bridge checks it through the Worker. Five failed attempts are allowed; starts are limited to 3 per owner phone per 15 minutes.
4. On success the bridge is unlocked for 15 minutes. It locks immediately when the side panel closes (`pagehide`), and auto-locks after 60 seconds without side-panel polling. **Lock now** locks immediately.
5. Only the generated `config.js` in the staged unpacked-extension copy outside the repository (never committed, never in-tree) holds the bridge token handed to the browser; the persistent token comes from `AIOS_BRIDGE_TOKEN` or the DSH-storage token file outside the repository. Both the token and the owner OTP are required, so another local process with the token still cannot use the sidecar without the owner's phone.

The owner phone is the active local profile's phone. In the current dev profile that is David Trindade's number; change the active profile or set `AIOS_COMPANION_OWNER_PHONE` if the owner is a different phone.

## Load it in Chrome

1. Start the bridge from the workspace root (keep it running):

   ```powershell
   node sidecar/bridge.mjs
   ```

   On first start, when `AIOS_BRIDGE_TOKEN` is not set, it creates its token file under the DSH storage directory outside this repository. It also stages an unpacked copy of this extension outside the repository — by default `%USERPROFILE%\.dsh\storages\aios_companion_extension` (`~/.dsh/storages/aios_companion_extension`), override with `AIOS_COMPANION_STAGING_DIR` — copying the static extension files and writing `config.js` (bridge URL + local token) into that staging directory. Restarting keeps the same token, refreshes the staged copy, and rewrites the staged `config.js`. The bridge prints the staging path but never the token. It refuses any staging directory or config path inside this repository, so no token-bearing `config.js` is written into `extensions/aios-companion/`. The legacy in-repository `config.js` was deleted (see [the disposal record](../../docs/audits/disposal-record-2026-12-29.md)); if an unpacked extension was previously loaded from the repository folder, remove it and load from the staging folder instead.

2. In Chrome open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the staging folder printed by the bridge (outside this repository) — not `extensions/aios-companion` in this repository:

   `%USERPROFILE%\.dsh\storages\aios_companion_extension` (or the `AIOS_COMPANION_STAGING_DIR` override)

   If the bridge was restarted or the staging folder was created after Chrome first loaded the extension, click **Reload** on the extension card so it picks up the staged bridge URL/token.

3. Reload the Cloudflare dashboard tab (the content script is a static content script; a tab opened before the extension was installed needs one reload). Open the **Ask AI** chat panel there so the input and transcript are visible.

4. Click the **AI OS Companion** toolbar icon. The side panel opens next to the Cloudflare tab.

5. In the side panel click **Send owner OTP**, enter the code from the owner's phone, and click **Unlock sidecar**.

   If the side panel says no owner phone/profile is available, make sure an account is active in the local profile store, or set `AIOS_COMPANION_OWNER_PHONE` (a U.S. phone) in the bridge's environment and restart it.

6. Agent messages appear under **Send queued messages**. Click **Send to Cloudflare** on each one, or turn on **Auto-send from agent** (off by default; applies to this side panel session only). The content script inserts the text into the Ask AI input and uses the send control labelled Send/Submit; if it cannot find one, it falls back to Enter. Check the Cloudflare chat to confirm.

## Diagnostics and limits

- The Ask AI panel/input are found by heuristics (right-side, bottom-of-screen textarea/contenteditable; placeholder matching `tag a resource`, `shortcuts`, `ask`, `message`). The bridge's `panel.buttons` / `panel.inputPh` diagnostics help tune them if Cloudflare changes its DOM.
- Only the visible Cloudflare panel's text is read. The dashboard page can contain other Cloudflare data; do not open unrelated panels while the sidecar is attached.
- The bridge only accepts observations whose URL host is `dash.cloudflare.com`. It has no credentials and never reads cookies. Cloudflare chat content stays in local bridge memory.
- The side panel never sends a message without the owner OTP unlock. Auto-send is an explicit, per-panel-session opt-in; leave it off when you want to approve each agent message.
- Sidecar/Tab attach needs the Cloudflare dashboard tab in the same Chrome window (or another open Cloudflare dashboard tab). Chrome's Side Panel API requires Chrome 114+.
- This bridge uses the Worker verification routes directly via `lib/verification.js`; the onboarding Host's Identity MCP server is unchanged. The same Twilio Verify service and Worker are used.
- This is a local development tool, not a published or hardened product. The extension is scoped to `dash.cloudflare.com` and `127.0.0.1:47821`; no `<all_urls>` permission.

## Open-source references that informed this shape

- Chrome Side Panel API (MV3 `sidePanel` permission, `side_panel.default_path`, `setPanelBehavior({ openPanelOnActionClick: true })`): <https://developer.chrome.com/docs/extensions/reference/api/sidePanel>
- **Hermes Sidecar** — a no-build MV3 side panel + local loopback bridge + bearer-token bridge URL/token configuration + page context sharing: <https://github.com/NousResearch/hermes-agent/pull/4520> (browser-extension/* and gateway/browser_bridge.py)
- **By Your Side** — a side-panel browser agent with explicit user confirmation before sending messages or making non-search POSTs, effect-policy gating, restricted pages, and untrusted-page handling: <https://github.com/itsharex/By-Your-Side>
- **Timon for Chrome** — side panel, pairing tokens/profiles and agent page tools: <https://github.com/ai-timon/timon/pull/265>

This extension is a small scoped adapter written for the Cloudflare Ask AI chat; it does not copy those projects' code or bundle their runtimes.

## Check

```powershell
npm run sidecar:check
```

The check starts the bridge on an ephemeral port with a fake verifier (no SMS) and stages the extension under the OS temp directory outside the repository, then covers: token auth, locked state hides panel/outbox, owner-phone resolution, OTP start/verify with wrong and correct codes, non-Cloudflare observation refusal, queue/deliver, lock-again, OTP start throttling, external unpacked-extension staging (static files plus generated `config.js`), and refusal of in-repository `configPath`/staging targets.

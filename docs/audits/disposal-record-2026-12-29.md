# Disposal record — in-repository companion bridge config

**Record ID:** DISPOSAL-2026-12-29-01
**Board:** P-27 / goal G-182 (plan-standard repair pass)
**Date:** 2026-12-29 UTC (2026-12-28 America/Los_Angeles)
**Finding:** SEC-008 — stray secret/parameter files in the repository tree
**Status:** in-repository generated config deleted; bridge no longer writes a token-bearing file inside the repository

> **No secret value is recorded in this file.** The deleted file's contents were never read into a report, log, chat message, test output, or this record. Only path, size, modification time, and structural metadata are recorded. `docs/audits/` is excluded from the security scanner; that exclusion is not relied on to hold a token value, because none is written here.

## Disposal entry

| Field | Value |
|---|---|
| Repository-relative path | `extensions/aios-companion/config.js` |
| What it was | Generated local bridge config written by `sidecar/bridge.mjs` for the unpacked Chrome extension. It embedded a local development bridge token as `globalThis.AIOS_COMPANION_CONFIG = { bridgeUrl, token }`. |
| Token reference (name only) | Local companion bridge token: `AIOS_BRIDGE_TOKEN` (owner vault / DSH credential seam) or the DSH-storage bridge token file outside the repository (`~/.dsh/storages/aios_companion_bridge.token`). The value was generated locally for local development. |
| Size | 229 bytes |
| Last write time (UTC) | 2026-12-28T22:27:26Z |
| Structure check before deletion | 3 lines: the generated header comment, the `AIOS_COMPANION_CONFIG` assignment containing `bridgeUrl` and `token` keys, and a trailing empty line. Checked programmatically without displaying content. |
| Disposition | **Deleted** on 2026-12-29 UTC without displaying its content. Not copied, not committed (the path was untracked and ignored), not reconstructed. |
| Token retirement | The embedded token was generated locally for development and is retired with the deleted file. No value was recorded or reused. Any process still holding a copy of the old value should be restarted so it picks up the token from `AIOS_BRIDGE_TOKEN` or the DSH-storage token file. |
| `.gitignore` | `extensions/aios-companion/config.js` remains ignored as defense in depth; the comment now states that the bridge stages the config outside the repository. |
| Secret value recorded | **None.** |

## Bridge fix (same change)

`sidecar/bridge.mjs` no longer has an in-repository config path and never writes a token-bearing file inside the workspace tree:

- **External staging directory:** the unpacked extension is staged outside the repository at `~/.dsh/storages/aios_companion_extension` by default (`AIOS_COMPANION_STAGING_DIR` may override it). On start the bridge copies the static extension source files (`background.js`, `content.js`, `manifest.json`, `sidepanel.html`, `sidepanel.js`, `README.md`) from `extensions/aios-companion/` into the staging directory, then writes `config.js` (bridge URL + local token) there. `config.js` is never copied from the repository.
- **Workspace guard:** `resolveStagingDir()`, `stageExtension()`, `writeExtensionConfig()`, and `createBridgeServer()` refuse any staging directory or `configPath` that resolves inside the repository workspace. `options.configPath` remains supported for callers/tests only outside the repository.
- **Owner load path:** in Chrome, **Load unpacked** now selects the staging folder outside the repository, not `extensions/aios-companion/`.
- **No token output:** startup logs print the staging directory and never the token; the bridge reports the staging path only.
- **Unchanged behavior:** token still comes from `AIOS_BRIDGE_TOKEN` or the DSH-storage token file outside the repository; owner OTP lock, observe/send/deliver, and throttling are unchanged.
- **Docs/tests:** `extensions/aios-companion/README.md` documents the staging flow; `scripts/sidecar-check.mjs` now stages to an OS temp directory outside the repository and asserts that in-repository `configPath`/staging targets are refused and that `extensions/aios-companion/config.js` is never created. `docs/APPLICATION_STRUCTURE.md` and the root `README.md` did not mention the in-repository `config.js` location and were left unchanged.

## Verification (offline, no bridge run against the real extension)

- `node --check sidecar/bridge.mjs` — PASS.
- `npm run sidecar:check` — PASS (fake OTP verifier, no SMS; temp staging outside repository).
- `node scripts/security-structure-check.mjs --gate` — recorded in the remediation evidence for the repair pass; scanner coverage of `extensions/` is being added separately by its owning agent. The deleted path was already gone when the gate ran, and this record contains no secret value.

# AI OS plugin pilot — pinned DSH 0.2.1-rc.5 host-only plugin contract brief

- **Task:** Worker 1 (`spec-worker`), shared team task `task-7`.
- **Target:** a **host-only** DeepSeek Harness (DSH) plugin built against the pinned DSH **0.2.1-rc.5** runtime and the pinned FlowGate 0.1.0 contract reference. Pilot plugin under construction: `dsh-aios-artifact-inspector` (read-only `/aios-artifacts` command over the local container artifact ledger), per [the pilot decision record](C:/Apps/ai-os-desktop-2027/docs/decisions/2026-12-30-superadmin-worker-plugin-pilot.md) D-PILOT-01/04/05/06.
- **Deliverables:** this brief and [check-spec.mjs](C:/Apps/ai-os-desktop-2027/research/aios-plugin-pilot/check-spec.mjs). Neither file is a conformance claim for the plugin: the builder writes it, the verifier installs/boots it, the lead accepts it.
- **Evidence boundary of this task:** I read pinned sources, ran the checker against the pinned FlowGate source directory, and ran 34 checker self-test fixtures in a temporary folder (removed afterwards). I did **not** install anything, create a profile, boot DSH, or make network calls. Statements about install/boot/HTTP come from pinned code/docs and existing pinned profile examples; §7 marks what the verifier must actually observe.
- **Citation convention:** `PIN/...` = `C:/Users/jason/.dsh-pin-0.2.1/...`; line numbers (`L…`) are 1-based and were read from the pinned files at the time of writing. `WS/...` = `C:/Apps/ai-os-desktop-2027/...`.

## 0. Pinned sources used

| Source | What it is |
|---|---|
| [dsh-plugin-api-cheatsheet.md](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md) (`PIN/src/dsh-flowgate/docs/impl/`) | Primary verified-against-rc.5 plugin API reference (§0, §2, §3, §4.1, §5.1, §7, §9.3, §10, §12). Written before/around the pinned runtime; one claim in §10-2 is contradicted by the pinned runtime code — see §2.4. |
| [package.json](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json), [cordis.patch.yml](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/cordis.patch.yml), [src/host/index.ts](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/src/host/index.ts), [src/host/commands/index.ts](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/src/host/commands/index.ts), [lib/host.js](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/lib/host.js) | Real pinned-0.2.1 example of manifest, bundle insert rows, host exports, `/flow` command registration, and the built ESM entry. |
| [extension-cookbook.md](C:/Users/jason/.dsh-pin-0.2.1/refs/deepseek-harness/docs/cookbook/extension-cookbook.md), [01-first-plugin.md](C:/Users/jason/.dsh-pin-0.2.1/refs/deepseek-harness/docs/cordis-tutorial/01-first-plugin.md) | Pinned DSH docs: hook/tool plugin shape, Cordis plugin shapes (`apply` function, object plugin, Service class), `name` is display metadata. |
| [types.d.ts](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/lib/types/types.d.ts) and [README.md](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/README.md) | Authoritative rc.5 `DshPackageManifest` / `DshManifest` / `DshBundleManifest` / `DshClientManifest` / `DshEnginesManifest` types. |
| [dsh-app-boot README.md](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md) and [lib/index.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/lib/index.js) | Pinned profile launcher: bundle patch layers, `engines.dsh` admission (`evaluatePluginCompatibility`), skipped bundles, `--dump-config`/`--dump-config-schema` semantics. |
| [dsh-client-modules lib/index.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-client-modules/lib/index.js) and [README.md](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-client-modules/README.md) | Proves `dsh.client` is optional: packages without it are skipped by the browser-module graph. |
| [dsh-commands README.md](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-commands/README.md) and [lib/types/index.d.ts](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-commands/lib/types/index.d.ts) | Command registration contract (`ctx.commands.register`, name rules, handler result, `command/run`/`command/done`). |
| [dsh-web-app README.md](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-web-app/README.md), [lib/startup.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-web-app/lib/startup.js), [lib/index.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-web-app/lib/index.js) | Boot flags (`--no-open`, `--port 0`), ready line `dsh web: <tokenized URL>`, print timing. |
| [dsh-client-connection lib/index.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-client-connection/lib/index.js) | Launch-token → cookie exchange: `authenticatedUrl` (L440-445) and `authorizeIndex` (L458-493) — required to interpret HTTP 200 honestly. |
| [dsh-plugin-manager lib/index.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-plugin-manager/lib/index.js), [lib/types/operations.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-plugin-manager/lib/types/operations.js), [dsh CLI bin.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh/lib/bin.js), [profile-boot-C14i-8IN.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh/lib/profile-boot-C14i-8IN.js), [plugin-BiveYA7h.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh/lib/plugin-BiveYA7h.js) | CLI `plugin`/`--from-default-profile`/`--dump-config` options, profile initialization, `link:` install and auto-bundle reconciliation. |
| [dsh-pin.cmd](C:/Users/jason/.dsh-pin-0.2.1/dsh-pin.cmd), [aios-base profile package.json](C:/Users/jason/.dsh-pin-0.2.1/home/profiles/aios-base/package.json), [flowgate-dev package.json](C:/Users/jason/.dsh-pin-0.2.1/home/profiles/flowgate-dev/package.json) | Pinned launcher wrapper (`DSH_HOME=%~dp0home`, runs pinned `bin.js`) and real profile manifests showing `file:` / `link:` dependency + `dsh.profile.bundles` shape. |

> Note on the pinned tree: `PIN/src/dsh-flowgate/lib/host.js` and `lib/client.js` are built artifacts of the pinned FlowGate checkout; `PIN/runtime/node_modules/@deepseek-ai/*` is the pinned 0.2.1-rc.5 runtime. `PIN/home` is the pinned home used by `dsh-pin.cmd`. Never touch the daily `C:\Users\jason\.dsh` profiles or credentials, and do not modify `PIN/src`, `PIN/runtime`, or existing `PIN/home` profiles.

---

## 1. Contract at a glance (host-only plugin)

A host-only DSH plugin is four things plus an install step:

1. **Manifest** in `package.json`: `type: "module"`, a host entry at `main` **and** `exports["."]`, `engines.dsh` declaring compatibility with `0.2.1-rc.5`, `dsh.manifestVersion: 1`, and `dsh.bundle.patch` pointing at a bundle patch file. **`dsh.client` is NOT required for a host-only plugin.**
2. **Bundle patch** (`cordis.patch.yml`): a top-level YAML array containing an `insert:` row with `id` and `name`; `name` identifies the plugin package (or a path/file URL to its entry).
3. **Host entry** (the ESM module at `main`): a Cordis plugin exporting `name` (non-empty string), `apply(ctx, config)` (function), and `inject` (string array or absent).
4. **Command registration** inside `apply`: `ctx.inject(['commands'], (ctx) => ctx.commands.register({ name, description, input?, handler }))` — or the equivalent `commands.register` after obtaining the optional service. Command names are lowercase, without a leading slash.
5. **Install into an isolated profile**: new profile on the pinned home, `dsh plugin --profile <name> add link:<abs plugin dir>`, then `--dump-config`, `--dump-config-schema`, boot with `--no-open --port 0`, and an HTTP check that actually reaches 200 (see §6 for the cookie exchange).

There is **no** `dsh.host` or `dsh.client.entry` field: host entry = `main` / `exports["."]`; client entry = `exports["./client"]` and is only relevant if `dsh.client` is declared ([cheatsheet §0 item 1, L15](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md), [§2 L110](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)).

---

## 2. `package.json` shape for a host-only plugin

### 2.1 Minimal illustrative example

This is the **expected minimal shape** for the pilot plugin, derived from the pinned types and the FlowGate example. It is illustrative, not a built artifact:

```json
{
  "name": "dsh-aios-artifact-inspector",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "./lib/index.js",
  "exports": {
    ".": "./lib/index.js",
    "./package.json": "./package.json"
  },
  "files": ["lib", "cordis.patch.yml", "README.md"],
  "engines": {
    "node": "^22.19.0 || >=24.0.0",
    "dsh": ">=0.2.1-rc.5 <0.3.0"
  },
  "dsh": {
    "manifestVersion": 1,
    "bundle": {
      "patch": "./cordis.patch.yml"
    }
  }
}
```

`exports["."]` may also be a conditional object (Node ESM conditions), e.g. `{ "types": "./lib/index.d.ts", "import": "./lib/index.js", "default": "./lib/index.js" }`; the checker resolves `node`/`import`/`default` (see §5). `private: true` is optional and harmless for a `link:` install. If the plugin is ever packed/published, keep `lib` (or whatever the built entry is) and `cordis.patch.yml` in `files`; the pinned FlowGate `files` list is at [package.json L22-30](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json), and the cheatsheet example at [§2 L74](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md).

### 2.2 Field-by-field contract

| Field | Requirement for this pilot | Evidence / notes |
|---|---|---|
| `name` | Non-empty npm package name; should equal the bundle insert row's `name` and the exported Cordis `name`. Pilot name: `dsh-aios-artifact-inspector`. | `DshPackageManifest.name` required ([types.d.ts L7-13](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/lib/types/types.d.ts)); FlowGate uses `dsh-flowgate` in `name`, insert row, and export ([package.json L2](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json), [cordis.patch.yml L18-19](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/cordis.patch.yml), [src/host/index.ts L34](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/src/host/index.ts)). |
| `version` | SemVer string, e.g. `0.1.0`. | `DshPackageManifest.version` required ([types.d.ts L7-13](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/lib/types/types.d.ts)); FlowGate `0.1.0`. |
| `type` | `"module"` (ESM host entry). | FlowGate [package.json L14](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json); `lib/host.js` is ESM (`export { … }`, [lib/host.js L35473](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/lib/host.js)). |
| `main` | Non-empty relative path to the built ESM host entry; target file must exist. | Cheatsheet §0 item 1 (L15), §2 L67; FlowGate `main: "./lib/host.js"` ([package.json L15](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json)). |
| `exports["."]` | Required; string or conditional target resolving to the host entry file; target file must exist and should agree with `main`. Keep `./package.json` exported if you export anything else (good practice; not required by the checker). | Cheatsheet §2 L69-73, §2 L110; FlowGate [package.json L16-21](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json). |
| `files` | Recommended: built output + `cordis.patch.yml` (+ README). Not enforced by the checker and not used by a `link:` install; matters for packing/publishing. | Cheatsheet §2 L74; FlowGate [package.json L22-30](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json). |
| `engines.dsh` | **Required** by the pilot contract: a SemVer range that includes `0.2.1-rc.5`. Recommended: `>=0.2.1-rc.5 <0.3.0`. | `DshEnginesManifest.dsh` ([types.d.ts L55-62](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/lib/types/types.d.ts)); FlowGate [package.json L31-34](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json). Enforcement nuance in §2.4. |
| `engines.node` | Optional for the pilot checker; recommended `^22.19.0 \|\| >=24.0.0` (FlowGate). Declaring it is a warning-free extra, not a pass requirement. | FlowGate [package.json L31-34](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json); DSH type allows `node?: string` ([types.d.ts L55-62](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/lib/types/types.d.ts)). |
| `dsh.manifestVersion` | Exactly the number `1`. | `manifestVersion?: 1` ([types.d.ts L28-30](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/lib/types/types.d.ts)); FlowGate [package.json L35-36](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json); cheatsheet §2 L80, L101. |
| `dsh.bundle.patch` | **Required** for this pilot: a non-empty string or non-empty ordered array of strings, each a path **relative to the package root**; every referenced file must exist. | `DshBundleManifest.patch: string \| string[]` ([types.d.ts L66-69](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/lib/types/types.d.ts)); semantics in [app-boot README L50](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md) and cheatsheet §2 L82, §3.1 L125. |
| `dsh.client` | **Not required for a host-only plugin.** Omit it. If present, it declares a browser half: `platform` (must be a string; `web` for the Web client), optional `inject`/`external` string arrays, optional `immediately` boolean — and a `./client` export must then exist. | Optional in types: `client?: DshClientManifest` ([types.d.ts L28-37, L76-88](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/lib/types/types.d.ts)); client scan skips packages whose `dsh.client` is absent ([client-modules lib L732-738](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-client-modules/lib/index.js)); "A browser plugin package declares `dsh.client`…" ([client-modules README L34](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-client-modules/README.md)); a package declaring `dsh.client` without `exports["./client"]` throws ([client-modules lib L738](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-client-modules/lib/index.js)). |
| `peerDependencies` | Optional. A host-only plugin that imports only `node:*` builtins needs none. If you import `@deepseek-ai/*` at runtime, declare it as a peer (and don't bundle it) — but note admission behavior in §2.4: when `engines.dsh` is present, peer ranges are ignored for admission. | FlowGate [package.json L88-99](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json); cheatsheet §2 L76-79; app-boot `unmetRequirements` lines 279-309 in [lib/index.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/lib/index.js). |

### 2.3 `dsh.client` — explicitly not required for host-only (summary)

- The public manifest type makes `client` optional (`dsh.client?: DshClientManifest`), and `dsh.bundle.patch` is a separate declaration ([types.d.ts L28-37](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/lib/types/types.d.ts)).
- The client module system only loads packages that declare `dsh.client` with `platform: 'web'`; when the declaration is absent it records `null` and skips the package ([client-modules lib L732-740](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-client-modules/lib/index.js)). A host-only row remains a normal host Loader row.
- Therefore the pilot plugin should **omit `dsh.client`** and should not export `./client`. The checker treats `dsh.client` as optional: absent → PASS; present and well-formed → PASS with a note; malformed → WARN only (host-only contract still satisfied). FlowGate declares `dsh.client` because it also ships a browser panel ([FlowGate package.json L40-54](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/package.json)); that is an expected difference from a host-only plugin, not a requirement.

### 2.4 `engines.dsh` — what the pinned runtime actually does

- **Author contract:** `engines.dsh` is a SemVer range including exact prereleases ([manifest README, "Use this package"](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/README.md); `DshEnginesManifest` [types.d.ts L55-62](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-package-manifest/lib/types/types.d.ts)).
- **Pinned launcher enforcement (authoritative for 0.2.1-rc.5):** before importing a plugin, `evaluatePluginCompatibility` checks the manifest against `getDshRuntimeVersion()`. If the manifest has its own `engines.dsh`, that range **alone** decides and `peerDependencies` are ignored; otherwise every `@deepseek-ai/dsh` / `@deepseek-ai/dsh-*` peer range must match. Empty/invalid ranges (including any `workspace:` value in `engines.dsh`) are incompatible. A non-object `engines` or non-string `engines.dsh` is a malformed manifest ([app-boot README L52](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md); `[evaluatePluginCompatibility` L311-320, `unmetRequirements` L279-309, `satisfies` L276-277 in app-boot lib/index.js](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/lib/index.js)).
- `satisfies` is `semver.satisfies(runtimeVersion, range, { includePrerelease: true })` ([app-boot lib L276-277](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/lib/index.js)). Prereleases participate; e.g. `0.2.1-rc.5` is **not** in `>=0.3.0 <0.4.0`, and **is** in `>=0.2.1-rc.5 <0.3.0`, `^0.2.1-rc.5`, `0.2.1-rc.5`, `0.2.x`, and (with includePrerelease) `*`.
- **Consequence for a bundle:** a bundle is not a row; its own DSH requirement is checked when the bundle layer loads, and an incompatible bundle is skipped and listed in `skippedBundles` ([app-boot README L50, L52](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md)). A refused/denied ordinary row in the launcher's copy is detached with `disabled: true` ([app-boot README L54](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md)). The exact-version exemption mechanism is `compatibility.json` + `dsh plugin allow-version` (README L56); the pilot should not need it — declare the right range.
- **Conflict with cheatsheet §10-2:** [cheatsheet L774](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md) says `engines.dsh` "不会被强制校验" based on the package-manifest README's "Known Limitations" ("installers and loaders do not enforce `dsh.manifestVersion` or `engines.dsh`"). That is true of the *types package alone*, but the pinned `dsh-app-boot` launcher does evaluate `engines.dsh`/peers at composition boundaries. **Treat the pinned runtime code/README as authoritative: declare `engines.dsh: ">=0.2.1-rc.5 <0.3.0"`.** The checker enforces the declaration and inclusion of `0.2.1-rc.5`; it warns if the range also claims `0.4.0-rc.1` (an open upper bound would claim daily-0.4 compatibility that this pilot cannot support).

### 2.5 `dsh.bundle.patch` is what makes the package a profile layer

- `dsh plugin --profile <p> add <spec>` forwards to pnpm in the profile directory and then reconciles the profile manifest: a newly installed dependency whose manifest declares `dsh.bundle.patch` is **automatically appended to `dsh.profile.bundles`**; one without `dsh.bundle` is installed as a plain dependency and the CLI prints `dsh: warning: <name> declares no dsh.bundle — installed as a plain dependency, not a profile layer` ([plugin-manager lib/index.js L323-350](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-plugin-manager/lib/index.js), warning at L336; `bundleManifest` at L310-313 requires `dsh.bundle.patch !== undefined`).
- A bundle's patch is applied as a layer in `dsh.profile.bundles` order, before the profile's own `cordis.patch.yml` and the home-level patch ([cheatsheet §3.1 L125](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md); [app-boot README L50, L65](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md)).
- Existing pinned profile examples: `aios-base` uses `"dsh-flowgate": "file:C:/…/dsh-flowgate-0.1.0.tgz"` plus `dsh.profile.bundles: ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-flowgate"]` ([aios-base package.json](C:/Users/jason/.dsh-pin-0.2.1/home/profiles/aios-base/package.json)); `flowgate-dev` uses `"link:C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate"` with the same bundle list ([flowgate-dev package.json](C:/Users/jason/.dsh-pin-0.2.1/home/profiles/flowgate-dev/package.json)). The pilot verifier uses `link:` per D-PILOT-06.

---

## 3. `cordis.patch.yml` — insert row shape

### 3.1 Format

A bundle patch file is a **top-level YAML array** of patch entries. Entry forms ([cheatsheet §3.1 L116-127](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md); [app-boot README L50, L65](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md)):

- `- id: <row-id>` + `config:` → replaces that row's whole config (not a deep merge; restate fields you keep);
- `- id: <row-id>` + `disabled: true` → disables the row;
- `- insert: [ { id, name, config?, disabled? }, … ]` → inserts new rows (a sequence of rows under `insert:`).

Rules that matter:

- Top-level must be a **sequence**; `[]` disables the layer; an empty or comments-only file fails boot ([cheatsheet L122](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)). The checker fails a comments-only/empty file and a top-level mapping.
- Each insert row requires a non-empty `id` (Loader row id, unique in the composition) and a non-empty `name` (module specifier).
- `name` may be an npm package identifier, an absolute path, a `file:` URL, or a patch-relative `./` / `../` path; patch loading converts absolute and patch-relative paths inside `insert` rows to `file:` URLs ([app-boot README L65](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md); [cheatsheet §3.1 L124](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)).
- `config` becomes the second argument of `apply(ctx, config)`; `config` entries are the row's config and are validated by the exported `Config` schema if present ([cheatsheet §3.2 L131-137, §4.1 L228](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)).
- A patch entry whose `id` matches no row prints a stderr warning ([cheatsheet L122](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)); do not add an `- id: <plugin-row>` override in a profile patch before the insert row exists.
- `!!js <expression>` is allowed for dynamic values/`disabled` ([cheatsheet §3.1 L123](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)); the pilot plugin does not need it.

### 3.2 Minimal row for the pilot plugin

```yaml
- insert:
    - id: aios-artifact-inspector
      name: dsh-aios-artifact-inspector
      config: {}
```

- `id` is the builder's choice; it must be non-empty and should be unique in the composed profile. `aios-artifact-inspector` is the suggested row id for this pilot. `name` must be the package name `dsh-aios-artifact-inspector` (so the linked package resolves), unless using a path/file URL to the built entry.
- `config: {}` may be omitted entirely if `apply` defaults its config. Do not put required config fields in the row unless the plugin exports a matching `Config` schema and defaults; an invalid/required-missing config can make the entry inactive at boot ([app-boot README, startup failure table](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md#startup-and-reload-failures)).
- More than one insert row is allowed (FlowGate inserts its plugin row plus three `@deepseek-ai/dsh-agent-preset` rows: [FlowGate cordis.patch.yml L17-22, L25-115](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/cordis.patch.yml)). A host-only plugin only needs its own row; the checker accepts extra rows and only requires that at least one insert row names the package or resolves to its host entry.
- The YAML shapes the checker accepts: block rows under `- insert:` (both 2- and 4-space continuation styles), flow rows `- { id: …, name: … }`, and flow sequences `- insert: [{…}]` (single- or multi-line). Full YAML (anchors, aliases, tags, block scalars) is not parsed by the offline checker — keep the patch plain.

---

## 4. Host entry exports and command registration

### 4.1 Entry exports

The pinned FlowGate host entry is the reference: `export const name`, `export const inject: string[] = []`, `export function apply(ctx, config)` ([src/host/index.ts L34-46](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/src/host/index.ts)); built output ends with `export { activeHostRuntime, apply, inject, moduleInstallStatus, name, resetHostPluginForTest, startHostPlugin }` ([lib/host.js L35473](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/lib/host.js)). A host-only pilot plugin needs just:

```js
// ESM host entry, e.g. index.js or lib/index.js
export const name = 'dsh-aios-artifact-inspector'
export const inject = [] // no hard service dependencies

export function apply(ctx, config = {}) {
  // register the read-only /aios-artifacts command (see 4.2)
}
```

- `name`: non-empty string; Cordis treats it as display metadata ([01-first-plugin.md L21](C:/Users/jason/.dsh-pin-0.2.1/refs/deepseek-harness/docs/cordis-tutorial/01-first-plugin.md)), the pilot contract also uses it as the plugin identity (FlowGate uses the package name). Checker warns if it differs from `package.json.name`.
- `inject`: array of **hard** service dependencies; services listed there must exist before the plugin activates. Use `inject: []` and optional `ctx.inject(['commands'], …)` so a missing optional service does not block activation or host boot ([cheatsheet §4.1 L217-226](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)). `inject` may be absent; the checker accepts absent or a string array and rejects any other value.
- `apply(ctx, config)`: may be sync or async. A **synchronous throw** in `apply` is a plugin failure: for an optional entry the pinned launcher warns and keeps the rest running; for a required entry startup stops ([app-boot README, startup failure table](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md#startup-and-reload-failures)). A plugin should guard optional dependencies and never let an initialization error escape `apply` (FlowGate wraps `apply` in try/catch: [src/host/index.ts L45-56](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/src/host/index.ts)).
- Registrations are effects: `ctx.commands.register(...)` returns a disposer; tie it to the plugin fiber with `ctx.effect(() => dispose)` or let the return value participate in fiber disposal ([cheatsheet §4.1 L227](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md); "every registration is a `ctx.effect` → vendored HMR just works", [extension-cookbook L132](C:/Users/jason/.dsh-pin-0.2.1/refs/deepseek-harness/docs/cookbook/extension-cookbook.md)).
- Cordis generally accepts a function plugin (`export function apply`), an object plugin, or a `Service` subclass ([01-first-plugin.md L53-75](C:/Users/jason/.dsh-pin-0.2.1/refs/deepseek-harness/docs/cordis-tutorial/01-first-plugin.md)). **The pilot contract requires `name` + `apply`** (named exports, or a default-exported object carrying both); the checker enforces the pilot contract and warns that other Cordis shapes are not accepted by it.
- `Config`: exporting a schemastery `Config` schema is optional; without it `--dump-config-schema` reports unknown (acceptable) ([cheatsheet §4.1 L228](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)). For a plain config object, simply default it in `apply`.

### 4.2 Command registration via `ctx.commands` / `ctx.inject`

Signature ([cheatsheet §5.1 L301-328](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md); pinned types in [dsh-commands/lib/types/index.d.ts L38-54, L94, L142](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-commands/lib/types/index.d.ts)):

```ts
interface CommandInvocation {
  commandId: CommandId; agent: Agent; rawInput: string
  attachments: readonly (ImageBlock | FileBlock)[]; signal: AbortSignal
}
interface CommandDefinition {
  definitionId?: CommandDefinitionId
  name: string          // lowercase, no leading slash
  description: string
  input?: { hint: string; attachments?: boolean }
  recordInput?: boolean // default true
  handler: (inv: CommandInvocation) => CommandResult | Promise<CommandResult>
}
type CommandResult =
  | { kind: 'success'; text?: string; sourceEventSeq?: SessionSeq }
  | { kind: 'error'; text: string }

ctx.commands.register(def): () => void
```

Minimal host-only registration pattern (pilot command name `aios-artifacts`, so the user types `/aios-artifacts`):

```js
export function apply(ctx, config = {}) {
  ctx.inject(['commands'], (ctx) => {
    const dispose = ctx.commands.register({
      name: 'aios-artifacts',
      description: 'Read-only view of the local AI OS container artifact ledger',
      input: { hint: '[list | show <id>]' },
      async handler({ rawInput }) {
        try {
          return { kind: 'success', text: renderArtifacts(rawInput) }
        } catch (error) {
          return { kind: 'error', text: `aios-artifacts: ${error.message}` }
        }
      },
    })
    ctx.effect(() => dispose)
  })
}
```

Behavior rules (pinned docs):

- Command names are lowercase; a command line starts with `/` at byte zero, then a lowercase name of letters/digits/`_`/`-`, then end-of-input or whitespace; everything after the name is raw input ([dsh-commands README L32, L50](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-commands/README.md)). Register `aios-artifacts`, not `/aios-artifacts`.
- The handler returns `success` or `error` plus optional UI text the adapter renders; `recordInput` defaults to true ([dsh-commands README L46](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-commands/README.md)). The handler may be async and await host services before returning ([cheatsheet §5.1 L324](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)).
- Commands are human-triggered and **do not enter model messages**; execution appends `command/run` and `command/done` session events via the executor (`ctx.commands.execute`), which is log-only for command history ([cheatsheet §5.1 L326-327](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md); [dsh-commands README L88](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-commands/README.md)).
- Plain `ctx.commands.register` is global; a command registered beneath an agent's own context is agent-scoped and shadows the global definition ([dsh-commands README L54](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-commands/README.md)). A host-only root plugin registers globally.
- `ctx.commands.execute(agent, '/aios-artifacts', [], signal)` is the programmatic dispatcher ([cheatsheet L327](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md); dsh-commands types L142).
- FlowGate's real pattern: `installCommands(runtime)` uses `runtime.injectService('commands', (scoped) => { const commands = scoped.get('commands'); … const dispose = commands.register(definition); runtime.registerDisposer(dispose) })` — i.e. obtain the **optional** service and register the single flat `/flow` command; subcommands are parsed from `rawInput` ([src/host/commands/index.ts L89-115](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/src/host/commands/index.ts)). The pilot can use the simpler `ctx.inject(['commands'], …)` shown above.
- A command-only read-only plugin needs no `ctx.tools` registration, guard, or projection. Model tools, if ever added, use `ctx.tools.register(defineTool(...))` ([cheatsheet §5.2 L329-361](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)) — not part of the pilot contract.

---

## 5. The spec checker (`check-spec.mjs`)

```
node research/aios-plugin-pilot/check-spec.mjs <pluginDir>
```

- Node ESM, no external dependencies, no network. Reads the plugin directory, imports the `main` target once to inspect exports (module top-level code runs — only point it at trusted plugin code), and prints `PASS` / `FAIL` / `WARN` / `SKIP` lines with reasons plus a `RESULT:` summary.
- Exit codes: `0` only when **every** required check passes; `1` when any check fails (or the directory/package cannot be read); `2` for usage errors. `WARN` and `SKIP` do not by themselves change a passing run to failing, but a `SKIP` only occurs after a FAIL has already been recorded.
- `CHECK` list (what it validates):
  - `package.json` — exists, valid JSON object.
  - `package.name` — non-empty string.
  - `package.version` — SemVer string.
  - `package.type` — exactly `"module"`.
  - `engines.dsh` — non-empty string range, valid syntax, and includes pinned `0.2.1-rc.5` using `includePrerelease: true` semantics (same as the pinned launcher). `WARN engines.dsh.bounded` if the range also matches `0.4.0-rc.1`. `engines.node` is checked only as optional (PASS if declared, WARN if absent).
  - `dsh.manifestVersion` — `=== 1`.
  - `dsh.client` — **not required**: absent is a PASS. If present, validated only informationally; malformed is a WARN only, and `exports["./client"]` is not checked by this host-only checker.
  - `dsh.bundle.patch` — non-empty string or non-empty array of strings; each path is relative to the package root, does not escape it, and exists as a file.
  - `main` — non-empty string; target is inside the package root and exists as a file.
  - `exports["."]` — present; target resolves (string, conditional object with `node`/`import`/`default`, array, or conditional root object) to a file inside the package root. A `WARN main.exports.match` is printed if `main` and `exports["."]` resolve to different files.
  - `bundle.patch.array` — reads every file named by `dsh.bundle.patch`; each must be non-empty and have a top-level YAML sequence. (The checker's YAML reader is a focused subset: block sequences/mappings and flow sequences/mappings, comments, quoted scalars.)
  - `bundle.patch.insert` — at least one insert row exists, and every insert row has non-empty `id` and `name`. A `WARN bundle.patch.self` is printed if no insert row names the package or resolves to its host entry.
  - `host.import` — dynamically `import()`s the `main` target (30 s timeout) and reports success/failure.
  - `host.exports.name` — non-empty string from named export or default-exported object; `WARN host.exports.name.match` if it differs from `package.name`.
  - `host.exports.apply` — function from named export or default-exported object.
  - `host.exports.inject` — absent (allowed) or an array of strings; anything else fails.
- **What it does not prove** (do not overclaim): it does not register the command, does not run `apply`, does not boot DSH, does not verify the command handler or read-only behavior, does not validate `files`, does not validate the plugin's runtime dependencies, and does not check `cordis.patch.yml` beyond finding insert `id`/`name` rows. Those are covered by plugin unit tests and the verifier's isolated-profile run (§6, §8).

### 5.1 Reference run against the pinned FlowGate source directory

Command and result (run in this task):

```
node research/aios-plugin-pilot/check-spec.mjs C:\Users\jason\.dsh-pin-0.2.1\src\dsh-flowgate
```

Result: **18 passed, 0 failed, 0 warnings; exit 0.** FlowGate passes every required check:
`package.json`, `package.name = "dsh-flowgate"`, `package.version = "0.1.0"`, `package.type = "module"`, `engines.dsh = ">=0.2.1-rc.5 <0.3.0"` includes `0.2.1-rc.5`, `engines.node` declared, `dsh.manifestVersion === 1`, `dsh.client` present and well-formed (allowed but not required), `dsh.bundle.patch = "./cordis.patch.yml"` exists, `main = "./lib/host.js"` and `exports["."] = "./lib/host.js"` exist and agree, the patch is a top-level array with 4 insert rows (the `dsh-flowgate` plugin row plus three presets), the `dsh-flowgate` row names the package, `lib/host.js` imports cleanly (it imports only `node:*` builtins: [lib/host.js L1-6](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/lib/host.js)), and exports `name`, `apply`, `inject = []`.

**Expected differences for the host-only pilot plugin vs FlowGate** (all allowed by the checker):
- The pilot omits `dsh.client` (FlowGate has one because it also ships a web panel). Absent `dsh.client` is a PASS.
- The pilot's bundle patch has one insert row (no agent-preset rows). Extra or fewer rows are allowed as long as ≥1 valid insert row exists.
- The pilot may have no `engines.node`, no presets, no `Config` schema, no tools/guards/projections, and only a single command. None of those are required by the checker.
- FlowGate's `lib/host.js` is a bundled ESM entry that imports only Node builtins; a pilot plugin that imports `@deepseek-ai/*` at runtime would need those peers resolvable from the linked profile. Keeping the host entry dependency-free (Node builtins only) is the lowest-risk layout for the isolated boot.

### 5.2 Checker self-tests (run in this task, fixtures removed)

A temporary fixture harness exercised 34 plugin directories: **34/34 cases matched expectations** (exit code + expected PASS/FAIL/WARN markers). Covered variants included: no `dsh.client`; default-object export `{ name, inject, apply }`; conditional `exports["."]`; `dsh.bundle.patch` as an array; insert rows in 2-space and 4-space block style, flow-row style, and multi-line flow-sequence style; quoted/unquoted YAML names; and invalid cases (missing `engines.dsh`, range excluding `0.2.1-rc.5`, `workspace:` range, `manifestVersion: 2`, `type: "commonjs"`, missing patch file, non-array patch, empty patch, patch without insert, insert row without `name`, missing `main`, missing `exports["."]`, missing target file, missing `apply`, non-array `inject`, throwing host import, package/export names not matching (warn-only)). The temporary fixture folder was deleted; only the two deliverables remain. If a future reviewer wants to reproduce these, recreate the fixtures or ask; the reference run above is the standing check.

**Informational snapshot (may change as the builder edits):** at the time of writing, the builder's pilot plugin at `pilot/dsh-aios-artifact-inspector/` also passed the checker — 18 passed, 0 failed, 0 warnings, exit 0 (row `{ id: "aios-artifact-inspector", name: "dsh-aios-artifact-inspector" }`, `dsh.client` absent). Re-run the checker after any builder edit; this brief is not an acceptance record.

---

## 6. Install / link into an isolated profile and verify

### 6.1 Isolation boundary (non-negotiable)

- Use **only** the pinned home `C:\Users\jason\.dsh-pin-0.2.1\home` via the wrapper [dsh-pin.cmd](C:/Users/jason/.dsh-pin-0.2.1/dsh-pin.cmd): it sets `DSH_HOME=%~dp0home` and runs `node "%~dp0runtime\node_modules\@deepseek-ai\dsh\lib\bin.js" %*`.
- Create **only** the new profile `aios-pilot` under `C:\Users\jason\.dsh-pin-0.2.1\home\profiles\aios-pilot`. Do not modify `aios-base`, `flowgate-dev`, `flowgate-dogfood`, the daily `C:\Users\jason\.dsh` profiles/credentials, or the pinned runtime/source. Do not read or copy `home\.credentials.yaml`. No network beyond loopback; no installs of packages other than the local `link:`.
- `--from-default-profile` **replaces** the named custom profile with a fresh copy of a shipped template ([profile-boot-C14i-8IN.js L129-190](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh/lib/profile-boot-C14i-8IN.js)); only use it with the new name `aios-pilot`.

### 6.2 Step 1 — create the isolated profile from the shipped web template

```powershell
$dsh = 'C:\Users\jason\.dsh-pin-0.2.1\dsh-pin.cmd'
& $dsh --version
& $dsh --profile aios-pilot --from-default-profile web --dump-config
```

- `--version` should print `0.2.1-rc.5` (the pinned runtime's `@deepseek-ai/dsh` version is `0.2.1-rc.5`, [package.json L1-7](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh/package.json)).
- `--from-default-profile web` initializes/replaces the custom profile from the `web` template; `prepareProfile` calls `initializeProfileFromDefault` then loads the profile ([profile-boot L216-230](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh/lib/profile-boot-C14i-8IN.js)). The `web` template bundles are `["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app"]` ([app-boot lib L551-556](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/lib/index.js)).
- `--dump-config` prints the composed entry list and exits without booting ([bin.js L105-115](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh/lib/bin.js); [app-boot README L71-73](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md)).
- Expected on disk: `home\profiles\aios-pilot\package.json` with `private: true` and `dsh.profile.bundles` containing `@deepseek-ai/dsh-base` and `@deepseek-ai/dsh-web-app` (plus an empty-ish `cordis.patch.yml` and `cordis.yml` root `[]`). The exact `name` field pattern is `dsh-profile-aios-pilot` by analogy with existing profiles; the bundle list is determined by the template above.
- *Fallback if `--from-default-profile` + `--dump-config` misbehaves (not observed here):* create `home\profiles\aios-pilot\package.json` by hand with `"private": true`, `"dsh": { "profile": { "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app"] } }`, an empty `cordis.patch.yml` (e.g. `[]`), and `cordis.yml` containing `[]` — the spike's minimal profile shape in [cheatsheet §9.3 L723-732](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md) — then continue. Do not use the fallback on an existing profile.

### 6.3 Step 2 — link-install the plugin into `aios-pilot`

```powershell
$plugin = 'C:/Apps/ai-os-desktop-2027/pilot/dsh-aios-artifact-inspector'   # forward slashes, as in the pinned profiles
& $dsh plugin --profile aios-pilot add -w "link:$plugin"
```

- The CLI `plugin` command forwards all remaining arguments to pnpm in the profile directory; `add` is a pnpm install command ([bin.js L116-122](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh/lib/bin.js); [plugin-BiveYA7h.js `runPlugin`](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh/lib/plugin-BiveYA7h.js)). If `aios-pilot` did not exist it would be auto-initialized base-only ([operations.js L591-603](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-plugin-manager/lib/types/operations.js)), which is why Step 1 comes first: a base-only profile has no Web app and cannot produce the HTTP 200 check.
- **Verifier correction (2026-12-30):** without `-w`, the pinned CLI fails with exit 1 `ERR_PNPM_ADDING_TO_ROOT` (pnpm 9.15.9 rejects a root add on the profile workspace); with `-w` it exits 0 and records the dependency + bundle entry. Use `add -w`.
- After pnpm succeeds, the plugin manager's `reconcile` appends the newly installed dependency to `dsh.profile.bundles` **if and only if** its manifest declares `dsh.bundle.patch` ([plugin-manager lib L323-350](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-plugin-manager/lib/index.js)). Verify in `home\profiles\aios-pilot\package.json`:
  - `dependencies["dsh-aios-artifact-inspector"]` is a `link:` spec pointing at the plugin dir (CI-style: `link:C:/Apps/...` or as pnpm records it);
  - `dsh.profile.bundles` now contains `"dsh-aios-artifact-inspector"`.
- `pnpm` must be on `PATH`; otherwise the CLI prints `dsh: pnpm was not found; install pnpm and make it available on PATH.` (it was found at `C:\Users\jason\AppData\Roaming\npm\pnpm.ps1` at the time of writing, not invoked in this task).
- **Manual fallback** (if the CLI wrapper is unavailable): edit `home\profiles\aios-pilot\package.json` to add `"dsh-aios-artifact-inspector": "link:C:/Apps/ai-os-desktop-2027/pilot/dsh-aios-artifact-inspector"` under `dependencies` and `"dsh-aios-artifact-inspector"` under `dsh.profile.bundles`, then run `pnpm install` in `home\profiles\aios-pilot` (or `& $dsh plugin --profile aios-pilot install`). Existing pinned profiles use `link:C:/…` with forward slashes ([flowgate-dev package.json](C:/Users/jason/.dsh-pin-0.2.1/home/profiles/flowgate-dev/package.json)); the cheatsheet §7.1 shows the equivalent `pnpm add link:/path/to/dsh-flowgate` workflow ([L600-608](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)).

### 6.4 Step 3 — static spec check

```powershell
node research/aios-plugin-pilot/check-spec.mjs pilot/dsh-aios-artifact-inspector
```

Expected: `RESULT: PASS — … 0 failed`, exit 0. Any `FAIL` line names the violation; fix the plugin, not the checker.

### 6.5 Step 4 — composition check with `--dump-config`

```powershell
& $dsh --profile aios-pilot --dump-config *> dump-config.log
```

Expected: exit 0; stdout includes the inserted row `id: aios-artifact-inspector` and `name: dsh-aios-artifact-inspector` (under a comment naming the plugin bundle layer); stderr has **no** `skipping profile bundle` / incompatibility warning for the plugin. Notes:

- `--dump-config` composes the profile, prints the entry list grouped by source patch layer, and exits without booting ([app-boot README L71-73](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md); [cheatsheet §7.1 L609-610](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)).
- It does **not** import the plugin modules (cheatsheet §7.1 L609-612); it reports the **configured** composition. A plugin row denied by compatibility can still appear in the dump (its bundle contributes no rows; app-boot README L54), so do not treat dump-config alone as proof of compatibility/import. Absence of `skipping profile bundle` warnings plus Step 5 and Step 6 is the stronger evidence.
- A missing/unparsable/invalid config fails the dump (app-boot README L73). If the plugin's `Config` schema rejects `config: {}`, the row can be reported invalid; keep the row config valid or omit `config`.

### 6.6 Step 5 — import check with `--dump-config-schema`

```powershell
& $dsh --profile aios-pilot --dump-config-schema > dump-config-schema.json
```

**Verifier correction (2026-12-30): this command exits 1 on the pinned `web` template, even with no plugin installed.** A plugin-free baseline profile in a throwaway `DSH_HOME` produces the identical 4 warnings (`/115,/122,/123,/153`) + 4 errors (`/187`–`/190`, "unrecognized Loader tree carrier") from shipped `@deepseek-ai/dsh-agent-preset` rows and exit 1. The pilot plugin's own entry (`/191`) is reported `absent` with **0 diagnostics**, which per pinned `dsh-app-boot` (`collectConfigSchemas`) means `loader.import` succeeded and no `Config` schema is exported. Do not treat this baseline exit 1 as plugin failure. For a clean import assertion, use the dump's per-entry attribution (0 diagnostics at the plugin entry) and/or a direct profile-resolved import of `exports["."]` (verifier observed `name: dsh-aios-artifact-inspector | apply: function | inject: []`, exit 0). `--dump-config` (Step 4) and boot (Step 6) remain required; `--dump-config-schema` exit 0 is not a valid gate on this template.

### 6.7 Step 6 — boot the pinned runtime

```powershell
# Run non-blocking (managed background job, or Start-Process as below); redirect stdout/stderr to a log.
$log = Join-Path $env:TEMP 'aios-pilot-boot.log'
$proc = Start-Process -FilePath $dsh `
  -ArgumentList '--profile','aios-pilot','--no-open','--port','0' `
  -RedirectStandardOutput $log -RedirectStandardError "$log.err" -PassThru -WindowStyle Hidden
```

- `--no-open` suppresses the browser; `--port 0` lets the OS pick a free port ([dsh-web-app README L36-45](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-web-app/README.md); [startup.js L25](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-web-app/lib/startup.js): "`--port <port>` listen port; pass 0 to let the OS pick a free one"). The default port is 3080 if `--port` is omitted. (If using the `pwsh` tool's `run_in_background`, run `& $dsh --profile aios-pilot --no-open --port 0 *> $log` as that managed job and read the log; either way the process must not block the verification step.)
- Wait for the ready line. After startup prints: `dsh web: <authenticated URL>` — the root URL carries a fresh process token ([dsh-web-app README L41](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-web-app/README.md)). The line is printed after the Loader settles and `auditStartupEntries` runs ([dsh-web-app lib/index.js L156-170](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-web-app/lib/index.js)), so its appearance is the readiness signal; record the actual `http://127.0.0.1:<port>/?token=…` line internally, **redact the token before putting it in evidence**.
- If the process exits before the line, or no line appears within a bounded wait (e.g. 60-90 s), stop and record the exit code + tail of `boot.log` as a failure. Also inspect the log for plugin failure warnings: an optional entry whose `apply` throws is reported as a warning and the host keeps running ([app-boot README startup failure table](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/README.md#startup-and-reload-failures)), so **HTTP 200 alone does not prove `apply` succeeded**. The plugin should log nothing sensitive; a plugin-side apply marker log is optional evidence, not a contract requirement.
- `--host` defaults to loopback; only loopback is needed. Do not pass `--public-url` or non-loopback `--host`. No TLS flags.

### 6.8 Step 7 — HTTP check that can actually observe 200

The printed URL is a launch credential and is also a **one-time token exchange**, not a direct 200:

1. `GET <authenticatedUrl>` on `/` with the valid query token → **303** `Location: ./` + `Set-Cookie` (the signed session cookie). It does not return 200 itself ([dsh-client-connection lib/index.js `authorizeIndex` L458-480](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-client-connection/lib/index.js)).
2. Following that redirect to `./` (i.e. `/`) **with the cookie** lets `authorizeIndex` return true and the caller serves `index.html` → **200** ([L490-493](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-client-connection/lib/index.js)). A bare `/` with neither token nor cookie receives **401** (`writeUnauthorized`, L490-493, L571). A `/` request with a valid cookie and no token is also served the index (200). A token URL arriving with a valid cookie but an invalid token takes a 303-to-`./` branch without re-minting the cookie (L482-489).
3. Therefore follow the redirect **with a cookie jar**, e.g. on Windows:

```powershell
$url = '<the printed dsh web URL; keep the token out of committed evidence>'
curl.exe -sS -L --max-time 30 `
  -c "$env:TEMP\aios-pilot-cookies.txt" -b "$env:TEMP\aios-pilot-cookies.txt" `
  -o "$env:TEMP\aios-pilot-index.html" `
  -w "status=%{http_code} content_type=%{content_type} bytes=%{size_download}`n" `
  "$url"
```

Expected: `status=200 content_type=text/html… bytes=<n>` and `index.html` contains the Web shell (a `<title>` / root element / script tag). Record in evidence: the **redacted** URL (`http://127.0.0.1:<port>/?token=<redacted>`), the observed status, content-type, byte count, a small body marker, and the date/time. Do not copy the token or cookies into the repo or the evidence file. If only `303` or `401` is observed, report that status honestly (the exchange worked or the request was unauthenticated); do not label it "HTTP 200".

- This 200 proves the Web host is live and serving the shell. It does **not** prove the `/aios-artifacts` command is registered or works; that is covered by the plugin's unit tests, the import checks, and (if a live session is exercised) session evidence. Do not claim live command execution unless it was actually exercised.
- Stop the background process when done (kill the job/process tree; confirm the port is free). Leave only the `aios-pilot` profile and the evidence; never touch the other profiles.

---

## 7. Conformance checklist

### Manifest / package (`check-spec.mjs` covers all of these)

- [ ] `package.json` parses; `name` non-empty (`dsh-aios-artifact-inspector`); `version` SemVer; `type: "module"`.
- [ ] `engines.dsh` is a SemVer range including `0.2.1-rc.5`, bounded (recommended `>=0.2.1-rc.5 <0.3.0`). Not `workspace:`; not an open upper bound.
- [ ] `dsh.manifestVersion === 1`.
- [ ] `dsh.bundle.patch` is a non-empty string (or array) relative to the package root; every file exists.
- [ ] `main` present and target exists; `exports["."]` present and target exists; they resolve to the same host entry.
- [ ] `dsh.client` omitted (host-only). If present, it declares `platform` and a real `./client` bundle — not expected for this pilot.
- [ ] `files` includes the built output and `cordis.patch.yml` (for any future pack/publish; not enforced for `link:`).

### Bundle patch (`check-spec.mjs` covers rows/ids/names; uniqueness is composition-level)

- [ ] `cordis.patch.yml` is a non-empty top-level YAML sequence.
- [ ] Contains `- insert:` with a row whose `id` is non-empty and unique in the composed profile (suggested `aios-artifact-inspector`) and whose `name` is the package name (`dsh-aios-artifact-inspector`) or a path/file URL to the host entry.
- [ ] `config` (if any) is valid for the plugin's exported `Config`/default handling; `{}` or omitted is safest.

### Host entry (`check-spec.mjs` covers import + exports; behavior needs tests)

- [ ] The `main` target dynamically imports cleanly under the pinned runtime's Node; it imports only `node:*` builtins (or resolvable peers), not build-time dev dependencies.
- [ ] Exports `name` (non-empty string, preferably equal to `package.json.name`), `apply` (function), `inject` (absent or array of strings; use `[]` + `ctx.inject` for optional services).
- [ ] `apply` registers the command inside `ctx.inject(['commands'], …)` via `ctx.commands.register({ name: 'aios-artifacts', description, input?, handler })`; command name is lowercase without a leading slash; handler returns `{ kind: 'success', text }` or `{ kind: 'error', text }`; disposer is tied to the plugin fiber (`ctx.effect(() => dispose)` or equivalent).
- [ ] `apply` does not throw when optional services are absent and does not leak initialization errors into host boot.
- [ ] Command behavior is read-only and tested by the builder's unit tests (e.g. fixture ledger → expected text; empty/invalid input → error result; no file mutation).

### Isolated-profile verification (verifier-owned; record commands + outputs)

- [ ] New `aios-pilot` profile created on the pinned home from the `web` template; existing profiles and daily `~/.dsh` untouched (verify profile listing before/after).
- [ ] `dsh plugin --profile aios-pilot add -w link:<abs plugin dir>` exits 0 (without `-w` the pinned CLI fails `ERR_PNPM_ADDING_TO_ROOT`); `home\profiles\aios-pilot\package.json` shows the `link:` dependency and `dsh-aios-artifact-inspector` in `dsh.profile.bundles`.
- [ ] `node research/aios-plugin-pilot/check-spec.mjs pilot/dsh-aios-artifact-inspector` → `RESULT: PASS`, exit 0.
- [ ] `--profile aios-pilot --dump-config` exits 0, shows the insert row, and emits no plugin bundle-skip/compatibility warning.
- [ ] `--profile aios-pilot --dump-config-schema` attribution shows the plugin entry imported with **0 diagnostics** (its exit code is 1 on the pinned `web` template from pre-existing shipped preset rows, identical on a plugin-free baseline—not a plugin failure).
- [ ] Boot `--profile aios-pilot --no-open --port 0` prints the `dsh web: http://127.0.0.1:<port>/?token=…` line; no plugin-failure warning in the log; process stopped afterwards.
- [ ] HTTP check via cookie jar returns `200` with the Web shell; evidence records redacted URL, status, content-type, byte count, body marker, timestamp. If only 303/401 is observed, the report says so.
- [ ] Evidence is redacted (no launch token, cookies, or credentials written to the repo or chat).

---

## 8. Uncertainties, conflicts, and honesty notes

1. **`engines.dsh` enforcement (resolved in favour of the pinned runtime).** Cheatsheet §10-2 ([L774](C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dsh-plugin-api-cheatsheet.md)) says `engines.dsh` is not enforced, quoting the package-manifest README. The pinned `dsh-app-boot` launcher does evaluate it at composition boundaries (`evaluatePluginCompatibility`, `satisfies` with `includePrerelease: true`; README L52), skipping incompatible bundles and denying incompatible rows. **Use a valid bounded range that includes `0.2.1-rc.5`.** The manifest README's "compatibility is declarative" statement describes the types package alone, not the launcher.
2. **Not executed in this task:** profile creation, `dsh plugin add link:`, `--dump-config`, `--dump-config-schema`, boot, and HTTP were not run by Worker 1 (scope and isolation). The command sequences and expected outputs above are derived from the pinned code/docs and existing pinned profile manifests; the verifier must record actual exit codes, files, and HTTP results. In particular:
   - `--from-default-profile web --dump-config` creating the profile is inferred from `prepareProfile`/`initializeProfileFromDefault` ([profile-boot L216-230](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh/lib/profile-boot-C14i-8IN.js)); a manual profile fallback is in §6.2.
   - `dsh-pin.cmd --version` printing `0.2.1-rc.5` is inferred from commander's `--version` and the pinned CLI package version; not run here.
   - `dsh plugin add link:` was not run; pnpm network behaviour for a `link:` spec is expected to be local, but the verifier must confirm no registry access occurs (D-PILOT-06 allows loopback only).
3. **HTTP 200 is a token/cookie exchange.** A bare `GET /` is 401; the printed token URL returns 303 + `Set-Cookie`; the 200 arrives on the cookie-bearing request (`curl -L -c/-b`). The launch token is a credential: redact it in all evidence. The exact HTML marker is not verified here; record what the response actually contains.
4. **HTTP 200 ≠ plugin `apply` succeeded.** The pinned launcher logs a warning and continues when an *optional* entry's `apply` throws; the Web host can still return 200. Pair the boot with: no plugin failure warning in the boot log, `--dump-config-schema` exit 0, `--dump-config` showing the row, and the plugin's own unit tests. A live `/aios-artifacts` command execution is not proven by HTTP 200; claim it only if exercised.
5. **YAML reader scope.** `check-spec.mjs` parses the block/flow subset described in §3.2. A valid patch using anchors/aliases/tags/block scalars could trip the offline reader; keep the pilot patch plain. It checks for insert rows with `id`/`name`; it does not validate other patch entries, `!!js`, or the row `config`.
6. **SemVer reader scope.** The checker implements the common node-semver range forms (exact, comparators, `^`, `~`/`~>`, X-ranges, `*`, hyphen ranges, `||`, whitespace-AND) with `includePrerelease: true`. Unsupported/invalid syntax fails loudly (`invalid range …`), never silently passes. If a range is rejected that you believe is valid, use one of the supported forms (e.g. `>=0.2.1-rc.5 <0.3.0`).
7. **`peerDependencies` and admission.** If `engines.dsh` is present, the runtime ignores `peerDependencies` for admission (`unmetRequirements` returns after the `engines.dsh` branch, app-boot lib L279-289); if `engines.dsh` were absent, the runtime would fall back to peer ranges. The pilot contract and checker require `engines.dsh` regardless. A host-only plugin with no `@deepseek-ai/*` imports does not need peers.
8. **`dsh.client` present without `./client`.** The client module graph throws for a package that declares `dsh.client` but exports no `./client` bundle ([client-modules lib L738](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-client-modules/lib/index.js)). Omit `dsh.client` for the host-only plugin.
9. **Other Cordis plugin shapes.** The Cordis tutorial accepts a Service subclass/object plugin; the pilot contract and this checker require `name` + `apply` (named, or a default object with both). If the builder chose another Cordis shape, that is a contract deviation to fix in the plugin, not a checker bug.
10. **`files` and packing.** `files` is not checked and a `link:` install points at the directory, so it does not affect the pilot boot; it does affect any future `npm pack`/tarball installation (the pinned `aios-base` profile uses a FlowGate `.tgz`; the pilot uses `link:` by decision D-PILOT-06).
11. **FlowGate's own extra fields** (`engines.node`, `peerDependencies`, `dsh.client`, presets, `Config`, tools/guards) are allowed but not required; the reference run passing does not mean the pilot plugin should copy them. The pilot's conformance target is the contract in §1-§4 and the checklist in §7.

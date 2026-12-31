# dsh-aios-artifact-inspector

Pilot **host-only**, **read-only** DeepSeek Harness (DSH) plugin for the pinned
`0.2.1-rc.5` runtime. It adds one human command, `/aios-artifacts`, that prints a compact
summary of the local AIOS container artifact ledger:

```
AIOS container artifacts (read-only): C:\Users\<user>\.dsh\aios\container-artifacts.jsonl
2 revision(s), 1 container(s); latest revision per container:
- cnt_ac9da952e2f2 r2 | stage S1:active | gate G1:in-progress | role repo-container (candidate) | digest a1b2c3d4
```

The plugin does not write, does not use the network, needs no build step, and imports only
Node builtins (`node:fs`, `node:os`, `node:path`). It is a pilot artifact, not a supported
product surface.

## What it does

- Reads the ledger file as JSONL, one `aios.container-artifact/1` revision per line (the
  schema written by this repository's `lib/container-artifact.js` /
  `scripts/container-artifact.mjs record`).
- Summarizes: revision count, container count, and the latest revision per container
  (`containerId rN | stage stage:status | gate id:status | role shape (confidence) | digest <first 8 hex>`).
  At most 20 containers are listed; the remainder is reported as a count.
- Malformed lines (invalid JSON, not a JSON object, missing `containerId`, missing/invalid
  `revision`) are skipped and reported with line number and reason; at most 3 details are
  shown, with `+N more` for the rest. Valid lines are still summarized.
- **Never throws out of the command handler and always returns `{ kind: 'success', text }`.**
  A missing ledger, an empty ledger, an all-malformed ledger, or an unreadable path all
  produce a clear success text instead of an error result.
- **Read-only:** it never creates, repairs, or rewrites the ledger or its directory, and
  does not verify digests or the `previousDigest` chain (use
  `scripts/container-artifact.mjs verify` for chain verification).

## Ledger path resolution

At each command invocation, the ledger path is resolved in this order:

1. non-empty `config.artifactFile` (plugin config, captured when `apply` runs);
2. non-empty environment variable `AIOS_CONTAINER_ARTIFACTS`;
3. `path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'aios', 'container-artifacts.jsonl')`.

Values are trimmed; empty or whitespace-only values are ignored. The chosen path is resolved
to an absolute path against the current working directory. `DSH_HOME` is read from the
process environment at invocation time.

To override the path in an isolated profile, replace the row config in the profile's
`cordis.patch.yml` (a patch `config` replaces that row's whole config):

```yaml
- id: aios-artifact-inspector
  config:
    artifactFile: C:/path/to/container-artifacts.jsonl
```

## Package layout and pinned contract mapping

Contract baseline: DeepSeek Harness `0.2.1-rc.5`; see the pinned FlowGate cheatsheet
`docs/impl/dsh-plugin-api-cheatsheet.md` sections 0, 2, 3, 4 and 5, and the pinned
`dsh-flowgate` / official package examples.

| File | Role | Pinned contract |
|---|---|---|
| `package.json` | package manifest | cheatsheet §2: `type: module`, `main`/`exports["."]` = host entry, `files`, `engines`, `dsh.manifestVersion: 1`, `dsh.bundle.patch`; **no** host-entry field in `dsh` and no `dsh.client` |
| `cordis.patch.yml` | bundle patch | cheatsheet §3.2: top-level YAML array with one `insert` row (`id: aios-artifact-inspector`, `name: dsh-aios-artifact-inspector`, `config: {}`) |
| `lib/index.js` | host entry (plain ESM JS) | cheatsheet §4.1: `export const name`, `export const inject = []`, `export function apply(ctx, config = {})`; cheatsheet §5.1: `ctx.commands.register({ name, description, handler })`, handler returns `{ kind, text }` |
| `test/plugin.test.mjs` | `node:test` suite | manifest/range, patch row, ESM-only entry, fake-ctx registration and cleanup, handler/summarizer cases |

Manifest specifics:

- `name: dsh-aios-artifact-inspector`, `version: 0.1.0`, `private: true`, `type: module`.
- `main: "./lib/index.js"`, `exports["."]: "./lib/index.js"`, `exports["./package.json"]: "./package.json"`.
- `files: ["lib", "cordis.patch.yml", "README.md"]`.
- `engines.node: "^22.19.0 || >=24.0.0"`, `engines.dsh: ">=0.2.1-rc.5 <0.3.0"`.
  With the pinned runtime's `semver` binary this range includes `0.2.1-rc.5` and `0.2.1`
  and excludes `0.2.1-rc.4` and `0.3.0`; the pinned runtime reports `0.2.1-rc.5` for
  `dsh --version`.
- No `dependencies`, no `peerDependencies`, no `dsh.client`: the plugin imports no host
  packages and relies only on the optional injected `commands` service at runtime.

Registration shape in `lib/index.js`:

- `inject` is `[]` (hard dependencies: none). `apply` mounts the command through
  `ctx.inject(['commands'], (scoped) => ...)`, so the callback runs only when the
  `commands` service exists; the host stays healthy when it does not.
- Inside the callback the command is registered with `commands.register({ name: 'aios-artifacts', description, handler })`
  (`input` and `recordInput` are omitted, using the API's optional/default behaviour; the
  command takes no arguments and ignores `rawInput`).
- Cleanup follows the pinned `dsh-session-log-export` pattern:
  `scoped.effect(() => dispose, 'dsh-aios-artifact-inspector: /aios-artifacts')` where
  `dispose` is the function returned by `commands.register`. If the scope has no `effect`,
  the register disposer is returned from the inject callback, which Cordis accepts as the
  effect body of a plugin startup (`cordis/src/fiber.ts` "Effect body result accepted by
  `ctx.effect()` and plugin startup").
- All optional mounting/registration is wrapped in `try/catch`; `apply` never throws.
- The service is resolved as `scoped.commands` (or `scoped.get('commands')`, the FlowGate
  form). A defensive fallback registers directly only when `ctx.inject` is absent and a
  `commands` service is already present.
- No `Config` schema is exported (that needs a schemastery-style dependency that is not
  guaranteed present); config is read defensively.

## Install / link and verify in an isolated profile

> **Not run by the builder.** The builder only ran `node --test` and read pinned sources;
> a separate verifier worker owns real install/boot evidence. The commands below are the
> expected flow derived from cheatsheet §7.1 and the pinned `@deepseek-ai/dsh` README.
> Use an **isolated `DSH_HOME`** and never point these at the daily `~/.dsh` profile.

```powershell
$DSH_RUNTIME = 'C:\Users\jason\.dsh-pin-0.2.1\runtime'
$DSH        = Join-Path $DSH_RUNTIME 'node_modules\@deepseek-ai\dsh\lib\bin.js'
$PLUGIN     = 'C:\Apps\ai-os-desktop-2027\pilot\dsh-aios-artifact-inspector'
$env:DSH_HOME = Join-Path $env:TEMP 'dsh-aios-inspector-home'   # isolated; never the daily home

# Optional: point the command at a fixture ledger; otherwise it reads
# $env:DSH_HOME\aios\container-artifacts.jsonl (absent until you create one).
# $env:AIOS_CONTAINER_ARTIFACTS = Join-Path $env:TEMP 'aios-fixture.jsonl'

# 1. Initialize a fresh isolated profile from the shipped web template (prints help, no server).
node $DSH --profile aios-inspector --from-default-profile web --help

# 2. Link the plugin into that profile.
node $DSH plugin --profile aios-inspector add -w "link:$PLUGIN"

# 3. Enable its bundle patch: edit $env:DSH_HOME\profiles\aios-inspector\package.json and
#    append "dsh-aios-artifact-inspector" to dsh.profile.bundles, keeping existing bundles
#    in order, e.g.
#    ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-aios-artifact-inspector"]

# 4. Composition check (no boot): expect the inserted row id "aios-artifact-inspector"
#    with name resolved to the package / a file URL.
node $DSH --profile aios-inspector --dump-config

# 5. Import + schema-dump check: imports every composed module (trusted profiles only).
#    Exit code 0 is expected. The row's config schema may be reported as unknown because
#    this plugin exports no Config schema (cheatsheet §4.1 calls that acceptable).
node $DSH --profile aios-inspector --dump-config-schema

# 6. Boot the interactive profile and run /aios-artifacts in the composer.
node $DSH --profile aios-inspector
```

Alternative to steps 3–4: skip the bundle list and insert the row directly in the profile's
own `cordis.patch.yml` (a profile patch layer applies after bundle layers). Use **one**
route, not both, or the row / command name is registered twice:

```yaml
- insert:
    - id: aios-artifact-inspector
      name: dsh-aios-artifact-inspector   # resolved from the profile's node_modules after step 2
```

Expected evidence when the verifier boots the isolated web profile:

- `--dump-config` lists the inserted `aios-artifact-inspector` row.
- `--dump-config-schema` attribution shows this plugin's entry imported with **0 diagnostics**. On the pinned `web` template the command itself exits 1 from pre-existing shipped `@deepseek-ai/dsh-agent-preset` rows (identical on a plugin-free baseline); with `-w`, `dsh plugin add` is required or pnpm fails `ERR_PNPM_ADDING_TO_ROOT`.
- `/aios-artifacts` is listed and, when run, returns the summary text described above. A
  missing ledger returns the success message "No container artifact ledger found at this
  path..."; set `AIOS_CONTAINER_ARTIFACTS` or `artifactFile` to summarize a fixture.
- The default ledger read under an isolated `DSH_HOME` is
  `$env:DSH_HOME\aios\container-artifacts.jsonl`, which does not exist until created; the
  plugin never creates it.

## Tests

Run from this directory:

```powershell
cd pilot\dsh-aios-artifact-inspector
node --test test/plugin.test.mjs
```

Covered by `test/plugin.test.mjs` (Node v24.6.0 was used for the recorded run):

- manifest fields, `files` entries, no dependencies/peerDependencies, host-only (no
  `dsh.client`), and that `engines.dsh` includes `0.2.1-rc.5` / `0.2.1` and excludes
  `0.2.1-rc.4` / `0.3.0`;
- `cordis.patch.yml` is a top-level `insert` row with the pinned id/name/config shape;
- `lib/index.js` is plain ESM importing only `node:fs`, `node:os`, `node:path`, and
  contains no write/network/child-process calls;
- import exports `name` (equals the package name), `inject` (`[]`) and `apply` (function);
- `apply` with a fake `ctx` implementing the documented `ctx.inject` / `ctx.effect` /
  `commands.register` callbacks injects `['commands']`, registers `aios-artifacts`, and the
  effect disposer (or, without `ctx.effect`, the inject callback's returned disposer)
  removes the registration;
- `apply` stays healthy when `commands` is unavailable, when `register` throws, when
  `ctx.inject` throws, or with an empty/undefined context;
- handler with a temp fixture ledger (2 revisions, 1 container) returns the exact 3-line
  summary with the latest revision, stage/status, gate id/status, role and 8-char digest
  prefix; the ledger and its directory are unchanged afterwards;
- `latestRevisions` picks the highest revision per container (even when lines are out of
  order) and sorts by container id; multiple containers are summarized;
- missing ledger: success text, and neither the file nor its parent directory is created;
- malformed lines: invalid JSON, non-object JSON, missing revision, missing `containerId`
  are counted, reported with line numbers (capped at 3 details + `+N more`), skipped, and
  valid revisions are still summarized; empty and all-malformed ledgers return success
  text; a directory used as the ledger path returns success text ("Could not read ...");
- path resolution order (config > `AIOS_CONTAINER_ARTIFACTS` > `DSH_HOME` > `homedir/.dsh`),
  whitespace/empty overrides ignored, relative values resolved to absolute paths; handler
  reads the `DSH_HOME` default and the environment override without config.

Optional in-process probe against the pinned Cordis runtime (dev aid, not part of the
shipped `files`; it creates only a temp fixture under `os.tmpdir()` and removes it):

```powershell
node scripts\probe-cordis.mjs
# Override the pinned runtime location if needed:
#   $env:DSH_PIN_ROOT = 'C:\Users\jason\.dsh-pin-0.2.1'
#   $env:DSH_CORDIS_ENTRY = 'C:\...\@deepseek-ai\cordis\lib\index.js'
```

It asserts: (A) with a `commands` service already present, `apply` registers
`aios-artifacts`, config reaches the handler, the summary is correct, a duplicate plugin
load in the same scope is absorbed and leaves the first registration intact, and disposing
the fiber removes the command; (B) when `commands` appears only after the plugin loads, the
inject callback registers then and dispose removes it; (C) with no `commands` service the
plugin loads and disposes cleanly. Expected final line: `PASS: pinned Cordis in-process
probe ...`.

## Tested contract (what was actually exercised)

- `node --version` = `v24.6.0`; `node --test test/plugin.test.mjs` passes locally (15/15;
  see the task report for the captured output).
- Pinned runtime `dsh --version` = `0.2.1-rc.5`; pinned `semver` reports the declared
  `engines.dsh` range includes `0.2.1-rc.5` and `0.2.1`, excludes `0.2.1-rc.4` and `0.3.0`.
- Pinned `@deepseek-ai/dsh-app-boot` helpers imported read-only from the pinned runtime:
  `getDshRuntimeVersion()` → `0.2.1-rc.5`; `evaluatePluginCompatibility(package.json)` →
  `undefined` (all DSH requirements met, no exemption needed);
  `bundlePatchFiles(pkg.dsh.bundle)` → `['./cordis.patch.yml']`;
  `bundlePatchPaths(pluginDir, pkg.dsh.bundle)` → the absolute `cordis.patch.yml` path.
- `cordis.patch.yml` parsed with the pinned runtime's `yaml` package →
  `[{"insert":[{"id":"aios-artifact-inspector","name":"dsh-aios-artifact-inspector","config":{}}]}]`.
- A read-only smoke run of the summarizer against the local ledger (path passed as
  `config.artifactFile`, no writes) returned `kind: 'success'` and the expected 3-line
  summary shape; the ledger is appended by other tooling, so its counts are not pinned here.
- `lib/index.js` is imported as a real ESM module in Node and exercised against a fake
  Cordis context in `node:test`, **and** against the pinned `@deepseek-ai/cordis` 4.0.5
  runtime in-process with `node scripts/probe-cordis.mjs` (optional dev script, not
  shipped): optional inject registers when `commands` exists or appears later, config
  reaches `apply`, the handler summarizes a temp fixture, a duplicate load is absorbed
  without breaking the host, and fiber disposal unregisters the command. **The builder did
  not boot the full DSH app/profile, load the plugin through the Cordis Loader, or install
  anything into a profile**; those steps belong to the verifier worker.
- Pinned sources consulted: the FlowGate cheatsheet; pinned `dsh-flowgate` `package.json`,
  `src/host/index.ts`, `src/host/commands/index.ts`; pinned runtime
  `@deepseek-ai/dsh-commands` README + `lib/index.js`, `@deepseek-ai/dsh-command-compact`
  and `@deepseek-ai/dsh-plan-mode` / `dsh-session-log-export` registration patterns,
  `@deepseek-ai/cordis/src/fiber.ts` / `registry.ts`, `@deepseek-ai/dsh` and
  `@deepseek-ai/dsh-app-boot` READMEs.

## Limitations and contract uncertainties

- **Pilot, host-only, read-only.** No client entry, no tools, no projections, no session
  events, no network, no secrets. Not a supported product surface.
- **Full DSH host behaviour is not yet verified here.** Registration/cleanup is confirmed
  against the pinned Cordis 4.0.5 runtime in-process (`scripts/probe-cordis.mjs`), but that
  probe has no Cordis Loader, no profile composition/admission, and no real human-command
  adapter/UI. Only a real boot (verifier worker) can confirm that `/aios-artifacts` appears
  and runs in the composed profile. The fallback of returning the disposer from the inject
  callback relies on Cordis's documented effect-body contract; the probe exercises the
  preferred `ctx.effect` path, so the fallback is covered only by the fake-ctx test.
- **`engines.dsh` enforcement is documented inconsistently.** Cheatsheet §10 says
  installers/loaders do not enforce `engines.dsh`; the pinned `@deepseek-ai/dsh` and
  `dsh-app-boot` READMEs say profile startup/installation do enforce it (and deny
  incompatible rows). The pinned `evaluatePluginCompatibility` helper accepts this manifest
  at runtime `0.2.1-rc.5` (`undefined` = all requirements met), and the pinned `semver`
  binary agrees; whether a real profile admits the bundle at composition/boot is left to
  the verifier's install/boot.
- **No `Config` schema export.** `--dump-config-schema` may report the row's config schema
  as unknown; the cheatsheet calls that acceptable. `config.artifactFile` is read
  defensively and not validated by the Loader.
- **Ledger schema is local, not a DSH contract.** `aios.container-artifact/1` is defined by
  this repository's `lib/container-artifact.js`. The summary tolerates missing optional
  fields with placeholders (`stage`/`stageStatus` → `unknown`, missing gate id → `none`,
  missing digest → `n/a`); it accepts numeric-string revisions; it treats records without a
  `containerId` or positive finite `revision` as malformed. It does not verify digests or
  the chain.
- **Command availability depends on the adapter.** Per `dsh-commands`, the `commands`
  service is provided by interactive adapters (CLI/Web); UI-less `headless` / ACP / SDK
  profiles have no command surface. In those profiles the plugin activates but registers
  nothing (by design) and the host remains healthy.
- **Home resolution.** The fallback matches `@deepseek-ai/dsh-home-paths`' chain
  (`$DSH_HOME`, else `~/.dsh`, blank values ignored) and the task's documented resolution
  order. It does not import that package and so cannot see an embedder-supplied explicit
  configured home path or any DSH-specific home override beyond `DSH_HOME`; point
  `config.artifactFile` or `AIOS_CONTAINER_ARTIFACTS` at the ledger if the home differs.
- **Duplicate name.** If another plugin registers `aios-artifacts` in the same scope, the
  registration throws; the plugin catches it, so `/aios-artifacts` is simply absent rather
  than breaking startup.
- **Not verified:** HMR/reload of the link-installed package, uninstall/cleanup inside a
  real host, `link:` install behaviour on this machine, argument handling (the command
  ignores `rawInput`), and display of Windows paths in the web UI.

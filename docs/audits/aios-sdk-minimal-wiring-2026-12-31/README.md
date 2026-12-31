# AI OS sdk-minimal wiring — dedicated isolated `DSH_HOME` (2026-12-31)

**FlowGate note:** this daily desktop session has no FlowGate `flow_*` tools registered (FlowGate is installed on the separate pinned `aios-base` host). No `.flowgate/**` or budget surface was read, edited or touched. This record and the new files are the only repository changes; other agents' working-tree changes were left unstaged.

**Owner request:** "yes I want it wired in" — after confirming `@deepseek-ai/dsh-sdk-minimal` was bundled in the installed Desktop DSH 0.4.0-rc.1 but enabled in no profile.
**Board:** P-22 · G-215 (AI OS harness runtime wiring) · T-920.
**Status:** wired and verified at the handshake level; live model turn **not** verified (see §5). Owner may accept in the Watchdog UI (review artifact recorded by lead) and move T-920 to done.

## 1. What was wired

| Location | What it is |
|---|---|
| `C:\Users\jason\.dsh-sdk-minimal\` | Dedicated, isolated `DSH_HOME` for sdk-minimal only (never the daily desktop `~/.dsh` home). |
| `C:\Users\jason\.dsh-sdk-minimal\profiles\sdk-minimal\` | Profile **materialized by the installed `dsh` CLI** from the shipped template: `dsh.profile.bundles = ["@deepseek-ai/dsh-sdk-minimal"]`, `dependencies: {}`, empty `cordis.patch.yml` user layer. |
| `C:\Users\jason\.dsh-sdk-minimal\workspace\` | Empty, disposable agent workspace; the launcher sets the process cwd here. |
| `C:\Users\jason\.dsh-sdk-minimal\dsh-sdk-minimal.cmd` | Launcher: sets `DSH_HOME` to its own directory (normalized, no trailing `\`), cwd to `workspace\` (overridable via `DSH_SDK_WORKSPACE`), then runs the installed `dsh` CLI with `--profile sdk-minimal %*`. `dsh` binary overridable via `DSH_SDK_DSH_BIN`. No credential is stored or printed. |
| `C:\Users\jason\.dsh-sdk-minimal\README.md` | Operator README: launch, credentials, env overrides, SDK usage, safety, verify/reset, boundaries. |

`sdk-minimal` is a **standalone shipped profile**, not a plugin and not composable into `dsh-base`/Web. It therefore was **not** added to the daily `desktop` profile or to `aios-base`; it runs in its own home.

## 2. Why this is the supported mechanism (pinned 0.4.0-rc.1 source)

- `packages/util/official-bundles/src/bundles.ts` — `PROFILE_TEMPLATES['sdk-minimal'] = { bundles: ['@deepseek-ai/dsh-sdk-minimal'] }`; comment: "shipped profile templates auto-initialized on first use".
- `packages/boot/app-boot/src/profile.ts` — `loadProfile()`: when `profiles/<name>/package.json` is absent and `<name>` is a template key, it calls `initProfile(dir, template.bundles)`; `prepareProfile()` then writes the empty root `cordis.yml`.
- `apps/cli/src/profile-boot.ts` — `--from-default-profile <name>` only replaces a **custom-named** profile with a fresh copy of a shipped template (a shipped profile name is reserved and rejected as a target). It is not needed here: the shipped profile name `sdk-minimal` auto-initializes directly.
- `docs/cli-help.md` — `dsh --profile sdk-minimal` "Serve DeepSeek Harness SDK clients over stdio JSON-RPC"; `packages/bundle/sdk-minimal/README.md` — explicit `DSH_HOME`, disposable workspace, `DEEPSEEK_API_KEY`, model from the SDK `initialize` request, danger-full-access shell policy.

Materialized profile names the installed CLI's version: the `dsh.cmd` under
`C:\Users\jason\AppData\Local\Programs\DeepSeek Harness\resources\runtime\cli\bin\` reported `0.4.0-rc.1`.

## 3. Evidence (all in this folder)

| File | What it shows |
|---|---|
| [`evidence/profile.package.json`](evidence/profile.package.json) | Materialized manifest: only `@deepseek-ai/dsh-sdk-minimal`; sha256 `73c08962…10ed93`. |
| [`evidence/dump-default-config.txt`](evidence/dump-default-config.txt) | `dsh --profile sdk-minimal --dump-default-config` output, exit 0, sha256 `84968de6…6a71b`. |
| [`evidence/dump-config.txt`](evidence/dump-config.txt) | `--dump-config` (with user layer) output — byte-identical to the default dump (empty patch layer). |
| [`evidence/launcher-help.txt`](evidence/launcher-help.txt) | `dsh-sdk-minimal.cmd --help` → `Usage: dsh --profile sdk-minimal [options] ... exit 0`, proving launcher flag pass-through. |
| [`evidence/handshake.json`](evidence/handshake.json) | Real stdio JSON-RPC handshake result: verdict `pass`. |
| [`evidence/verify-home.txt`](evidence/verify-home.txt) | Home tree, composed ids/packages, exclusion checks, launcher/README/profile hashes, untouched-scope checks. |
| [`evidence/launcher.cmd`](evidence/launcher.cmd) | Copy of the delivered launcher (sha256 `ed2782ae…4acb8`; home README sha256 `3cfbf4b1…e5cbe`). |
| [`sdk-minimal-smoke.mjs`](sdk-minimal-smoke.mjs) | Reproducible smoke client: spawns the launcher, performs `initialize` → `shutdown`, sends no prompt, prints JSON, writes the evidence file. |

### Composed tree (verification)

- **39 entry ids**, **38 distinct package names**, all from the `dsh-sdk-minimal` stack (`sdk-app-startup`, `sdk-jsonrpc-server`, `deepseek-auth`, `llm-deepseek`, `filesystem`, `tool-fs`, `working-directory(-context)`, `compaction-basic`, `image-offload`, `sandbox-policy`, `terminal-*`, `persistent-pwsh`, `mcp-resources`, `agent(-loop)`, `sessions`/`session-data-persisted`, `session-checkpoint-policy`, …).
- Exclusion checks over the composed package names: `dsh-base` **absent**, `dsh-web-app` **absent**, `settings` absent, `telemetry` absent, `managed-credentials` absent, `skills` absent, `subagent` absent, `text-file` absent, `workspace-instructions` absent.
- Note: `@deepseek-ai/dsh-jobs-local` appears as the local jobs *service* dependency; the README's "excludes jobs" refers to the model-facing jobs feature/tools/controls, which are not in the tree. Only the platform-appropriate persistent shell rows are enabled (bash rows present but disabled on Windows; `persistent-pwsh` active).

### Real stdio handshake (not just a config dump)

`node docs\audits\aios-sdk-minimal-wiring-2026-12-31\sdk-minimal-smoke.mjs --home "C:\Users\jason\.dsh-sdk-minimal"`

- Spawned the delivered `dsh-sdk-minimal.cmd` (launcher sets its own `DSH_HOME`; the harness also passes `DSH_HOME=<home>` in the child env) with the runtime over stdio pipes.
- `initialize` params: `{ cwd: <home>\workspace, provider: "deepseek-official", model: "deepseek-v4-flash" }` → result `{ serverInfo: { name: "deepseek-harness-sdk-runtime", version: "0.0.1" } }` in **1,374 ms**.
- `shutdown` → result `{}`; stdin closed; process exited **code 0**, signal null.
- **0** non-JSON stdout lines (clean framing), **0** stderr lines.
- No prompt was sent; `apiKeyPresentInWriterEnv: false`.

## 4. Use

```bat
set "DEEPSEEK_API_KEY=<owner-supplied key in the launching environment>"
C:\Users\jason\.dsh-sdk-minimal\dsh-sdk-minimal.cmd
```

It serves one SDK runtime over stdio JSON-RPC until the client disconnects — it is not an interactive chat CLI. An SDK client passes `dsh_home=C:\Users\jason\.dsh-sdk-minimal`, `profile="sdk-minimal"`, and a disposable `cwd`; the model comes from the client's `initialize` request. See the home `README.md` for the Python SDK snippet and env overrides (`DSH_CONTEXT_WINDOW`, `DSH_SYSTEM_PROMPT`, `DSH_SDK_WORKSPACE`, `DSH_SDK_DSH_BIN`).

**Safety:** the sdk-minimal shell policy is `danger-full-access` (persistent PowerShell, 300 s timeout). Use only the disposable `workspace\` (or another isolated directory); never point it at personal or production data. No Web UI, settings, managed credentials, skills or subagents exist in this profile by design.

## 5. Verified vs not verified (honest boundary)

**Verified**
1. The installed 0.4.0-rc.1 CLI auto-materialized `profiles\sdk-minimal` from the shipped template under the dedicated home.
2. `--dump-default-config` and `--dump-config` both exit 0; 39 entries from the sdk-minimal stack only; exclusions absent; no base/Web/settings/telemetry/credentials/skills/subagent rows.
3. The delivered launcher runs, passes `--help` through, and serves real newline-delimited JSON-RPC 2.0 over stdio: `initialize` returned the expected `serverInfo`, `shutdown` returned `{}`, the process exited 0 with clean stdout/stderr framing.
4. The wiring did not alter the daily desktop profile (`sdk-minimal` absent under `~/.dsh/profiles`; desktop `package.json` lastWrite 2026-12-30T15:39:38 and `cordis.patch.yml` lastWrite 2026-12-29T21:55:34 predate this work), the pinned 0.2.1 home (no sdk-minimal profile; profiles remain `aios-base, aios-pilot, flowgate-dev, flowgate-dogfood`), `127.0.0.1:56880`, `.flowgate/**`, or budgets.

**Not verified**
1. **A live model turn/prompt.** `DEEPSEEK_API_KEY` is not present in the wiring session's environment, and no credential was written to the home. The adapter route resolves at `initialize` without a key, but a prompt would require one; the prompt path is therefore untested here. The owner supplies the key in the launching environment (or an SDK `api_key` override) at run time.
2. **The Python or TypeScript SDK client.** `deepseek_harness` is not installed in the bundled runtime Python on this machine; the handshake was performed with a raw Node stdio client against the same wire protocol. The Python/TS SDK packages were not exercised.
3. **MCP servers.** None configured (resources are mounted once; with no server configured the default tools remain `pwsh` + `read_image`). Adding MCP client entries was not requested.
4. **A real agent task / shell execution.** The persistent PowerShell shell was not exercised by this handshake (no session was created; no `sessions\` or `attachments\` directory appeared).

## 6. Incident disclosed: stray profile during provisioning

The first provisioning command used `$home` as a PowerShell variable name; `$HOME` is read-only, the assignment silently failed, and the CLI was therefore invoked with `DSH_HOME=C:\Users\jason` for two dump commands. That created a stray `C:\Users\jason\profiles\sdk-minimal\` (four template files: `package.json`, `cordis.yml`, `cordis.patch.yml`, `pnpm-workspace.yaml`). It was detected immediately, inspected, and removed together with the then-empty `C:\Users\jason\profiles\` parent; `Test-Path C:\Users\jason\profiles` is `false` (recorded in `evidence/verify-home.txt`). The intended home was then created with a safe variable name (`$dshHome`) and materialized correctly. No session data, credentials, or other files were written to `C:\Users\jason`.

## 7. Reset / repeat

- **Repeat verification:** `node docs\audits\aios-sdk-minimal-wiring-2026-12-31\sdk-minimal-smoke.mjs --home "C:\Users\jason\.dsh-sdk-minimal"` (exit 0 = pass).
- **Reset the home:** delete `C:\Users\jason\.dsh-sdk-minimal` (also removes sessions and the user patch), then run the installed `dsh --profile sdk-minimal --dump-default-config` with `DSH_HOME` pointing there; the template re-materializes the profile. Recreate the launcher/README from `evidence/launcher.cmd` and the delivered doc if needed (the README is not copied into evidence — it lives in the home and this record summarises it).

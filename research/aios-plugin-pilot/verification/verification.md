# AI OS plugin pilot — independent verification of `dsh-aios-artifact-inspector` on pinned DSH 0.2.1-rc.5

- **Task:** shared team task `task-9`, Worker 3 (`verifier-worker`). Write scope: `research/aios-plugin-pilot/verification/` only.
- **Authority / scope:** [pilot decision record](../../../docs/decisions/2026-12-30-superadmin-worker-plugin-pilot.md) D-PILOT-01, D-PILOT-04, D-PILOT-05, D-PILOT-06, D-PILOT-08.
- **Verification window (UTC):** 2026-12-31T05:08Z – 2026-12-31T05:13Z (2026-12-30 evening, America/Los_Angeles). Report written 2026-12-31T05:12Z.
- **Target runtime:** pinned DSH `0.2.1-rc.5`; pinned home `C:\Users\jason\.dsh-pin-0.2.1\home` (`DSH_HOME`); runtime bin `C:\Users\jason\.dsh-pin-0.2.1\runtime\node_modules\@deepseek-ai\dsh\lib\bin.js`.
- **Artifacts under test:** `pilot/dsh-aios-artifact-inspector` (package `dsh-aios-artifact-inspector` @ `0.1.0`); checker `research/aios-plugin-pilot/check-spec.mjs`.
- **Evidence:** every quoted output is persisted under [evidence/](../../../docs/audits/aios-plugin-pilot-verification/); SHA-256 of the reviewed plugin/spec artifacts is in [evidence/artifact-sha256.txt](../../../docs/audits/aios-plugin-pilot-verification/artifact-sha256.txt). No repository file outside this `verification/` directory was edited by Worker 3; the only out-of-repo writes were the new isolated `aios-pilot` profile on the pinned home and temp files that were removed. The launch token and cookies appear **only** as `<redacted>`; raw logs/cookie jar/HTML lived in `%TEMP%` and were deleted.

## Verdict

**PASS for the plugin on every plugin-attributable requirement.** One expectation in the Worker 1 brief did **not** hold as written: `--dump-config-schema` exits **1**, not 0, because of 4 pre-existing diagnostics from shipped `@deepseek-ai/dsh-agent-preset` rows; a plugin-free baseline profile in a throwaway `DSH_HOME` produces the **identical** 4 warnings + 4 errors and exit 1. Our plugin's entry (`/191`, `aios-artifact-inspector`) imports under real profile resolution with **no** diagnostic. Details and attribution in §6 and §"Contract deviations".

| # | Claim / required check | Expected | Observed | Verdict |
|---|---|---|---|---|
| 1 | Static contract checker | `RESULT: PASS`, exit 0 | 18 passed, 0 failed, 0 warnings, exit 0 | **PASS** |
| 2 | Plugin unit tests | all pass, exit 0 | 15 tests, 15 pass, 0 fail, 0 skipped, exit 0 | **PASS** |
| 2b | Pinned Cordis in-process probe (re-run of Worker 2 claim) | PASS, exit 0 | A/B/C + duplicate-load checks pass, exit 0 | **PASS** |
| 3 | `node --check lib/index.js` | exit 0 | exit 0, no output | **PASS** |
| 4 | Create isolated `aios-pilot` profile from `web` template | exit 0; bundles `[dsh-base, dsh-web-app]` | exit 0, no stderr; exactly that manifest created | **PASS** |
| 5 | `plugin --profile aios-pilot add link:<abs plugin>` | exit 0; `link:` dep + bundle entry | **without `-w`: exit 1** (`ERR_PNPM_ADDING_TO_ROOT`); **with `-w`: exit 0**, dep `link:C:/Apps/...` + bundle appended | **PASS with command caveat** (see §5) |
| 6a | `--dump-config` | exit 0; row present; no skip/compat warning | exit 0, stderr empty; layer `# == dsh-aios-artifact-inspector`, row `id: aios-artifact-inspector` / `name: dsh-aios-artifact-inspector`; no warning/skip lines | **PASS** |
| 6b | `--dump-config-schema` | brief expected exit 0 | **exit 1**: 4 warnings + 4 errors at `/187`–`/190` from shipped `@deepseek-ai/dsh-agent-preset` rows; baseline without plugin is **identical**; plugin entry `/191` imported with 0 diagnostics | **Expectation NOT MET as written; pre-existing, not plugin-attributable. Plugin-attributable part PASS** |
| 7 | Boot `--no-open --port 0` + HTTP check | ready line; authenticated GET 200; shell served; stop server | ready in ~4.6 s on `127.0.0.1:59085`; bare `/` → 401; token URL with cookie jar → **200** `text/html; charset=utf-8`, 37,907 bytes, 1 redirect, title `DeepSeek Harness`; boot stdout = ready line only, stderr empty; PID tree stopped, port closed | **PASS** |
| 8 | Isolation, redaction, cleanup | other profiles/FlowGate/daily untouched; no token in evidence; log cleaned | other profiles byte-identical; FlowGate `56880` pid 111448 still listening; only `aios-pilot` added; only `token=<redacted>`; temp secret files removed | **PASS** |

---

## 1. Static contract check (pass)

Run from repo root `C:\Apps\ai-os-desktop-2027`:

```
node research/aios-plugin-pilot/check-spec.mjs pilot/dsh-aios-artifact-inspector
```

Observed stdout (exit **0**; full text in [evidence/step1-check-spec.txt](../../../docs/audits/aios-plugin-pilot-verification/step1-check-spec.txt)):

```
DSH plugin contract check — target DSH 0.2.1-rc.5
plugin dir: C:\Apps\ai-os-desktop-2027\pilot\dsh-aios-artifact-inspector

PASS  package.json — valid JSON object (…\pilot\dsh-aios-artifact-inspector\package.json)
PASS  package.name — "dsh-aios-artifact-inspector"
PASS  package.version — "0.1.0"
PASS  package.type — type: "module" (ESM host entry)
PASS  engines.dsh — range ">=0.2.1-rc.5 <0.3.0" includes 0.2.1-rc.5 (includePrerelease: true)
PASS  engines.node — declared "^22.19.0 || >=24.0.0"
PASS  dsh.manifestVersion — === 1
PASS  dsh.client — absent — OK: dsh.client is not required for a host-only plugin
PASS  dsh.bundle.patch — 1 bundle patch file(s) exist relative to package root: "./cordis.patch.yml"
PASS  main — "./lib/index.js" → …\pilot\dsh-aios-artifact-inspector\lib\index.js
PASS  exports["."] — "./lib/index.js" → …\pilot\dsh-aios-artifact-inspector\lib\index.js
PASS  bundle.patch.array — top-level YAML array(s) parsed: ./cordis.patch.yml: 1 insert row(s)
PASS  bundle.patch.insert — insert row(s) with id/name: { id: "aios-artifact-inspector", name: "dsh-aios-artifact-inspector" }
PASS  bundle.patch.self — an insert row names this package or resolves to its host entry
PASS  host.import — dynamically imported …\pilot\dsh-aios-artifact-inspector\lib\index.js
PASS  host.exports.name — name = "dsh-aios-artifact-inspector" (named export)
PASS  host.exports.apply — apply is a function (named export)
PASS  host.exports.inject — inject = []

RESULT: PASS — 18 passed, 0 failed, 0 warning(s)
```

Scope note: the checker is static/direct-import; it does not prove install, boot, profile-resolved import, or command execution. Those are covered below.

## 2. Plugin unit tests and pinned Cordis probe (pass)

Run from the plugin directory `pilot/dsh-aios-artifact-inspector`:

```
node --test test/plugin.test.mjs
```

Observed (exit **0**; full output in [evidence/step2-unit-tests.txt](../../../docs/audits/aios-plugin-pilot-verification/step2-unit-tests.txt)):

```
✔ manifest declares the pinned DSH 0.2.1-rc.5 host-plugin contract
✔ engines.dsh range includes 0.2.1-rc.5 and excludes older prereleases and 0.3.0
✔ cordis.patch.yml is a top-level insert row following the pinned shape
✔ lib/index.js is plain ESM using Node builtins only
✔ host entry exports name, inject and apply as a Cordis host plugin
✔ apply registers /aios-artifacts through optional inject and cleanup removes it
✔ apply falls back to the inject callback disposer when ctx.effect is unavailable
✔ apply stays healthy when commands is unavailable or registration fails
✔ handler summarizes latest revision per container from a temp fixture ledger
✔ latest revision per container picks the highest revision and sorts by container
✔ handler reports a missing ledger as success text and never creates it
✔ handler reports malformed lines without throwing and still summarizes valid ones
✔ handler returns success text for an empty ledger, an all-malformed ledger, and an unreadable path
✔ ledger path resolution order: config.artifactFile, AIOS_CONTAINER_ARTIFACTS, DSH_HOME, homedir
✔ handler reads the DSH_HOME default and the environment override without config
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 111.2551
```

Worker 2's "pinned Cordis in-process probe" claim was re-run independently (not trusted from the report):

```
node scripts/probe-cordis.mjs        # from the plugin directory; DSH_HOME=pinned home
```

Observed (exit **0**; [evidence/step2b-probe-cordis.txt](../../../docs/audits/aios-plugin-pilot-verification/step2b-probe-cordis.txt)):

```
A registered + handler ok: 1 revision(s), 1 container(s); latest revision per container: | - cnt_probe r1 | stage S0:pending | gate G0:pending | role repo-container (candidate) | digest abcdef01
A cleanup ok: disposed duplicate keeps first; first dispose unregisters
B optional inject ok: registered when commands appeared; removed on dispose
C no-service ok: plugin loaded and disposed without commands
PASS: pinned Cordis in-process probe (cordis entry: C:\Users\jason\.dsh-pin-0.2.1\runtime\node_modules\@deepseek-ai\cordis\lib\index.js)
```

The probe imports the pinned `@deepseek-ai/cordis` from `…\.dsh-pin-0.2.1\runtime\node_modules`, injects a `commands` service double, and exercises: registration when `commands` exists first, duplicate-load health, cleanup on fiber dispose, late `commands` arrival via optional inject, and no-service load/dispose.

## 3. Syntax check (pass)

From the plugin directory:

```
node --check lib/index.js
```

Exit **0**, no stdout/stderr ([evidence/step3-node-check.txt](../../../docs/audits/aios-plugin-pilot-verification/step3-node-check.txt)).

## 4. Create the isolated `aios-pilot` profile (pass)

Environment for all pinned-CLI steps: `DSH_HOME=C:\Users\jason\.dsh-pin-0.2.1\home`; `node C:\Users\jason\.dsh-pin-0.2.1\runtime\node_modules\@deepseek-ai\dsh\lib\bin.js`.

```
node <bin> --version
# -> 0.2.1-rc.5        (exit 0)

node <bin> --profile aios-pilot --from-default-profile web --dump-config
# -> exit 0; stderr empty; stdout 1232 lines (1179 non-empty) captured in evidence/step4-create-profile.out
```

- Before: pinned home profiles were exactly `aios-base, flowgate-dev, flowgate-dogfood` ([evidence/baseline-profiles.txt](../../../docs/audits/aios-plugin-pilot-verification/baseline-profiles.txt)).
- After: `aios-base, aios-pilot, flowgate-dev, flowgate-dogfood`.
- Created profile dir `C:\Users\jason\.dsh-pin-0.2.1\home\profiles\aios-pilot` contained `package.json`, `cordis.patch.yml`, `cordis.yml`, `pnpm-workspace.yaml`.
- Initial manifest observed **before** `plugin add` (exact content):

```json
{
  "name": "dsh-profile-aios-pilot",
  "private": true,
  "dependencies": {},
  "dsh": {
    "profile": {
      "bundles": [
        "@deepseek-ai/dsh-base",
        "@deepseek-ai/dsh-web-app"
      ]
    }
  }
}
```

This confirms the profile was created from the `web` template **before** the plugin was added (a base-only profile could not serve the Web shell). `cordis.patch.yml` was the template's empty `[]` layer.

## 5. Link-install the plugin (pass with `-w`; first attempt without `-w` fails)

**Attempt 1 — exactly as written in the brief §6.3 (no `-w`):**

```
node <bin> plugin --profile aios-pilot add "link:C:/Apps/ai-os-desktop-2027/pilot/dsh-aios-artifact-inspector"
```

Observed **exit 1** ([evidence/step5-plugin-add.out](../../../docs/audits/aios-plugin-pilot-verification/step5-plugin-add.out), [.err](../../../docs/audits/aios-plugin-pilot-verification/step5-plugin-add.err), [.exit](../../../docs/audits/aios-plugin-pilot-verification/step5-plugin-add.exit)):

```
ERR_PNPM_ADDING_TO_ROOT  Running this command will add the dependency to the workspace root, which might not be what you want - if you really meant it, make it explicit by running this command again with the -w flag (or --workspace-root). …
dsh: plugin command failed; diagnostics: C:\Users\jason\.dsh-pin-0.2.1\home\profiles\aios-pilot\.plugin-manager\logs\operation-TNJRgK\pnpm.log
```

The profile manifest was unchanged after this failure (dependencies `{}`, bundles still `[dsh-base, dsh-web-app]`). The generated `pnpm-workspace.yaml` (`packages: ['.']`) triggers pnpm 9's workspace-root guard.

**Attempt 2 — with `-w` (passed through to pnpm):**

```
node <bin> plugin --profile aios-pilot add -w "link:C:/Apps/ai-os-desktop-2027/pilot/dsh-aios-artifact-inspector"
```

Observed **exit 0**, stderr empty ([evidence/step5-plugin-add-w.out](../../../docs/audits/aios-plugin-pilot-verification/step5-plugin-add-w.out)):

```
Already up to date

dependencies:
+ dsh-aios-artifact-inspector 0.1.0 <- ..\..\..\..\..\..\Apps\ai-os-desktop-2027\pilot\dsh-aios-artifact-inspector

Done in 401ms using pnpm v9.15.9
```

The plugin-manager's successful-operation `pnpm.log` is empty (0 bytes); no registry fetch was printed. The operation was local `link:` resolution; network traffic was not packet-captured.

Profile manifest after install ([evidence/step5-aios-pilot-package.json](../../../docs/audits/aios-plugin-pilot-verification/step5-aios-pilot-package.json)):

```json
{
  "name": "dsh-profile-aios-pilot",
  "private": true,
  "dependencies": {
    "dsh-aios-artifact-inspector": "link:C:/Apps/ai-os-desktop-2027/pilot/dsh-aios-artifact-inspector"
  },
  "dsh": {
    "profile": {
      "bundles": [
        "@deepseek-ai/dsh-base",
        "@deepseek-ai/dsh-web-app",
        "dsh-aios-artifact-inspector"
      ]
    }
  }
}
```

`profiles\aios-pilot\node_modules\dsh-aios-artifact-inspector` is a junction whose target is `C:\Apps\ai-os-desktop-2027\pilot\dsh-aios-artifact-inspector`. The plugin manager auto-appended `dsh-aios-artifact-inspector` to `dsh.profile.bundles` because the package declares `dsh.bundle.patch` — matching brief §2.5.

## 6. Composed configuration and profile-resolved import

### 6a. `--dump-config` (pass)

```
node <bin> --profile aios-pilot --dump-config
```

Exit **0**, stderr **0 bytes**, stdout 1236 lines (1183 non-empty; 45,990 bytes; [evidence/step6-dump-config-summary.txt](../../../docs/audits/aios-plugin-pilot-verification/step6-dump-config-summary.txt), full output [evidence/step6-dump-config.out](../../../docs/audits/aios-plugin-pilot-verification/step6-dump-config.out)). The plugin's layer is the final layer (line 1232 of 1236); block at the layer header:

```
# == dsh-aios-artifact-inspector
- id: aios-artifact-inspector
  name: dsh-aios-artifact-inspector
  config: {}
```

- Row id `aios-artifact-inspector`, row name `dsh-aios-artifact-inspector` — as required.
- Scan of stdout + stderr for `skip | incompatib | warning | not compatible | failed` (case-insensitive): **no matches**. No skipped-bundle or compatibility warning for the plugin.

### 6b. `--dump-config-schema` (exit 1 — expectation in brief not met; pre-existing baseline condition, not plugin-attributable)

```
node <bin> --profile aios-pilot --dump-config-schema
```

Observed **exit 1**; stdout still emitted (869,728 bytes JSON), stderr 912 bytes ([evidence/step6-dump-config-schema.err](../../../docs/audits/aios-plugin-pilot-verification/step6-dump-config-schema.err), [evidence/step6-schema-summary.txt](../../../docs/audits/aios-plugin-pilot-verification/step6-schema-summary.txt)):

```
dsh: warning: [/115] config/contactFormUrl: regular-expression syntax or Unicode semantics require native validation
dsh: warning: [/122] config/host: transform callback validation and normalization are not executed or projected
dsh: warning: [/123] config/publicUrl: transform callback validation and normalization are not executed or projected
dsh: warning: [/153] config/transcriptView: loose validation can replace invalid values with defaults
dsh: error: [/187] unrecognized Loader tree carrier; use cordis:group or cordis:include for native child collection
dsh: error: [/188] unrecognized Loader tree carrier; use cordis:group or cordis:include for native child collection
dsh: error: [/189] unrecognized Loader tree carrier; use cordis:group or cordis:include for native child collection
dsh: error: [/190] unrecognized Loader tree carrier; use cordis:group or cordis:include for native child collection
```

The schema JSON has `x-cordis.complete: false`, 192 entries (`/0`–`/191`), and the following entry mapping:

| path | id | name | status | configRef |
|---|---|---|---|---|
| /187 | preset-standard | `@deepseek-ai/dsh-agent-preset` | schema | `#/$defs/config99` |
| /188 | preset-ptc | `@deepseek-ai/dsh-agent-preset` | schema | `#/$defs/config99` |
| /189 | preset-minimal | `@deepseek-ai/dsh-agent-preset` | schema | `#/$defs/config99` |
| /190 | preset-cordis | `@deepseek-ai/dsh-agent-preset` | schema | `#/$defs/config99` |
| **/191** | **aios-artifact-inspector** | **dsh-aios-artifact-inspector** | **absent** | `#/$defs/unknownConfig` |

So all 4 errors belong to shipped `@deepseek-ai/dsh-agent-preset` rows, not to the plugin. Diagnostics with path `/191`: **0**.

**Attribution baseline (run by Worker 3 in a throwaway `DSH_HOME` under `%TEMP%`, profile `baseline` created fresh from the `web` template, plugin NOT installed):**

- baseline `--dump-config-schema` exit **1**; 191 entries (`/0`–`/190`); **identical** diagnostics (4 warnings at `/115,/122,/123,/153`; 4 errors at `/187`–`/190` on the same `@deepseek-ai/dsh-agent-preset` rows);
- baseline stderr saved at [evidence/baseline-dump-config-schema.err](../../../docs/audits/aios-plugin-pilot-verification/baseline-dump-config-schema.err); summary comparison in [evidence/step6-schema-summary.txt](../../../docs/audits/aios-plugin-pilot-verification/step6-schema-summary.txt);
- throwaway home `%TEMP%\aios-pilot-baseline-home` removed afterwards; pinned home untouched by this baseline.

Conclusion: the exit-1 `--dump-config-schema` result is a **pre-existing condition of the pinned 0.2.1-rc.5 web template** (`@deepseek-ai/dsh-agent-preset` config schema projection), independent of the pilot plugin. The plugin adds exactly one entry (`/191`) and zero diagnostics. The brief's §6.6/§7 expectation "`--dump-config-schema` exit 0" is therefore **not met as written**; the underlying verifier goal — prove the host entry imports under real profile resolution — **is met**, as shown next.

**Why `/191 status: absent` is positive evidence, not a failure.** In pinned `dsh-app-boot` `collectConfigSchemas` ([lib/index.js L3391-3413](C:/Users/jason/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh-app-boot/lib/index.js)), an entry starts as `status: "absent"`, then `await loader.import(row.name, baseUrl, {})` is executed; an import failure sets `status: "error"` and pushes an `error` diagnostic at that path. Only a successful import with no exported `Config` schema leaves `status: "absent"` and no diagnostic. Our entry is `absent` with no `/191` diagnostic ⇒ the module imported cleanly through the profile's resolution and exported no `Config` schema (consistent with the plugin design; the brief calls an "unknown" config schema acceptable).

**Independent direct profile-resolution import** (cwd = `C:\Users\jason\.dsh-pin-0.2.1\home\profiles\aios-pilot`; resolves through the profile's `node_modules` junction):

```
node --input-type=module -e "const p='dsh-aios-artifact-inspector'; const m=await import(p); console.log('name:', m.name, '| apply:', typeof m.apply, '| inject:', JSON.stringify(m.inject));"
```

Observed (exit **0**; [evidence/step6b-profile-import.txt](../../../docs/audits/aios-plugin-pilot-verification/step6b-profile-import.txt)):

```
name: dsh-aios-artifact-inspector | apply: function | inject: []
```

## 7. Boot and HTTP check (pass)

Started only the test server, in the background, with stdout/stderr redirected to `%TEMP%`:

```
# DSH_HOME=C:\Users\jason\.dsh-pin-0.2.1\home
node <bin> --profile aios-pilot --no-open --port 0
```

Observed ([evidence/step7-http-evidence.txt](../../../docs/audits/aios-plugin-pilot-verification/step7-http-evidence.txt), redacted stdout [evidence/step7-boot-stdout-redacted.txt](../../../docs/audits/aios-plugin-pilot-verification/step7-boot-stdout-redacted.txt), stderr [evidence/step7-boot-stderr-redacted.txt](../../../docs/audits/aios-plugin-pilot-verification/step7-boot-stderr-redacted.txt)):

- Process started `2026-12-31T05:10:44.6106275Z` (pid 133872, child pid 131732), ready line observed `2026-12-31T05:10:49.2402441Z` (~4.6 s).
- Ready line (token redacted): `dsh web: http://127.0.0.1:59085/?token=<redacted>`
- Boot **stdout**: exactly the ready line above. Boot **stderr**: empty (0 bytes). No `warning`/`error`/plugin-failure line; in particular no optional-entry `apply`-failure warning.
- Bare `GET http://127.0.0.1:59085/` (no token, no cookie): **401**.
- Token URL followed with a cookie jar:

```
curl.exe -sS -L --max-time 30 -c <temp jar> -b <temp jar> -o <temp html> \
  -w "status=%{http_code} content_type=%{content_type} bytes=%{size_download} redirects=%{num_redirects} final_url=%{url_effective}" \
  "http://127.0.0.1:59085/?token=<redacted>"
```

Observed:

```
status=200 content_type=text/html; charset=utf-8 bytes=37907 redirects=1 final_url=http://127.0.0.1:59085/
```

- Page sanity: `<title>DeepSeek Harness</title>`; markers `<title`, `<div id="root"`, `<script`, `type="module"` present; 37,907 bytes. The 1 redirect is the launch-token → session-cookie exchange (303 `Location: ./` + `Set-Cookie`, then `./` with cookie → 200); the token URL itself is not a direct 200.

**Stop / cleanup / post-checks:**

- Stopped only the process tree started for this test (`taskkill /PID 133872 /T /F`; children 131732 and 133872 reported terminated). `HAS_EXITED=True`.
- `Get-NetTCPConnection -LocalPort 59085 -State Listen` → no listener after stop (`port_closed_after_stop=True`).
- `Get-CimInstance Win32_Process` for `node.exe` with `aios-pilot` in the command line → none.
- Raw `%TEMP%` files (boot stdout/stderr, cookie jar, captured HTML) deleted; no `aios-pilot-*` temp artifacts remain. Only the redacted excerpts are kept.
- FlowGate host on `127.0.0.1:56880`: listener with **pid 111448** existed before and still exists after; not used for verification and not killed. (One early PowerShell 5.1 probe to 56880 failed at parameter binding before sending any request; all HTTP requests that were sent went to our own port 59085.)
- Pinned-home files modified outside `profiles\aios-pilot\` in the 20 minutes before the report: `.credentials.yaml` (04:59:36Z), a session `.zstd` (05:06:04Z), a projection cache (05:06:09Z) — all **before** our server start at 05:10:44Z; no changes in the boot window. Daily `C:\Users\jason\.dsh` was never used as `DSH_HOME` and not written.

**What HTTP 200 proves and does not prove.** It proves the pinned Web host booted on the isolated profile, performed the token→cookie exchange, and served the Web shell. It does **not** by itself prove the plugin's `apply` ran or `/aios-artifacts` is registered. The conjunctive evidence for plugin load/apply is: (a) `--dump-config` shows the bundle layer and row with no skip warning; (b) `--dump-config-schema` imports the host entry under profile resolution with no `/191` diagnostic; (c) direct profile-resolved import exports `name`/`apply`/`inject`; (d) boot stderr is empty (would report an optional-entry `apply` failure); (e) the pinned Cordis probe exercises real registration/cleanup; (f) 15/15 unit tests pass. No live `/aios-artifacts` invocation was performed (see "Not verified").

## 8. Isolation and redaction check (pass)

- Other pinned profiles: `package.json` SHA-256 + mtime for `aios-base`, `flowgate-dev`, `flowgate-dogfood` captured before [evidence/baseline-profiles.txt](../../../docs/audits/aios-plugin-pilot-verification/baseline-profiles.txt) and after [evidence/after-profiles.txt](../../../docs/audits/aios-plugin-pilot-verification/after-profiles.txt); `Compare-Object` → **identical** (`OTHER_PROFILES_UNCHANGED=True`).
- Only `aios-pilot` was created under `C:\Users\jason\.dsh-pin-0.2.1\home\profiles`; it remains there as the verification profile (per brief §6.8). No other profile was touched. The throwaway baseline home lived under `%TEMP%` and was removed.
- Secret scan over `research/aios-plugin-pilot/verification/`: no real token/cookie/Bearer/JWT strings. Every `token=` occurrence in the evidence is `token=<redacted>` (2 occurrences in [evidence/step7-boot-stdout-redacted.txt](../../../docs/audits/aios-plugin-pilot-verification/step7-boot-stdout-redacted.txt) and [evidence/step7-http-evidence.txt](../../../docs/audits/aios-plugin-pilot-verification/step7-http-evidence.txt)). The scan's only `sk-` matches were the substring inside the config id `tool-ask-user` (false positive). The raw token was never printed to the transcript (only the redacted URL) and the cookie jar was deleted.
- Read-only discipline: Worker 3 only read plugin/spec files; their hashes are recorded in [evidence/artifact-sha256.txt](../../../docs/audits/aios-plugin-pilot-verification/artifact-sha256.txt). Writes were confined to `research/aios-plugin-pilot/verification/` plus the new `aios-pilot` profile and temp files that were removed.

## Contract deviations and limitations

1. **`plugin add link:` needs `-w` on this profile layout.** With the freshly generated profile (which includes `pnpm-workspace.yaml`), the brief's §6.3 command without `-w` fails with pnpm `ERR_PNPM_ADDING_TO_ROOT` and `dsh: plugin command failed` (exit 1). Adding `-w` (or `--workspace-root`) succeeds (exit 0). This is a gap in the brief's command example (the task brief anticipated `-w` "per profile notes"), not a plugin defect. Recommend updating `spec-brief.md` §6.3 for future runs.
2. **`--dump-config-schema` exit 0 expectation is wrong for this pinned web template.** Actual exit is 1 both with and without the plugin, from 4 pre-existing `@deepseek-ai/dsh-agent-preset` schema-projection errors (`/187`–`/190`) and 4 warnings (`/115,/122,/123,/153`). The plugin adds one clean entry (`/191`) and no diagnostics. Recommend updating `spec-brief.md` §6.6/§7: do not gate on exit 0; gate on "no `/191` diagnostic, entry present, plus import probe". Worker 1's contract analysis was otherwise confirmed (checker 18/18, `dsh.client` not required, `engines.dsh` accepted by the launcher, bundle auto-reconciliation, token→cookie 200).
3. **HTTP 200 is not proof of `apply`.** As the brief itself warns, a 200 only shows the Web host is serving the shell. The report pairs it with the static/import/probe/test evidence; no live command execution was observed.
4. **`--dump-config` does not import modules.** It reports the configured composition; it is paired with `--dump-config-schema`/direct import and boot evidence.
5. **No packet capture was taken.** All steps were local (`link:` install, loopback HTTP); pnpm printed no fetch output and completed in 401 ms, but "no network beyond loopback" is asserted from observed commands/outputs, not from a network capture.
6. **Spec/brief artifact status:** the decision record's "Worker outcomes" lines still read `pending` (out of Worker 3's write scope); the lead should update the record with Worker 3's result. The decision record was not edited here.
7. **The `aios-pilot` profile is left on disk intentionally** (at pinned home, isolated). No uninstall was performed.

## What was NOT verified

- **Live `/aios-artifacts` command invocation in the Web UI / a session** (typing `/aios-artifacts` with a model-backed session, or observing `command/run` / `command/done` session events). No model/session was exercised; the command handler was verified only in unit tests and the pinned Cordis probe with a `commands` service double and temp fixture ledger. Real container artifact ledger content against the plugin's default path was not exercised end-to-end (only path-resolution and fixture behavior via tests).
- **HMR / hot reload** of the linked plugin in the booted host; **uninstall / `plugin remove`** and profile cleanup; re-install idempotency.
- **Packing/publishing** (`npm pack`, `files` field, tarball install) — pilot uses `link:` per D-PILOT-06.
- **Other DSH versions** (compatibility beyond `0.2.1-rc.5`; e.g. 0.3/0.4) and non-Windows hosts.
- **FlowGate gating** of worker actions / gate receipts — out of scope by D-PILOT-07.
- **Schema-dump exit 0** as a property of the pinned web template (it is false even without our plugin).
- No deep source audit of `lib/index.js` behavior beyond the checker, tests, probe, and runtime observations listed above; Worker 2 built the plugin, Worker 3 re-ran the checks rather than trusting the build report.

## Worker ledger

| Worker | Task | Deliverables (verified hashes in [evidence/artifact-sha256.txt](../../../docs/audits/aios-plugin-pilot-verification/artifact-sha256.txt)) | Independent re-check by Worker 3 | Status |
|---|---|---|---|---|
| Worker 1 (`spec-worker`, task-7) | Pinned 0.2.1-rc.5 host-plugin contract brief + checker | `research/aios-plugin-pilot/spec-brief.md`; `research/aios-plugin-pilot/check-spec.mjs` | Checker run against plugin: **18 passed, 0 failed, 0 warnings, exit 0**. Contract claims (`engines.dsh` accepted by pinned launcher, `dsh.client` optional, auto-bundle reconciliation, token→cookie 200) confirmed in practice. Two corrections found: add needs `-w`; `--dump-config-schema` exits 1 pre-existing. | Spec/checker usable; brief needs those two expectation fixes |
| Worker 2 (`builder-worker`, task-8) | Pilot host-only plugin | `pilot/dsh-aios-artifact-inspector/`: `package.json`, `cordis.patch.yml`, `lib/index.js`, `test/plugin.test.mjs`, `scripts/probe-cordis.mjs`, `README.md` | Tests re-run: **15/15 pass, exit 0**; `node --check`: exit 0; pinned Cordis probe: **PASS exit 0**; installed via `link:`, `--dump-config` row, profile-resolved import, boot + HTTP 200, no boot warnings. Report claims not taken on trust. | **Verified** on pinned 0.2.1-rc.5 |
| Worker 3 (`verifier-worker`, task-9) | Isolated pinned-profile install/boot, spec/test verification, evidence | This `verification.md` + [evidence/](../../../docs/audits/aios-plugin-pilot-verification/) (30 files) + isolated profile `aios-pilot` on pinned home | Self-run, not delegated: all commands above executed in this session; FlowGate host 56880 untouched; other profiles hash-identical; redaction and temp cleanup confirmed. | **Verification complete; submitted to lead for acceptance** |

## Reproduction (for the lead / next verifier)

```powershell
$env:DSH_HOME = 'C:\Users\jason\.dsh-pin-0.2.1\home'
$bin = 'C:\Users\jason\.dsh-pin-0.2.1\runtime\node_modules\@deepseek-ai\dsh\lib\bin.js'
$plugin = 'C:/Apps/ai-os-desktop-2027/pilot/dsh-aios-artifact-inspector'

# static + unit checks
node research/aios-plugin-pilot/check-spec.mjs pilot/dsh-aios-artifact-inspector
Push-Location pilot/dsh-aios-artifact-inspector
node --test test/plugin.test.mjs
node scripts/probe-cordis.mjs
node --check lib/index.js
Pop-Location

# isolated profile (only if aios-pilot does not already exist; --from-default-profile replaces it)
node $bin --profile aios-pilot --from-default-profile web --dump-config
node $bin plugin --profile aios-pilot add -w "link:$plugin"

# compose, import, boot, HTTP (see §6–§7 for expected outputs)
node $bin --profile aios-pilot --dump-config
node $bin --profile aios-pilot --dump-config-schema   # exits 1 on this template even without the plugin; inspect /191 diagnostics
node $bin --profile aios-pilot --no-open --port 0     # then curl.exe -L -c jar -b jar -w "%{http_code}" "<ready url>"; stop the tree; confirm port closed
```

Do **not** run `--from-default-profile aios-pilot` or `plugin add` again unless you intend to recreate/reinstall the profile; `--from-default-profile` replaces it. Do not use port 56880 or touch the running FlowGate host / other pinned profiles / daily `~/.dsh`.

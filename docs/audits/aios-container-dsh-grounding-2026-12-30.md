# AI OS container parameters ↔ DeepSeek Harness 0.4.0-rc.1 grounding audit

- **Date suffix:** 2026-12-30 (owner-assigned artifact name); evidence collected 2026-12-31T08:20Z UTC.
- **Plan:** `aios-plugin-distribution` (owner requirement: sourced truth connecting container parameters/objects to DeepSeek Harness components at the pinned commit, with an enforcing gate).
- **Pinned source:** `deepseek-ai/deepseek-harness`, tag `dsh-v0.4.0-rc.1`, version `0.4.0-rc.1`, commit `a27af8b2726eccfcbdbffc1c79b5100248bb81bc`.
- **Source root placeholder:** `<dsh-source-root>` (no absolute host path is stored in any artifact).
- **Verdict:** **PASS** — portable gate 51/51 checks, strict `--source` gate 53/53 checks, 23/23 tests (22 pass + 1 env-gated skip when the pinned checkout is not supplied).

## 1. Deliverables

| Artifact | Purpose |
| --- | --- |
| [`research/aios-plugin-distribution/container-dsh-grounding.json`](../research/aios-plugin-distribution/container-dsh-grounding.json) | Machine-readable grounding map: 93 entries covering every enumerated schema path exactly once, 8 DSH components, 6 runtime bindings, classification rules, coverage counts and per-entry rationale. |
| [`research/aios-plugin-distribution/pinned/dsh-0.4.0-rc.1-container-grounding.md`](../research/aios-plugin-distribution/pinned/dsh-0.4.0-rc.1-container-grounding.md) | Portable pinned evidence snapshot: pin header, component→parameter map, excerpt index and 31 verbatim DSH source excerpts (repo-relative path, 1-based line range, package, symbol, pin). |
| [`scripts/harness-grounding-gate.mjs`](../scripts/harness-grounding-gate.mjs) | Enforcing gate (Node builtins only, no network): coverage, uniqueness, pin/version equality, snapshot quote presence, AIOS source existence/quote, classification sourcing, provenance and optional manifest pin, optional strict `--source` checkout verification; `--json`, exit 0 pass / 1 fail. |
| [`test/harness-grounding-gate.test.mjs`](../test/harness-grounding-gate.test.mjs) | 23 tests: real-repo pass, portable temp-root pass, every fail-closed branch, snapshot/quote tampering, provenance/manifest pin mismatch, strict `--source` fixture and real-checkout runs. |
| [`research/aios-plugin-distribution/provenance.json`](../research/aios-plugin-distribution/provenance.json) | New source `SRC-DSH-040` (`type: "source-repo"`) and 9 new entries: `CAP-DSH-STORAGE-DOMAIN`, `CAP-DSH-SESSIONS`, `CAP-DSH-WORKSPACES`, `CAP-DSH-MCP-CONNECTIONS`, `CAP-DSH-CREDENTIAL-TEMPLATES`, `CAP-DSH-TOOL-GUARD`, `CAP-DSH-TOOL-REGISTRY`, `CAP-DSH-CONNECTION-FETCH` (all `kind: "capability"`, `registerIds: ["EXT-DSH"]`) and `CON-CONTAINER-DSH-GROUNDING` (`kind: "constraint"`). |
| This audit | Pin, methods, coverage, gate/test evidence, honest classification findings, handoff and limitations. |

## 2. Pin and method

**Pin.** The only DSH source used is the pinned checkout at `<dsh-source-root>`: `git rev-parse HEAD` = `a27af8b2726eccfcbdbffc1c79b5100248bb81bc`, `git describe --tags --exact-match` = `dsh-v0.4.0-rc.1`, `git status --porcelain` empty at verification, and every cited package.json reports `0.4.0-rc.1` (`@deepseek-ai/dsh-storage-domain`, `dsh-storage-json`, `dsh-tools`, `dsh-agent`, `dsh-session`, `dsh-workspace`, `dsh-mcp-client`, `dsh-mcp-manager`, `dsh-subagent`, `dsh-api-session-controller`, `dsh-client-connection`). The older reference clone (`dsh-v0.2.3-alpha.4`, `da0d984`) and the sparse docs-only clone are **not** this pin and are not cited. No remote or network source was used.

**Method.**

1. Read the three target schemas in full and enumerate logical paths by walking the JSON Schema: root `<file>#`, every `properties/<name>`, every array `items`, every map `additionalProperties`, every `$defs/<name>` and its members; nullable `anyOf`/`oneOf` branches fold into the field path; `allOf/<i>` and `if`/`then`/`else` blocks are enumerated once as `conditional` paths because they only constrain already-declared fields. (`patternProperties`, `dependentSchemas`, etc. do not occur in these schemas and are not enumerated.)
2. For each path, read the actual runtime semantics in `lib/containers.js`, `index.js` and `lib/watchdog-policy.js`, then decide whether the field **directly carries or configures** a DSH component/type/API at the pinned commit. Only those are `dsh-contract`; everything AIOS-owned is `aios-extension`, even where it is stored in a DSH domain or enforced at a DSH hook.
3. For every `dsh-contract` entry (and for every contextual DSH citation on an AIOS-extension entry), extract the exact source lines from the pinned checkout, cite package + repo-relative path + line range + symbol + a verbatim quote, and include the quote's excerpt in the pinned snapshot.
4. For every `aios-extension` entry, cite a real repo-relative AIOS source with line range, symbol and verbatim quote; add a DSH `dshContext` citation only where a genuine DSH relation exists (it is context, not an origin claim).
5. Run the gate over the real repository, then run the full test suite and a strict `--source` run against `<dsh-source-root>`.

## 3. Coverage

Enumerated paths: **93**; map entries: **93** (each path exactly once; no duplicates, no non-existent paths).

| Schema | Paths | `dsh-contract` | `aios-extension` |
| --- | ---: | ---: | ---: |
| `container-record.schema.json` (aios.container/1) | 56 | 4 | 52 |
| `containers-document.schema.json` (aios_containers) | 14 | 1 | 13 |
| `connection-oauth.schema.json` (staged connection OAuth/allowedTools slice) | 23 | 13 | 10 |
| **Total** | **93** | **18** | **75** |

### 18 `dsh-contract` paths

- `container-record`: `properties/key`; `properties/resources/properties/connections/items`; `properties/attachments/properties/sessions/items/properties/sessionId`; `properties/attachments/properties/sessions/items/properties/parentSessionId`.
- `containers-document`: root `#` (the DSH storage-domain global document).
- `connection-oauth`: `properties/name`, `transport`, `url`, `command`, `args`, `args/items`, `cwd`, `tokenRef`, `oauth`; `$defs/oauth` and its `credentialKey`, `clientId`, `scope`.

### 8 DSH components (all `status: VERIFIED`, `sourceRef: SRC-DSH-040`)

| Provenance id | Component | Packages | Key grounding |
| --- | --- | --- | --- |
| `CAP-DSH-STORAGE-DOMAIN` | DSH storage domain (global singleton, single-document layout) | `dsh-storage-domain`, `dsh-storage-json` | `DomainSpec {name, version, layout}`, `DomainGlobalSpec {schema, initial}`, `layout: 'single'`, `storageDomain.open(spec)`, global schema parse at read, unit header version. |
| `CAP-DSH-SESSIONS` | DSH session and subagent identity | `dsh-session`, `dsh-agent`, `dsh-subagent`, `dsh-api-session-controller` | `SessionId`, `Agent.id: SessionId`, `SessionHeader.id/cwd/parentSession`, subagent `childSessionMeta` (`parentSession`, `origin: 'subagent'`), `parentSessionId` projection. |
| `CAP-DSH-WORKSPACES` | DSH workspace identity | `dsh-workspace` | `WorkspaceId` is a generated uuid, never a directory; `Workspace.id: WorkspaceId`; embedded in the AIOS container `key`. |
| `CAP-DSH-MCP-CONNECTIONS` | DSH MCP connection configuration | `dsh-mcp-client`, `dsh-mcp-manager` | `SERVER_NAME_PATTERN`, `StdioSchema` (transport/command/args/cwd), `StreamableHttpSchema` (transport/oauth/url/headers), `McpOAuthConfig`, `mcp__<serverName>__<rawName>`, `mcpManager.register(name, entry)`, `McpManagedServerEntry`/`ServerEntrySchema`. |
| `CAP-DSH-CREDENTIAL-TEMPLATES` | DSH credential template reference | `dsh-mcp-client` | `${credential:REF}` token grammar `[A-Za-z_][A-Za-z0-9_]*`; header values may use templates; AIOS `tokenRef` builds `Bearer ${credential:<tokenRef>}`. |
| `CAP-DSH-TOOL-GUARD` | DSH tool guard and execution contract | `dsh-tools` | `ToolGuard`, `ToolGuardDenial {reason, info?}`, `ToolErrorInfo {name, code, reason?}`, `tools.guard`, `checkGuards`, `ToolRestriction`, `ToolExecutionInput {name, agent}`. |
| `CAP-DSH-TOOL-REGISTRY` | DSH tool registry | `dsh-tools` | `ToolRegistry.register(tool: ToolDefinition)`, `ToolDefinition`; `container_status` registration is a runtime binding. |
| `CAP-DSH-CONNECTION-FETCH` | DSH `connection.fetch` route registry | `dsh-client-connection` | `ConnectionFetchRoute`, `HostConnectionFetch.register`; AIOS connections route is a runtime binding. |

### 6 runtime bindings (non-schema DSH bindings)

| Binding id | DSH component | AIOS source | DSH excerpt | What it proves |
| --- | --- | --- | --- | --- |
| `RB-TOOL-GUARD-REGISTER` | `CAP-DSH-TOOL-GUARD` | `index.js:3076-3084` | E10 `ToolsService.guard` | Host installs `tools.guard((execution) => evaluateContainerGuard(...))`; guard unavailable blocks container enforcement. |
| `RB-GUARD-DENIAL-SHAPE` | `CAP-DSH-TOOL-GUARD` | `index.js:1516-1519` | E08 `ToolGuardDenial`, E09 `ToolErrorInfo` | Guard returns `{reason, info:{name:'ContainerPolicy', code:<ruleId>, reason:<unlock>}}`, the DSH denial shape. |
| `RB-CONTAINER-STATUS-TOOL` | `CAP-DSH-TOOL-REGISTRY` | `index.js:3561-3575` | E14 `ToolRegistry.register`, E15 `ToolDefinition` | `container_status` is a DSH-registered `ToolDefinition`; `execute(args, exec)` reads `exec.agent.id` and probes the same policy as the guard. |
| `RB-MCP-MANAGER-REGISTER` | `CAP-DSH-MCP-CONNECTIONS` | `index.js:739` | E29 `McpManager.register` | Enabled staged connections are registered with the DSH mcpManager under the connection name via `connectionToMcpEntry`. |
| `RB-CONNECTION-FETCH-ROUTE` | `CAP-DSH-CONNECTION-FETCH` | `index.js:3204-3240` | E31 `HostConnectionFetch.register` | `/api/aios-watchdog/connections` is a DSH exact Fetch route; the connection record (OAuth + allowedTools slice) is served through it. |
| `RB-STORAGE-DOMAIN-OPEN` | `CAP-DSH-STORAGE-DOMAIN` | `index.js:1180-1188` | E04 `DomainFacility.open` | `aios_containers` is opened through `storageDomain.open({name, version:1, layout:'single', global:{initial, schema}, tables:{}})`. |

## 4. Honest classification findings (corrections to assumptions)

These are the places where the evidence did **not** support the initial "DSH wrapper/field" assumption. They are classified `aios-extension` and carry explicit DSH context citations; the owner should read these as sourced limits, not omissions.

1. **`revision` is not a DSH field.** Both `containers-document.revision` and `container-record.revision` are AIOS optimistic-concurrency counters (`index.js:1042`, `lib/containers.js:370-374`). DSH `DomainGlobal.set(value)` takes only a value, is queued on the domain write chain and is last-write-wins — there is no revision/CAS precondition (`packages/storage/storage-domain/src/domain.ts:23-30`). `revision` is `aios-extension`; the only DSH wrapper truth is the root document being the domain's `global` singleton under `layout: 'single'`.
2. **Document `version` mirrors, but is not read by, DSH.** `containers-document.version` const 1 is checked by AIOS `validateContainersDocument`. The Host also declares `version: 1` in the DSH `DomainSpec`, and DSH enforces the **unit header** `unit.version` (`storage-json/src/format.ts:32-37`); DSH does not read the document's `version` field. It is `aios-extension` (mirror), not `dsh-contract`.
3. **`resources.repo.cwd` is not the DSH cwd.** Current Host code does not populate `repo.cwd` from the DSH session cwd: `readRepositoryAt(input.cwd)` returns only `{root, branch, remote, provider}` (`index.js:1111-1123`) and `handleContainersAction` stores that object; the DSH cwd is bound through the container **`key`** (`directory:<cwd>` via `containerKeyOf`, `index.js:985-986`). `repo.cwd` is `aios-extension`; `key` is the `dsh-contract` field because its substantive identity is DSH workspace/cwd/session identity (`workspace:<DSH WorkspaceId>`, `directory:<DSH cwd>`, `session:<DSH SessionId>`).
4. **`workspaceId` is not a field in these three schemas.** It is a runtime input (`index.js:982-990`) and the leading component of `key`. The map grounds it through `key` and through `CAP-DSH-WORKSPACES`; no schema field was invented.
5. **Tool policy is AIOS-owned, enforced through a DSH hook.** `policy.allowedTools`, `policy.deniedTools`, `$defs/toolPattern`, role-grant `tools`/`connections` and `connection.allowedTools` are AIOS lists/grammar matched against DSH tool names (`ToolExecution.name`, `mcp__<server>__<raw>`). DSH defines `ToolGuard`/`ToolGuardDenial` and its own `ToolRestriction` registry filter; DSH MCP config has **no** `allowedTools` field. All of these are `aios-extension` with DSH context citations (`tools.guard`, `ToolRestriction`, `ToolExecutionInput.name`, `publicToolName`).
6. **`connection.auth`, `enabled`, `updatedAt` are AIOS-owned.** DSH has no `auth` enum: OAuth is selected by the presence of `oauth` config, token auth by an `Authorization` header (a template). AIOS maps its enum in `connectionToMcpEntry` (`index.js:648-655`). `enabled` is AIOS staged intent mapped to `mcpManager.register`/dispose (a registered DSH entry is enabled while registered); `updatedAt` is an AIOS staging timestamp; DSH MCP entries have no `updatedAt`.
7. **`tokenRef` is DSH-bound, not merely a Vault label.** AIOS builds the DSH header template `Bearer ${credential:<tokenRef>}` (`index.js:654`) and DSH's `TOKEN` regex resolves `${credential:REF}` with `[A-Za-z_][A-Za-z0-9_]*` — the same grammar AIOS enforces. The stored value is only the reference; no secret value is in the record. Classified `dsh-contract`.
8. **The DSH tool registry / `container_status` is not a schema field.** It is grounded as runtime binding `RB-CONTAINER-STATUS-TOOL` and component `CAP-DSH-TOOL-REGISTRY` rather than being attached to an unrelated parameter.
9. **`container-record` root and `connection-oauth` root are `aios-extension` objects.** The container record is an AIOS product object stored inside the DSH global; a single staged connection record is an AIOS record persisted in the DSH `aios_watchdog_connections` domain and served over a DSH Fetch route, mapped field-by-field to DSH MCP config. The DSH-owned parts are cited on the individual fields.

## 5. Gate behaviour and evidence

**Default portable mode** (snapshot is the source of truth; no DSH checkout needed):

```
$ node scripts/harness-grounding-gate.mjs --json
report.pass = true
counts: schemaPaths 93, entries 93, dshContract 18, aiosExtension 75,
        components 8, runtimeBindings 6, snapshotExcerpts 31
checks: 51/51 ok; failures: []
note: plans/aios-plugin-distribution.manifest.json: no pinnedDsh/dshPin declaration present; declared-pin cross-check skipped
exit 0
```

**Strict `--source` mode** (checkout root supplied through `DSH_PINNED_SOURCE`; the literal path is a placeholder here):

```
$ node scripts/harness-grounding-gate.mjs --source "<dsh-source-root>" --json
report.pass = true
mode: { portable: false, strictSource: true, sourceVerified: true, root: "<workspace-root>", source: "<dsh-source-root>" }
checks: 53/53 ok; failures: []; source checks: source.gitHead=true, source.cleanCitedFiles=true
exit 0
```

Strict mode additionally verifies: `git HEAD` equals `a27af8b2726eccfcbdbffc1c79b5100248bb81bc`; every cited file has no uncommitted difference from `HEAD` (`git diff --quiet HEAD -- <cited paths>`, so quotes come from the pinned commit, not a dirty tree); every snapshot excerpt equals the cited source lines; every DSH quote (entries and runtime bindings, including contextual citations) occurs verbatim within its `path:lines` in the checkout.

**Tests:**

```
$ $env:DSH_PINNED_SOURCE = "<dsh-source-root>"   # PowerShell; set the env var to run the real-checkout test
$ node --test test/harness-grounding-gate.test.mjs
ℹ tests 23  ℹ pass 23  ℹ fail 0  ℹ skipped 0
```

Without `DSH_PINNED_SOURCE`, the real-checkout test skips gracefully: 22 pass, 0 fail, 1 skipped. The suite covers: real repo portable pass; copied temp root portable pass; enumerator counts/kinds; missing coverage; duplicate + non-existent paths; unknown classification; missing `dsh` on a `dsh-contract` entry and missing `aios` on an `aios-extension` entry; missing AIOS source file; AIOS quote mismatch; wrong pinned commit; wrong pinned version; provenance `SRC-DSH-040` pin mismatch; tampered pinned snapshot; tampered map quote; absolute host path in `dsh.path`; manifest declared-pin mismatch; manifest with matching pin + malformed manifest while being edited; strict-source fixture pass at expected commit; strict-source failure on altered source quote; strict-source failure on wrong HEAD; strict-source failure on missing source file; CLI `--source` rejection of a non-pinned HEAD; CLI `--source` pass against the real pinned checkout.

**What the gate fails closed on:** any uncovered, duplicated or non-existent schema path; wrong `kind`/`schema`; unknown or missing classification; `dsh-contract` without a DSH citation; `aios-extension` without an AIOS citation; DSH pin not equal to the pinned commit; version not `0.4.0-rc.1`; tag/repo/snapshot mismatch; non-repo-relative or absolute DSH path; invalid line range; DSH quote absent from the snapshot slice or the source; AIOS source missing, locator/source mismatch, or quote absent from the cited lines; provenance `SRC-DSH-040` missing or pin mismatch; missing component/grounding provenance entries; missing component excerpt references; a manifest `pinnedDsh`/`dshPin` declaration that disagrees; and absolute host paths in the map or snapshot. A manifest that is absent or temporarily invalid JSON is noted and skipped, never a crash.

## 6. Provenance and plan-gate status

- Added source `SRC-DSH-040`: `type: "source-repo"` (plan-gate source vocabulary), `repo: "deepseek-ai/deepseek-harness"`, `version: "0.4.0-rc.1"`, `tag: "dsh-v0.4.0-rc.1"`, `commit: "a27af8b2726eccfcbdbffc1c79b5100248bb81bc"`, `path`/`snapshotPath`/`evidenceFile` = the pinned snapshot, `readAt: "2026-12-31"`.
- Added entries: 8 `CAP-DSH-*` (`kind: "capability"`, `status: "VERIFIED"`, `sourceRef: "SRC-DSH-040"`, locator, `evidenceRef` = pinned snapshot, `registerIds: ["EXT-DSH", "EXT-DSH-040"]`) and `CON-CONTAINER-DSH-GROUNDING` (`kind: "constraint"`, `status: "VERIFIED"`, `sourceRef: "SRC-DSH-040"`, `evidenceRef` = grounding map, no `registerIds`). Claims cite the pinned snapshot path and commit.
- `research/aios-plugin-distribution/external-dependencies.json` lists the 8 `CAP-DSH-*` ids under both the `EXT-DSH` and `EXT-DSH-040` registers (lead edits); the 8 `CAP-DSH-*` entries reference both registers in `registerIds`. `node scripts/plan-gate.mjs` passes: `PASS: plan manifest gate — 5 plans validated` (exit 0), including the aios-plugin-distribution manifest with the grounding files, gate command and provenance entries integrated by plan-remediator.

## 7. Handoff for manifest / plan integration (plan-remediator)

New files/rows:

- `research/aios-plugin-distribution/container-dsh-grounding.json` — grounding map (moduleMap / research artifact / parameter-source evidence).
- `research/aios-plugin-distribution/pinned/dsh-0.4.0-rc.1-container-grounding.md` — pinned evidence snapshot (evidenceRef for `SRC-DSH-040` and all 8 `CAP-DSH-*` entries).
- `scripts/harness-grounding-gate.mjs` — gate command `node scripts/harness-grounding-gate.mjs` (optional `--json`, `--source "<dsh-source-root>"`, `--root` for fixtures); pass condition: exit 0, 93/93 paths, 18 dsh-contract / 75 aios-extension, 0 failures. PC-02 / completion-gate candidate.
- `test/harness-grounding-gate.test.mjs` — `node --test test/harness-grounding-gate.test.mjs` (23 tests; the real-checkout test activates with `DSH_PINNED_SOURCE`).
- Provenance ids to cite in plan/manifest/apiDocs: source `SRC-DSH-040`; capability ids `CAP-DSH-STORAGE-DOMAIN`, `CAP-DSH-SESSIONS`, `CAP-DSH-WORKSPACES`, `CAP-DSH-MCP-CONNECTIONS`, `CAP-DSH-CREDENTIAL-TEMPLATES`, `CAP-DSH-TOOL-GUARD`, `CAP-DSH-TOOL-REGISTRY`, `CAP-DSH-CONNECTION-FETCH`; constraint `CON-CONTAINER-DSH-GROUNDING`.
- Do **not** put this audit file in manifest `fileStructure` (lead handles audit evidence separately).

## 8. Limitations and unresolved items

- **Curated snapshot, not full source.** The snapshot holds 31 excerpts for the 18 DSH-contract paths and their context citations. It is sufficient for the map and is re-verified against the checkout in strict mode; it is not a vendored copy of DSH.
- **Manifest pin not yet declared.** The manifest currently has no `pinnedDsh`/`dshPin` object, so the gate's declared-pin cross-check is skipped with a note. If the plan/manifest adds one (`pinnedDsh: {commit, version}`), the gate will enforce it; the manifest was not edited here.
- **No remote verification of the commit.** Strict mode verifies local `git HEAD`, that cited files match HEAD, and the quotes/lines; it does not fetch from the network or verify a tag signature. The pin's authority is the local pinned checkout, which was observed clean at HEAD `a27af8b2…` with tag `dsh-v0.4.0-rc.1`.
- **Enumeration scope.** The walker covers `properties`, `items`, `additionalProperties`, `$defs`, `anyOf`/`oneOf` (nullable folding), `allOf`, and `if`/`then`/`else` — every construct used by these three schemas. A future schema using `patternProperties`, `prefixItems`, `dependentSchemas` or external `$ref` expansion would require extending the enumerator (it would currently be silently outside the path set); the gate's `map.schemas`/coverage would not detect such a change until the walker is extended.
- **AIOS citations are line-anchored to the current working tree.** `lib/containers.js` and `index.js` are under active work; if their cited lines move, the gate fails with an AIOS quote/locator error and the citations must be re-anchored. The map's AIOS quotes were verified against the working tree at run time.
- **`repo.cwd` finding may indicate a product gap, not just a classification.** If the intent is for the container's repo resource to record the DSH workspace cwd, the Host would need to populate it (currently it does not). That is a product decision outside this grounding task; the map records the current truth and does not edit code.

## 9. Reproduction

```powershell
# Portable gate (no DSH checkout needed)
node scripts/harness-grounding-gate.mjs
node scripts/harness-grounding-gate.mjs --json

# Strict gate against the pinned checkout (placeholder; set the env var to the checkout root)
$env:DSH_PINNED_SOURCE = "<dsh-source-root>"
node scripts/harness-grounding-gate.mjs --source "$env:DSH_PINNED_SOURCE"

# Tests (the real-checkout test is skipped only when DSH_PINNED_SOURCE is unset/absent)
node --test test/harness-grounding-gate.test.mjs
```

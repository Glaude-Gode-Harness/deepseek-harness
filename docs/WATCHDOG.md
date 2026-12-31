# Watchdog — capability inventory

Last reviewed: 2026-12-29. This document describes what "Watchdog" means in the AI OS
stack today, what each layer can actually do, and what is still only a contract.

Watchdog is not one program. It is a set of governance, security, and administration
surfaces that share a name:

| Surface | Owner / location | What it does | Status |
| --- | --- | --- | --- |
| AI OS Desktop (Native) Watchdog | this bundle (`@local/dsh-aios-desktop-native`) | Device security checks, credential vault, staged MCP connections, Host-enforced per-agent permissions, owner access approvals, live-agent roster, governance posture, Watchdog MCP bridge for administration/resource requests | Shipped in this bundle |
| Project Office governance watchdog | profile-linked plugin package (`@local/dsh-project-office`) | Rule-based review of agent reasoning and tool calls; pause/observe; signals; events; owner steer | Enabled on this machine |
| Watchdog administration (`dsh-watchdog-admin`) | profile-linked plugin package (`@local/dsh-watchdog-admin`) | Host-owned admin request/receipt boundary, owner approvals, secure credential entry, runner, provider adapters, routing policy | Installed in this profile |
| AI OS Shell Watchdog Command | AI OS Shell source tree: `src/components/WatchdogCommandView.tsx` | Read-only PM/approval posture and a Watchdog chat shell | Uncommitted work in progress |
| AI OS Harness docs | private repo `Glaude-Gode-Harness/AI-OS-Harness`; local WSL clone `~/src/AI-OS-Harness` | Architecture and governance reference; its Watchdog means governance/approvals, not PC security | Docs only |

## 1. AI OS Desktop (Native) Watchdog

The Native Watchdog window is menu-first. It opens on **"What do you want to check?"**
with eight large title-only buttons and a **Back** control in each detail view:

1. **Protections**
2. **Activity**
3. **Identity**
4. **Vault**
5. **Connections**
6. **Permissions**
7. **Agents**
8. **Reviews**

The header carries the title, one posture pill (`Protected`, `Partly verified`,
`Needs attention`, `At risk`), **Run checks**, and **Auto-watch`.

The Native Watchdog window is **content-first**: it opens with no embedded chat pane and no chat split by default, so its maximized window fills the desktop stage (full screen) when the Open Chat overlay is closed. Chat is opened on demand from the slim shell footer's **Chat** launcher (the Open Chat side overlay); the Watchdog window does not load its own chat by default. The target direction for a later build is app-aware chat that can read the app it is in and load into that app's container as the container's agent (recorded as G-209/T-884; not implemented).

### 1.1 Protections

Real read-only checks from `GET /aios-watchdog/security` (Host probe in `index.js`):

- **Antivirus** — antivirus enabled, real-time protection, definitions age, quick-scan age.
- **Firewall** — Windows Firewall profiles (Domain, Private, Public).
- **Disk encryption** — BitLocker status of the system drive.
- **Screen lock** — Windows "Require a password on wakeup" (`CONSOLELOCK`), the modern "If you've been away" delay (`DelayLockInterval`), or a secure screen saver with an inactivity timeout. A screen-off/sleep timer alone does not satisfy this check; the detail names Settings > Accounts > Sign-in options.
- **Windows updates** — age of the newest installed update.

### 1.2 Activity

- **Remote-control apps** — known remote-desktop tools currently running.
- **Malware detections** — Microsoft Defender detections (Event IDs 1116/1117, 7 days).
- **Failed sign-ins** — Security event 4625, 24 hours.
- **New services** — System event 7045, 7 days.
- **System processes** — system-named processes running outside `System32`.
- **Network listeners** — count of unique listening local ports (informational).

### 1.3 Identity

- **User Account Control** — enabled/disabled.
- **Remote Desktop** — incoming RDP enabled/disabled.
- **Guest account** — enabled/disabled.
- **Built-in Administrator** — enabled/disabled.
- **Local accounts** — count of enabled local accounts.

### 1.4 How posture is computed

- `risk` if any check is `risk`
- else `attention` if any check is `attention`
- else `partial` if any check is `unknown`
- else `protected`

`unknown` is used instead of guessing when a check needs elevation or a log is
unavailable. On this machine BitLocker and the Security event log require
administrator access and show **Unverified**.

The device layer is read-only: no settings changes, no elevation, no process
termination, no file contents, no secrets, no background daemon and no automatic
takeover. **Auto-watch** re-fetches every 30 seconds while the window is open.
Device checks are currently implemented for Windows hosts only.

### 1.5 Vault — owner secret vault

The **Vault** view is the owner-entry secret vault for the Watchdog Host. It combines
the existing Watchdog administration credential route with a read-only Host metadata
route:

- `GET /api/watchdog-admin/credentials` — metadata only:
  `{ credentialRef, configured, source, writable, masked, verified?, check? }` plus
  pending credential requests. Values are never returned.
- `GET /aios-watchdog/credentials?refs=<csv>` — a read-only metadata probe registered
  by this bundle on the Host `webServer`. It calls `ctx.credentials.describe(ref)` for
  the six built-in refs (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`,
  `GITHUB_PUBLISH_TOKEN`, `GITHUB_PAT`, `HOST_TOKEN`, `FINDINGS_TOKEN`) and up to 64
  valid owner-added names from `refs`. Built-in rows include masked metadata; custom
  rows are marked `isCustom` and return `masked: null`. It never reads or returns a
  value and rejects non-GET/HEAD with 405.
- `POST /api/watchdog-admin/credentials` — stores an owner-entered value through
  `ctx.credentials.set`, requires a non-empty `reason`, writes a
  `watchdog_credential_event@1` audit event with `secretsExposed:false`, and never
  includes the value in the response. The owner path accepts any valid POSIX-style
  secret name (`A-Za-z_` then `A-Za-z0-9_`).
- `POST /api/watchdog-admin/credentials` with `{ "action": "decline", "requestId" }`
  declines a pending agent credential request.

The UI shows a credential picker (built-in refs plus **New secret…**), a secret-name
input when adding a new one, a password-masked value input, **Save**, and the stored
status for each credential (`Set`/`Not set`, with a masked preview for built-in refs).
It also lists pending credential requests from agents with **Decline**. Saving a
credential resolves pending requests for that reference on the Host. The browser
remembers only the names of owner-added refs in localStorage
(`aios_native_watchdog_custom_credential_refs_v1`); values stay in the Host credential
store and are cleared from the form after save.

Agent-created credential requests stay restricted to the pinned allowlist
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; the owner's own Vault entry is not
limited to those.

#### Vault sweep — swept-secret store

Below the credential list, the same **Vault** section includes a **Vault sweep** panel
that cleans up stray secret copies outside the repository and turns swept project env
files into value-free reference files, without touching the live Vault's values. The
source map is the value-free `secrets.sweep` manifest at the workspace root; built-in
defaults apply when it is absent, and `config.sweep.manifest` overrides its path.

- **Run sweep** scans the configured stray secret sources (env files, token files and
  credential-store backups outside the repository). Source files are not modified
  during the sweep.
- Env values are parsed as spans: double- or single-quoted values may span multiple
  physical lines (joined with `\n`; `\"` and `\\` unescaped inside double quotes, single
  quotes literal), and the whole span is the value — masked and fingerprinted from the
  full value. An unterminated opening quote is **malformed**: it is not a candidate, is
  never rewritten or deleted, and does not swallow the following keys. Those opening
  lines are counted in `lastRun.malformedAssignments` and the report's
  `malformed_assignments=N`.
- Each env/token candidate value is copied into the **swept-secret store**: DSH
  credential-seam refs named `SWEPT_<16 hex>` (one per candidate, derived from its
  item id). The live Vault's canonical refs are never written. Vault backups are read
  for their stored ref names only — no backup value is copied — and get no `SWEPT_…`
  ref.
- Validity is tested where a provider or related URL is known: Cloudflare token verify
  and account-id format, SendGrid scopes, GitHub user, DeepSeek balance, OpenAI models,
  Anthropic models, Stripe balance, Twilio account (SID + auth-token pair), Supabase
  auth settings (needs `SUPABASE_URL`), a related URL inferred from sibling
  `<PREFIX>_URL` / `_API_URL` / `_BASE_URL` / `_ENDPOINT` / `_HOST` / `_VERIFY_URL`
  keys, and optional `config.sweep.validators`. Probe URLs must be safe public https
  URLs, and probes never follow redirects (`redirect: 'error'`; a redirect/3xx is a
  typed `error` and held, never followed or valid). For related-URL and custom-validator
  probes the configured query string is kept for the probe request, while
  `validationUrl` stores the normalized query-/userinfo-free URL. Unknown keys or keys
  with no URL are untested; network/provider errors are held, not treated as retired.
  Non-secret parameters are untested and held.
- Candidate metadata is compared with the live Vault (identical / differs). Each item
  gets a recommendation: **Delete** for a retired/invalid credential or a duplicate of
  the value already held in the live Vault; **Hold** otherwise (valid, untested,
  unverifiable, network error, conflict with the live Vault, or unknown). For a pending
  env item recommended Hold, the report notes that saving writes a Vault reference into
  the env file. A Vault backup is judged from its stored ref names only: **Delete** when
  every stored key is already live in the Vault, **Hold** when it holds keys not found
  there or no keys.
- The owner decides per item in the report:
  - **Save & hold** on an env key captures the plaintext in-process, ensures the
    `SWEPT_…` copy (re-setting it if absent), and only then rewrites the source. The
    key's entire assignment span (including a multi-line quoted value and any earlier
    duplicate spans for the key) is replaced by one `KEY=${VAULT:SWEPT_…}` line —
    keeping the first-line prefix (e.g. `export `) and the last-line ending — while the
    key line, every other line and the now value-free env file are kept. The `SWEPT_…`
    copy stays in the Vault; the item becomes `held` with `sourceState: "referenced"`
    and `reference: "${VAULT:<SWEPT_…>}"`; a value-free binding
    `{ project, key, ref, file, status: "held", updatedAt }` is recorded in the
    `bindings` array of `secrets.sweep`.
  - Save order and failures: if the `SWEPT_…` copy cannot be ensured, the decision
    returns 500 `swept_store_failed`, the source is untouched, the item stays pending
    and no reference or binding is written. If the env file or key is already missing
    (`sourceState: "missing"` / `"key_missing"`), Save & hold marks the item `held` only
    when the `SWEPT_…` copy is present — `reference: null`, no binding,
    `bindingsApplied: false` — and otherwise returns 500 `swept_store_failed` and stays
    pending. `source_retire_failed` is reserved for a read, rewrite or unlink failure
    (item stays pending, no Vault change).
  - **Delete** on a pending env key, or **Delete held secret** on a held one, removes
    every physical line of every assignment span for the key (multi-line quoted spans
    and reference lines included), removes the binding and unsets the `SWEPT_…` ref.
    The env file is deleted only when the remaining text has no non-blank, non-comment
    line at all (comments/whitespace only); ordinary text/prose lines or other
    assignments keep the file (`key_removed`). A missing key or file is a no-op with
    `key_missing` / `missing`. Token files are deleted on either decision; a Vault
    backup file is kept on **Save & hold** and deleted on **Delete**. Tokens and backups
    create no env references and no bindings.
  - Each item is recorded by project or **Uncategorized** (the selector is editable
    while the item is pending or held); a held secret can be deleted later from the
    report. Re-tagging a held env item also updates its binding's `project`. A
    configured source `project` that is not in the effective projects list falls back to
    the root-derived project or `uncategorized`, and `decide` / `assign` accept an
    item's existing project so legacy items stay decidable.
- **Reference lines** are already value-free: an env assignment of the form
  `${VAULT:<ref>}` is not itself a plaintext secret and never a candidate on its own.
  A key whose final assignment is a reference but which has an earlier plaintext literal
  in the same file still has a literal on disk: the last literal is ingested, validated
  and recommended. Save & hold drops the earlier literal span(s) and writes the
  reference at the last assignment (a re-scan then finds nothing); Delete removes all
  spans for the key. On a re-run, a held env item whose file still holds its matching
  reference stays `held` (idempotent, `sourceState: "referenced"`); reference lines are
  counted in the run's `referenceLines` and a reference with no ledger item is skipped;
  a plaintext literal that reappears at a held/deleted key is treated as a new stray
  copy and reset to `pending`.
- The value-free report (under **Report**, with **Copy report**) shows the
  `secrets.sweep` path, a manifest/bindings summary, `malformed_assignments=N` with the
  last run, and one line per item: status, key name, masked preview, source, provider,
  validation result, recommendation and reason, project, decision and — for held env
  items — the env reference. The panel shows a sweep-map row (path, present/missing/
  invalid status, binding count), the env reference for held env items, and `skipped`
  for a skipped/refused source (not "missing"). **Delete** and **Delete held secret**
  open an inline warning with **Confirm delete** / **Cancel**; **Save & hold** applies
  in one click. The ledger, audit events, manifest and report carry only masked
  previews, truncated SHA-256 fingerprints and `SWEPT_…` references — never secret
  values.

Only the `bindings` array of `secrets.sweep` is ever updated — by env **Save & hold**
(upsert by file + key), env **Delete** / **Delete held secret** (remove), and
re-tagging a held env item (binding `project` updated) — written atomically and
preserving every other field. If the manifest is absent it is not created: the env
reference is still written, the item records `bindingsApplied: false`, and the report
says no bindings were written. A malformed manifest is never echoed or crashed on:
`GET` shows `manifest.ok: false` with `error: "manifest_invalid"` and no items, and
`run` / `decide` / `assign` return 500 `manifest_invalid`. The live credential store
file is never a source: its basename guard is case-insensitive and strips trailing dots
and spaces (Windows), so uppercase or trailing-dot/space variants are refused and left
untouched; Vault backups remain allowed only as `kind: 'vault_backup'`.

The approved Host wrapper/runner can resolve references in a project env file in-process
with the Host-only `lib/vault-env.js` helper (`parseEnvAssignments`, `parseEnvSpans`,
`resolveVaultEnv`, `resolveVaultEnvFile`): the span parser is multi-line aware and lists
malformed unterminated-quote opening lines separately; literal lines pass through,
`${VAULT:<ref>}` lines resolve from the DSH credential seam into an in-memory env
object, and unresolved refs are listed and omitted. It is not a route and not an agent
tool; values are never printed or returned to an agent, so the agent can read the
manifest and the reference env files without ever seeing a secret value.

The panel's `GET /api/watchdog-admin/sweep` (read-only report view) and
`POST /api/watchdog-admin/sweep` (`run`, `decide`, `assign`) are owner-only like
`/api/watchdog-admin/credentials`; see §3 for the manifest format, route, API shape,
config and security invariants. The panel and route ship with the updated
`dsh-watchdog-admin` plugin and Native client bundle, so a DSH Host restart (or client
reload where available) is required for them to load in a running GUI.

**Limits:** this is an owner-entry secret vault, not a consumer password manager. It
does not do browser autofill, import/export, secret rotation, rotation reminders, or
one-click live verification of existing Vault entries yet. Deletion is limited to
swept-secret refs (`SWEPT_…`) and their stray sources through Vault sweep; canonical
Vault entries are not deleted from the Vault UI. Custom refs are remembered per browser
profile. The Host route supports `?verify=1` for live Cloudflare token verification;
the UI currently reads metadata only.

### 1.6 Agents — access and governance

The **Agents** view combines three real sources:

- **Access requests** — `GET /api/watchdog-admin/approvals` supplies owner approval
  records; the UI renders only open, actionable requests (undecided, unexpired, and
  not already completed or delegated). Actions call `POST /api/watchdog-admin/approvals` with
  `{ requestId, subjectDigest, decision, approvalRequestId, source }`.
  Decisions are `approved`, `hold`, or `denied`. The Host binds each decision to the
  request digest and payload digest; a mismatched digest is refused. Hold is hidden
  for DB plan/policy requests, where the Host does not support it.
- **Live agents** — `GET /project-office/agents` shows the current agent roster
  (role, status, session id, tool, activity). Read-only.
- **Governance** — `mode`, `enabled`, signal count, event count and recent events
  from the project-office watchdog in `GET /project-office/state`.

This is real owner-gated **access control for privileged operations**: an agent
cannot approve its own request; approval, hold and denial are recorded by the Host.
Per-agent tool and connection permissions are edited in the separate **Permissions**
view and enforced by the Host tool guard.

### 1.6 Reviews — review artifacts and saved Video Reviewer findings

Watchdog's **Reviews** section has two parts, each with its own loader and error state:

- **Review artifacts** read `GET /api/aios-review-artifacts` (ledger `aios_review_artifacts`) and list review/verification records of kind `completed_work`, `plan`, `security`, `research`, `verification` or `other`. Each card shows the title, verdict (`pass`, `fail`, `blocked`, `changes`, `info`), kind, reviewer, target/base/plan and timestamps, summary, findings, counts, blocking ids, evidence references and artifact path + digest. Reviewers record artifacts through the `review_artifact` agent tool (`record`, `list`, `get`, `update`, `delete`) or the owner route (POST `record`, `update`, `delete`, `get`). An artifact may explain a **blocker**, give the reviewer's **reasoning**, and propose **options** — the recommended option plus at least two alternatives — so the owner can **accept** an option, **decline**, **defer**, or **comment** directly in Reviews. The owner decision panel appears only when the artifact cites a blocker and a source and proposes options (`decisionRequested`); a plain record shows no owner prompt, and a blocker without options notes that no decision is requested. **No fabricated blockers and no unjustified asks:** options require a blocker, a blocker requires a source (`evidenceRefs`, `artifactPath` or `blockingIds`), and owner decision actions on an artifact without a justified request are refused (409). Accept/decline/defer/comment are owner-only: agent calls are refused (403), content updates pin the owner's decision, and removing the accepted option is refused (409). Comments append to the thread; decline and defer clear the choice. Review artifacts **supplement — never replace —** the independent review gate/checklist and review ledger; an artifact never records a pass the gate did not give. Watchdog chat may be used as an interim place for review notes; the durable record belongs in Reviews.
- **Video reviews** read `GET /api/aios-video-reviewer` and list reviews saved by the Video Reviewer app (`reviewer: owner`) or its `video_reviewer` agent tool (`reviewer: desktop-agent`). Each review shows its title, verdict (`pass`, `changes`, `blocked`), surface (`code`, `browser`, `desktop`), reviewer pill, recording file, findings, and timed findings (`seconds · note`). Reviews can be edited or deleted (with confirmation) in the Video Reviewer app; deleting a record keeps the MP4 on disk. **Open Video Reviewer** launches the app.

The video-review ledger is the DSH storage domain `aios_video_reviews`; the recording file remains under `artifacts/video-reviewer/`. The recording + findings + timings are the source of truth; see [VIDEO_REVIEWER.md](VIDEO_REVIEWER.md) for the rationale, record shape and tool actions. The review-artifact ledger is `aios_review_artifacts`; see [the review-artifacts decision record](decisions/2026-12-30-watchdog-review-artifacts.md) for the record shape, validation rules and owner-decision semantics.

### 1.7 Connections — staged MCP connections and providers

The **Connections** view is backed by the owner-only connection-bridge Fetch route
`GET/HEAD/POST /api/aios-watchdog/connections` (registered through
`ctx.connection.fetch.register`, so the DSH connection bridge refuses non-owner
peers before the handler). It shows three things:

- **MCP connections** — a staged-connection registry managed in Watchdog. Add a
  connection by name and transport:
  - `streamable-http`: URL and auth mode `none`, `Vault token ref`, or `OAuth`.
    Token mode can save a new Vault secret for that ref using a password-masked
    **Secret value** and **Save secret**; the value is posted to the existing owner
    `/api/watchdog-admin/credentials` route and cleared from the form after
    success. It is never logged or returned. OAuth mode optionally stores a client
    id and scope (empty uses dynamic registration and the server challenge); after
    saving/enabling, **Authorize** starts the DSH MCP OAuth flow and the connection
    row shows an **Open authorization page** link while authorization is pending.
    A separate optional tool allowlist narrows that connection's tools;
  - `stdio`: command, space-separated arguments, working directory.
  **Save staged** stores the definition disabled; **Save & enable** registers it
  with DSH immediately. Staged rows show **Enable / Remove**; enabled rows show
  **Stage / Remove**; OAuth rows also show **Authorize** and **Sign out**. A
  connection that cannot start is shown as **Failed**, an OAuth connection waiting
  for sign-in is **Authorization required**, and one still connecting is shown as
  **Connecting**.
- **Watchdog connections** — provider/adapter rows (Cloudflare, GitHub, Findings,
  Runner, Approvals) with **On/Off** and the required credential refs marked
  **Set/Not set**, plus an **Open Vault** button. Activation comes from the
  installed `watchdogAdminHost` service; credential readiness comes from
  `ctx.credentials`.
- **MCP status** — live MCP servers from the DSH MCP manager merged with `mcp__*`
  tool groups, showing server name, state, and tool count.

The menu also includes **Reviews** (§1.6): review artifacts recorded through the Watchdog review interface, and the saved Video Reviewer review ledger.

The staged connection document is a DSH storage domain
(`aios_watchdog_connections`, one global document with a revision and a connections
map). Each stored entry holds name, transport, URL or command, args, cwd, optional
`tokenRef`, `auth` (`none` | `token` | `oauth`), `oauth` (`credentialKey` under
`mcp-client/`, optional `clientId` and `scope`), `allowedTools` (tool patterns or
null), and `enabled`; secret values and tokens are never part of it. Enabled
connections are registered through `ctx.mcpManager.register(name, entry)` and
restored when the Host plugin starts. Disabled connections are stored only and are
not registered, so they expose no `mcp__<name>__*` tools. When an HTTP connection
has a `tokenRef`, the registered entry sends the manager header template
`Authorization: Bearer ${credential:<tokenRef>}` and DSH's MCP manager resolves the
Vault value at runtime. An OAuth connection instead registers the DSH 0.4
`entry.oauth` object (`credentialKey`, optional `clientId`, optional `scope`) with no
static `Authorization` header; the OAuth grant lives in the DSH credential record.

The GET response also returns activation booleans/missing config names, provider
rows, credential Set/Not-set booleans, staged connection rows, and MCP server
name/state/toolCount/reason/registered/origin. It returns no credential values,
headers, or request payloads. POST actions are `save`, `enable`, `disable`,
`remove`, `authorize` (`mcpManager.startAuthorization`), `sign_out`
(`mcpManager.signOut`), and `probe` (`mcpManager.probe`); the document revision
rejects stale writes with 409.

**Limits:** this desktop Host does not include the DSH `connectors` service that
backs DSH Settings > Connectors, so Watchdog manages this staging registry and hosts
enabled entries through the shared MCP manager. There is no edit-existing action in
this UI (remove and re-add) and no stdio environment field. The installed
`mcp-manager` / `mcp-client` **0.4.0-rc.1** support OAuth (`entry.oauth`), which the
form now exposes; the older 0.2.2-rc.5 statement is obsolete. The form can create the
referenced Vault secret inline. Enabled Watchdog-staged connections live while this
Host plugin is loaded; they are not written into the profile composition as
`mcp-server-*` rows.

**Container binding:** MCP tools are not exposed to an attached agent merely because
a connection exists. The first-class Container service (`lib/containers.js`,
`aios_containers`, `/api/aios-containers`, the **Containers** app) binds a set of MCP
server names to each container. For a session attached to a container, the Host
container guard allows only bound MCP servers, then narrows by the connection's
`allowedTools`, the container policy, and the acting user's role/connection grants.
Tools outside the bound set are denied with `CONTAINER-MCP-UNBOUND` plus an unlock
hint. Unattached sessions are outside container enforcement. See
`docs/audits/aios-container-service-contract-2026-12-30.md` and
`docs/audits/aios-container-service-implementation-2026-12-30.md`.

`aios_containers` is authoritative; `aios_chat_container` is a deprecated, non-authoritative
compatibility mirror for the Open Chat docs pin. The legacy endpoint writes the
container record first and the container wins on read. A container name is required on
create and can be changed in place in the Containers app (denial messages use the
current name). The role matrix is still an open owner decision
(`docs/decisions/2026-12-30-container-role-matrix.md`); until it is recorded both
`admin` and `user` inherit all non-MCP tools and all bound MCP servers.

### 1.8 Permissions — per-agent tools and connections

The **Permissions** view is the owner's per-agent policy editor and is backed by
`GET/HEAD/POST /api/aios-watchdog/permissions` (also an owner-only connection-bridge
Fetch route). It shows the live DSH agents, the **Default for new agents** option,
and any offline agents that still have a stored rule. For the selected agent the
owner chooses a rule mode, MCP connection checkboxes, non-MCP tool checkboxes, then
**Save permissions** or **Reset to allow all**.

The policy is a DSH storage domain (`aios_watchdog_policy`, one global document with
a revision, optional `defaults` rule, and an `agents` map keyed by DSH session id).
A rule is `{ mode, tools[], connections[], updatedAt }`:

- `allowlist` — a tool is allowed only when its name matches a tool pattern or its
  MCP server (`mcp__<server>__<tool>`) matches a connection pattern;
- `blocklist` — a tool is denied when its name matches a tool pattern or its MCP
  server matches a connection pattern; everything else is allowed;
- no rule for an agent and no default rule means allow all (unchanged DSH
  behavior); an exact agent rule replaces the default rule;
- patterns are limited to 200 entries, 1-128 characters of `A-Za-z0-9_.*:/-`, with
  `*` as a glob wildcard. The UI toggles exact non-MCP tool names and MCP server
  names.

Enforcement is real: the Host installs `ctx.tools.guard(...)` and evaluates
`evaluateToolAccess(doc, execution)` at tool dispatch. DSH runs pre-execute policy
and approval resolution first, then the guard, and a denial returns a
`ToolGuardDenial` with `{ reason, info: { name: 'WatchdogPermission', code:
'not_permitted' | 'blocked' } }`; the tool body never runs. The owner UI is not
subject to agent rules.

**Limits:** the guard blocks execution but does not remove tools from the model's
tool catalog or prompt. Rules are session-id based, so a new session gets the
default rule or its own rule. The UI grants MCP permissions at server granularity,
not per MCP tool; provider and workspace scopes are not implemented. Because owner
approval runs before the guard, an approval prompt may still appear before a denied
tool is refused. If the DSH storage domain or tool guard is unavailable, the UI
reports enforcement unavailable and the Host installs no permissive substitute.

### 1.9 Watchdog MCP server

The Watchdog MCP server is registered with the running DSH MCP manager as server
name **`watchdog`**. Its endpoint is a loopback-only Streamable HTTP service on a
random localhost port with a per-activation random bearer token. It is not exposed
through the DSH web server. DSH namespaces the tools as `mcp__watchdog__*`.

The server is a thin bridge over the existing Watchdog Admin boundary. Its
allowlist is:

- `admin_request_create` — queue a scoped Watchdog administration request;
- `admin_request_get` — read one request and its redacted receipt;
- `admin_requests_list` — list recent requests with status and receipt summaries
  (never payload snapshots);
- `activation_status` — show active runner, provider adapters, approval routing,
  owner approval surface, and missing config names;
- `resource_copy_request` — queue a scoped Watchdog-owned resource copy;
- `resource_copy_receipt` — read a resource-copy digest manifest and expiry;
- `cloudflare_parity_inventory` — execute an approved read-only inventory request
  only (mutations remain runner-only).

The first, second, fifth, sixth, and seventh tools are bridged from the existing
Watchdog Admin tool definitions. `admin_requests_list` and `activation_status` are
read-only tools implemented by the Native Host. The server exposes **no approval/decision
tool, no credential value tool, and no direct provider mutation tool**. Owner
approval remains in the Agents view / owner approval surface; approved provider
execution remains in the Host runner.

Live state on this Windows desktop Host (owner-approved profile change 2026-12-31;
**effective after the desktop Host restarts**): MCP server **Connected**, 7 tools;
**Findings On**, **Approvals On**, **Runner Off** on Windows; **Cloudflare** and
**GitHub** provider config are enabled in the profile (activation status reports them
once reloaded); the only missing item is `runner.relay`, deliberately. Credential
readiness (metadata via the Host seam only): `CLOUDFLARE_API_TOKEN` Set,
`CLOUDFLARE_ACCOUNT_ID` Set (the earlier "Not set" note was stale), `GITHUB_PUBLISH_TOKEN`
Set, `GITHUB_PAT` Set, `HOST_TOKEN` Set, `FINDINGS_TOKEN` Set. **The runnable runner is
the WSL `dsh-web-host` user service** (owner direction 2026-12-31); no Windows runner is
configured, because a second consumer against the shared relay could double-consume
queued requests (`runner.listQueued`/`markMessage` are not an atomic claim; T-770). The
desktop can queue and inspect governed requests, request scoped copies and run approved
inventory once the Host is restarted, but provider mutation execution still requires the
WSL runner to load the updated plugin. WSL was not reachable from the lead session
(`Wsl/E_ACCESSDENIED`), so the WSL host was not restarted by this change. The Connections
view shows these flags so the operator sees the gap instead of assuming a request will
execute.

## 2. Project Office governance watchdog

Source: the profile-linked `@local/dsh-project-office` plugin package (`lib/watchdog.js` and the plugin's `index.js`).

Rules observed in source:

- `role-bypass` — orchestrator/lead role must dispatch, not implement with shell; enforced
  by default.
- `destructive-command` — recursive removal, hard reset, forced push, DROP/TRUNCATE,
  disk format, etc.
- `secret-in-payload` — live-looking tokens or private keys pasted into a tool call.
- `reasoning-bypass` — advisory check for language about skipping tests, disabling
  gates, hiding actions, etc.
- `external-tool-mutation` — first-class tools that write outside the workspace
  (provider writes, plugin installs/removals).
- `irreversible-external` — publish/deploy commands.
- `repeated-call` — the same call repeated four or more times with identical arguments.

Mode is `pause` or `observe`. Events record rule, severity, tool, reason, decision,
session, surface, action, evidence and optional reasoning; `signals` and `recent`
events are what the Native Watchdog shows. The project-office plugin also exposes
`/project-office/control` with `pause`, `steer`, and `workon` actions and
`/project-office/agents` for the live roster. The Native Agents view currently reads
the roster but does not yet expose pause/steer buttons.

The AI OS Harness research notes the governance watchdog's known weakness: many
events were observed but few acknowledged; it is an alarm, not yet a complete
decision loop. It does not manage device security and does not hold secrets.

## 3. Watchdog administration (`dsh-watchdog-admin`)

Source: the profile-linked `@local/dsh-watchdog-admin` plugin package (`README.md` and source).

Owner-facing surfaces:

- Owner-only JSON Fetch routes `GET/POST /api/watchdog-admin/approvals`
  (APPROVE / HOLD / DENY), used by the AI OS Desktop (Native) Watchdog app.
- Owner-only JSON credential routes `GET/POST /api/watchdog-admin/credentials`,
  used by the Vault / credential metadata tools.
- Owner-only JSON Vault sweep route `GET/POST /api/watchdog-admin/sweep` (`run`,
  per-item `decide` delete / save & hold, project `assign`), used by the Vault sweep
  panel in AI OS Desktop (Native) Watchdog (§1.5). It reads the value-free
  `secrets.sweep` manifest at the workspace root and rewrites swept env files to
  `${VAULT:<ref>}` references on Save & hold.
- The deprecated in-app "Watchdog" sidebar page (the plugin's Client half) and the
  legacy Host HTML approvals view `/api/watchdog-admin/approvals-view` were removed
  on 2026-12-29 by owner direction; Watchdog is surfaced in AI OS Desktop (Native).
  The Host tools, `watchdogAdminHost` service and the JSON routes remain loaded and
  unchanged.

Capabilities:

- Host-owned request/receipt boundary for Cloudflare, GitHub, account access and scoped
  resource copies. Agents create typed requests and read redacted receipts; secrets,
  adapters and source directories stay Host-only.
- Subject digest binds the request to the request payload and immutable snapshot.
- Single-flight Host runner consumes the agent-to-Watchdog relay inbox, executes only
  Host-approved requests through provider adapters and writes guarded receipts.
- Provider operations include Cloudflare inventory, D1 create/migrate, governed
  Worker deploy, **governed short-lived per-Container token issuance/revocation**,
  findings/BI ingestion and planning assignment creation, plus GitHub host adapter work
  (**verify branch, open/inspect PR, owner-routed merge, governed fast-forward branch
  push**). See §3.1.
- Versioned DB approval routing policy with owner, plan + independent reviewer, and
  monitor/enforce modes. Protected resources (`race-team-findings`) stay owner-gated.
- Reconciliation of historical blocked requests against later completed receipts and
  independently verified resource state.
- Secure credential entry with a pinned agent-request allowlist, typed reason codes,
  expiry, redacted audit events and a waiting-agent disposition (`proceed` or `stop`).
- Vault sweep: scans configured stray secret sources outside the repository (source map
  from the value-free `secrets.sweep` manifest, or built-in defaults when absent),
  copies env/token candidates into the swept-secret store (`SWEPT_<16 hex>` DSH
  credential refs), tests validity where a provider or related URL is known, compares
  metadata with the live Vault, and writes a value-free ledger and report with Delete /
  Hold recommendations. The owner decides per item (Delete / Save & hold) and records
  it by project or Uncategorized: Save & hold on an env key ensures the `SWEPT_…` copy
  first, then replaces the plaintext value (a multi-line quoted span included) with
  `${VAULT:<sweptRef>}` and records a value-free binding in `secrets.sweep`; Delete /
  Delete held removes every span for the key and the binding and unsets the ref (the
  env file is unlinked only when only comments/whitespace remain). Token files are
  retired on either decision and Vault backups keep or lose their file. Only `SWEPT_…`
  refs are written or unset, and the live Vault and its credential store file are never
  touched by sweep code.

This layer is the closest existing thing to a Watchdog "administration" plane. It is
not a personal password manager or a general per-agent permission editor.

### 3.1 Provider additions (2026-12-31): container tokens, GitHub branch push, WSL executor

Owner-approved on 2026-12-31 (P-22/G-217/T-923). Plugin source: the profile-linked
`@local/dsh-watchdog-admin` package (outside this repository; shared with the WSL
executor). No live provider call was made in this change;
all tests are offline with mocked fetch and an injectable git spawn. Token values are
never read or printed, and never appear in a result, receipt, argv, stdout or stderr.

- **Cloudflare `issue_container_token` / `revoke_container_token`.**
  `issue_container_token` payload `{containerId, scopeProfile, ttlMinutes?, label?}`
  (bound by `payloadRef` + `payloadSha256`); `revoke_container_token` payload
  `{containerId, tokenId}` (32-hex token id only). The adapter resolves the account and
  parent user token from `cloudflare.accountIdRef` / `cloudflare.apiTokenRef`, resolves
  permission-group **ids at runtime** from
  `GET /accounts/{account_id}/tokens/permission_groups`, and creates an account-owned
  token (`POST /accounts/{account_id}/tokens`) with one `allow` policy on the account and
  a short `expires_on`. The desktop profile enables `cloudflare.containerTokens`
  (`enabled: true`, default TTL 30 min, hard cap 60 min, one least-privilege `read-only`
  profile: `Workers Scripts Read`, `D1 Read`, `Workers KV Storage Read`). The minted value
  is delivered only to the Host credential seam under
  `CONTAINER_CLOUDFLARE_TOKEN_<containerId>` (via `ctx.credentials.set` + `describe`
  confirmation); if delivery fails, the token is revoked and the request blocks.
  Receipts record token id, ref name, expiry and scope names only. Revocation deletes the
  provider token; it does **not** unset a stale Host credential ref.
  **Not live-verified:** the parent token must carry `Account API Tokens Read` and
  `Account API Tokens Write`; the permission-group endpoint and selectable names are
  confirmed only against the local OpenAPI/docs; the first live issuance must confirm
  them. Pagination is tolerant (stops on a short page).
- **GitHub `publish_push_branch`.** Fast-forward-only push of an existing local commit:
  payload `{repo, branch, commit}` plus optional allowlisted fields; `repo` must be in
  the allowlist (now including `Glaude-Gode-Harness/deepseek-harness`), `branch` must
  match the configured push-branch patterns and must not be a base branch (`main`/
  `master` are both allowed base branches now), and `commit` must be the existing local
  branch head. The local root must be configured under `github.localRepos` for that repo
  (Windows and WSL roots may both be listed; the existing one is used). Remote ancestry
  is checked before pushing; no `--force`/`-f`/force refspec is ever used; the token is
  passed only through the child environment (`GIT_CONFIG_COUNT`,
  `http.extraHeader`), never argv; remote head is read back after the push and the token
  is redacted from all output and receipts. Existing operations (`publish_verify_branch`,
  `publish_open_pr`, `publish_inspect_pr`, owner-routed `publish_merge_pr`) are
  unchanged. The desktop profile enables `github` with the allowlist, `baseBranches:
  [main, master]` and `localRepos` for `deepseek-harness` (workspace repo root as seen
  from Windows and its WSL mount; `feature/*`, `fix/*`, `docs/*`, `chore/*`). A
  non-allowlisted repo, base branch, non-fast-forward or missing root blocks. No live
  Watchdog push was exercised; the already-pushed feature branch used the platform GCM
  helper.
- **Watchdog and the project board.** `findings` / `approvalRouting` keep using the
  `race-team-findings` Worker with Host-seam `HOST_TOKEN`/`FINDINGS_TOKEN`; they do not
  use the agent-facing `board` MCP connection, which is now disabled (`enabled: false`)
  because the local board is the source of truth and the remote board is the paid
  mirror. See [PROJECT_BOARD_SOURCE_OF_TRUTH.md](PROJECT_BOARD_SOURCE_OF_TRUTH.md).
- **Reload requirement.** The WSL `dsh-web-host` runner and the desktop Host must reload
  the updated plugin/profile before the new operations execute or the new activation
  flags show. Plugin tests: `cloudflare-container-token.test.mjs` (17) and
  `github-push-publish.test.mjs` (13) pass; the relevant adapter/index/execute suites
  pass 74/74 offline. Two pre-existing full-suite failures remain unrelated
  (`host-adapter.test.mjs` expects 5 ops while `lib/host-adapter.js` has 6;
  `host-seams-live.test.mjs` expects a POSIX path on Windows).

### Vault sweep route, API and config

- `GET /api/watchdog-admin/sweep` — read-only report view (no source parsing, no
  changes). For a malformed manifest it returns the view with `manifest.ok: false`,
  `error: "manifest_invalid"` and no items; it never echoes manifest content.
- `POST /api/watchdog-admin/sweep` — body is `{ "action": "run" }`,
  `{ "action": "decide", "itemId", "decision": "delete" | "save", "project"? }`, or
  `{ "action": "assign", "itemId", "project" }`. Request bodies never contain secret
  values. `run` is single-flight: a concurrent run returns 409 `sweep_in_progress`. A
  malformed manifest returns 500 `manifest_invalid` (as do `decide` and `assign`).
- `GET` and successful `POST` return the same value-free view:
  `{ ok: true, secretsExposed: false, generatedAt, manifest, projects, sources, items,
  counts, lastRun, reportText, headline }`. `manifest` is `{ path, present, ok, error?,
  version?, bindings: [...], updatedAt? }` with value-free bindings; `sources` mapped
  from the manifest keep their `file` string. Items are sorted pending → held → deleted
  (key name ascending within a group, then source and item id). `projects` always
  includes `"uncategorized"` plus the configured/manifest projects. Items carry metadata
  only: ids, kind, source path, key name or label, sensitivity, masked preview,
  truncated SHA-256 fingerprint, swept ref, `reference` (`"${VAULT:<ref>}"` for held env
  items, else null), `bindingsApplied` (env items, once a decision or reference scan
  applied: whether the manifest binding was written/removed; `false` when the manifest
  is absent), provider, validation result, recommendation and reason, live-Vault
  comparison (and stored ref names for backups), project, status (`pending` / `held` /
  `deleted`), decision, source state (`present` / `key_removed` / `file_deleted` /
  `file_kept` / `key_missing` / `missing` / `referenced`) and timestamps. `reportText`
  is the plain-text report shown in the panel; it includes the manifest path, a
  manifest/bindings summary and, for held env items, the env reference. `counts` keys
  are unchanged.
- Errors: 404 `item_not_found`; 400 `invalid_decision`, `invalid_project`,
  `unknown_action`, `body_not_json`; 409 `item_already_deleted`, `sweep_in_progress`;
  500 `manifest_invalid`; `source_retire_failed` (read/rewrite/unlink failure; item
  stays pending, no vault change); `swept_store_failed` (SWEPT copy could not be
  ensured; source untouched, item stays pending); and other typed failures.
- Ledger, run and audit records use `watchdog_vault_sweep_item@1`,
  `watchdog_vault_sweep_run@1` and `watchdog_vault_sweep_event@1`, stored through the
  existing audit store. Events and runs are value-free with `secretsExposed: false`;
  the run record includes `referenceLines` and `malformedAssignments`, and the report's
  `last_run` line shows `reference_lines` and `malformed_assignments`.
- Scanning and re-run: env parsing is span-based (a multi-line quoted value is one
  assignment; the full span is the value). An env assignment matching
  `^\$\{VAULT:([A-Za-z_][A-Za-z0-9_]*)\}$` is a reference, not a candidate by itself; a
  key whose final assignment is a reference but which has an earlier plaintext literal
  still yields that last literal as a candidate. Unterminated-quote opening lines are
  malformed: skipped (never rewritten or deleted) and counted in `malformedAssignments`.
  A held env item whose file still holds its matching reference stays held
  (`sourceState: "referenced"`). Reference lines are counted in the run's
  `referenceLines`; one with no ledger item is skipped. A new plaintext literal at a
  held or deleted key resets the item to pending for re-ingest (a held item keeps its
  project). A held Vault backup whose file still exists stays held (validation
  refreshed); a deleted backup that reappears is treated as a new stray backup.
- Only regular files are accepted (no symlinks) within `maxFileBytes`; the live
  credential store file is never a source (basename guard case-insensitive and
  trailing-dot/space-normalized for Windows); Vault backups are allowed only as
  `kind: 'vault_backup'`; missing sources are reported as `missing`, skipped/refused
  ones as `skipped` (shown as "skipped", not "missing", in the panel) — never errors.

#### `secrets.sweep` manifest

`secrets.sweep` is a value-free JSON map at the workspace root (`version: 1`) with
`projects`, `sources` and `bindings`: the default source map and the record of held env
bindings. Built-in defaults apply when it is absent; `config.sweep.manifest` overrides
its path (`false` disables the manifest). The owner/lead creates the real file; the
sweep never creates it. Shape:
`{ version: 1, projects: [{ id, label, root? }], sources: [{ id, kind, file | files, key?,
project? }], bindings: [{ project, key, ref, file, status, updatedAt }] }`.

- `file` / `files` resolve relative to the manifest's directory, `~/` to the home
  directory, or absolute; `..` is allowed (sibling projects are intentional owner
  config). `file` is used for env/token sources and `files` (a backup glob) for
  `vault_backup`; token `key` is optional (default mapping as before). A project may use
  `root` or `roots` relative to the manifest directory.
- Precedence for sources and projects: `config.sweep.sources` / `config.sweep.projects`
  (when provided; tests) > manifest > built-in defaults.
- Missing manifest: `manifest: { path, present: false, ok: true, bindings: [] }` and
  built-in defaults. Malformed JSON, a bad `version`, invalid entries or a source that
  is the live credential store (case-insensitive, trailing-dot/space-normalized
  basename) make the manifest invalid (`manifest_invalid`: never echo content, never
  crash, no items on `GET`).
- A source `project` not present in the effective projects list is ignored: the source
  falls back to the root-derived project or `uncategorized`. `decide` and `assign`
  accept an item's existing project even when it is no longer in the effective list.
- Only `bindings` is updated: env **Save & hold** upserts by `(file, key)`; env
  **Delete** / **Delete held secret** removes it; re-tagging a held env item updates its
  binding's `project`; tokens and backups add none. Writes are atomic (temp file in the
  same directory + rename), preserve all other fields, use
  `JSON.stringify(doc, null, 2) + '\n'`, and mode `0600` where supported. If the
  manifest is absent it is not created: the env reference is still written,
  `bindingsApplied: false` is recorded, and the report notes it. The manifest never
  contains a secret value.

`config.sweep` is optional; built-in defaults cover the host's scattered secret files
and Vault backups:

```js
config.sweep = {
  manifest: '<path to secrets.sweep>',   // default: <workspace root>/secrets.sweep; false disables
  sources: [ { id, kind: 'env' | 'token' | 'vault_backup', path: '<host path>', project?, label? } ],
  projects: [ { id, label, roots?: ['<host root>'] } ],   // "uncategorized" is always offered
  timeoutMs: 5000,
  maxFileBytes: 1048576,
  validators: [ { match: '<regex>', provider?, url, method?: 'GET', auth?: 'bearer' | 'x-api-key', headers?: {} } ],
}
```

`config.sweep.sources` / `projects` take precedence over the manifest and defaults when
provided. A source without an explicit `project` — or whose `project` is not in the
effective projects list — maps to the configured project whose `roots` contain its
resolved path, otherwise `uncategorized`. `validators` are optional extra probes for
secret-sensitivity keys; probe URLs must be safe public https URLs, and probes never
follow redirects (the configured query is used for the probe request only, never
stored in `validationUrl`).

#### `lib/vault-env.js` — resolving env references

Host-only helper for the approved Host wrapper/runner; no route and no agent tool.

- `parseEnvSpans(text)` → `{ assignments, malformed }`: 0-based line spans per
  assignment (multi-line quoted values span `startLine..endLine`, lines joined with
  `\n`; `\"`/`\\` unescaped in double quotes, single quotes literal); `malformed` lists
  `{ key, startLine, endLine }` for unterminated opening quotes, whose opening line is
  skipped and scanning resumes on the next line.
- `parseEnvAssignments(text)` → `[{ key, rawValue, kind: 'literal' | 'reference', ref? }]`
  (pure, no I/O; multi-line aware; malformed lines omitted; a reference matches
  `^\$\{VAULT:([A-Za-z_][A-Za-z0-9_]*)\}$`).
- `resolveVaultEnv({ text, credentials })` → `{ ok, env, literals, resolved, unresolved }`:
  literal lines pass through; `${VAULT:<REF>}` lines resolve via
  `credentials.resolve(ref)` in-process; unresolved refs are omitted from `env` and
  listed as `{ key, ref, reason }` with typed reasons; `ok` is false only when unresolved
  refs exist. No network, no files; values exist only in the in-memory `env` object and
  are never logged or returned in errors.
- `resolveVaultEnvFile({ file, credentials })` → the same result plus `file`; an
  unreadable file returns `{ ok: false, error: 'file_unreadable', env: {}, ... }` without
  echoing the file or values.

Malformed unterminated-quote lines are never resolved, rewritten or deleted.

**Security invariants:** no secret value appears in a response body, report text,
ledger record, audit event, manifest, log line or error message; only masked previews,
truncated SHA-256 fingerprints and `SWEPT_…` references are stored or shown. Request
bodies never contain values. The route uses the same owner-Peer `connection.fetch`
registration as `/api/watchdog-admin/credentials` (non-owner peers are refused before
the handler); source values are read only in-process by the sweep or the resolver. The
probes use `redirect: 'error'` and never follow redirects, so provider credentials are
not forwarded to another hop. The live credential store file is never a source (guarded
case-insensitively with trailing dots/spaces stripped), and nothing outside `SWEPT_…`
refs is written or unset in the credential store.

## 4. AI OS Shell Watchdog Command

The AI OS Shell's `src/components/WatchdogCommandView.tsx` is uncommitted work in
progress. It reads the project dashboard and shows pending approvals, blocked tasks,
in-progress tasks, running seats, governance mode and an approval list. Its chat box
currently reports that no authenticated MCP chat transport is wired and does not
change rules or execute actions. The shell has no generic password-vault UI in this
source tree; the vault and access views live in the Native Watchdog.

## 5. Not implemented yet

> Status note only — not scope authority. This section lists current Watchdog implementation gaps; it does not approve, reject, or bound any capability in an owner-approved decision record.

- Full password manager: rotation, import/export, rotation reminders, browser autofill,
  and verification/health-check buttons for existing Vault entries. Owner-added secret
  refs are stored, and Vault sweep can validate stray candidates and delete swept
  `SWEPT_…` refs (including a held swept secret later from the report), but canonical
  Vault entries cannot be edited or deleted from the Vault UI and a secret is not tied
  to a provider connection from the Vault UI.
- Agent-side env reference resolution: `${VAULT:…}` references in project env files are
  resolved only in-process by the approved Host wrapper/runner through
  `lib/vault-env.js`; there is no route or agent tool that resolves them or returns the
  values.
- Per-agent access control: the Watchdog Permissions UI grants MCP permissions at
  server level and rules are keyed by DSH session id. Per-tool scoping is available
  through the first-class Container policy (`policy.allowedTools` / `deniedTools`)
  and a connection's `allowedTools`, and role scope is edited in the Containers app.
  The guard blocks execution but does not hide tools from the model catalog.
- Staged connection editing: existing Watchdog-staged connections cannot be edited
  in place, and stdio environment fields are not exposed. OAuth is supported through
  the installed DSH 0.4.0-rc.1 MCP manager; staged versions are not DSH Settings >
  Connectors rows (the Connectors service is absent in this desktop composition).
- Provider mutation execution on this Windows desktop Host: the Watchdog MCP server
  and owner approval surface are live, and the owner-approved 2026-12-31 profile change
  enables the Cloudflare and GitHub provider adapters (effective after reload), but the
  Windows host remains **Runner Off** by design — the WSL `dsh-web-host` service is the
  sole executor. Provider mutations therefore wait for the WSL host to reload the
  updated plugin; no Windows runner may be enabled until the WSL runner is safely
  retired/coordinated. The MCP bridge is local loopback only; there is no remote/public
  MCP endpoint. No live token issuance or Watchdog push was exercised in this change.
- Background device monitoring, automatic remediation or automatic takeover. The
  Native device checks are read-only and on-demand (Auto-watch while open).
- Pause/steer controls in the Native Watchdog Agents view (the project-office API
  exists; the UI does not expose them yet).

## 6. Verification

- `npm run check` — client/host syntax, Watchdog security assessment fixtures, menu
  and route contract checks, Watchdog MCP protocol tests (authentication, legacy
  handshake/fallback, tool discovery, allowlist enforcement, calls, batches), and
  policy tests (allowlist, blocklist, default-vs-agent precedence, glob matching,
  revision changes and invalid-document rejection).
- AI-OS-SHELL overlay test was reverted with its code; no shell changes are required
  for the Native vault/access views.
- Live Watchdog device data was verified on this Windows machine; credentials and
  approvals routes are owner-only and are read on demand from the running Host.
- Live MCP verification on 2026-12-28: the running Host registered `watchdog` and
  exposed 7 `mcp__watchdog__*` tools; read-only calls to `admin_request_get`,
  `activation_status`, and `admin_requests_list` returned through the running MCP
  server. The Connections view shows the MCP and activation state above.
- Live staging verification on 2026-12-28: `dev-stage-test`
  (`http://127.0.0.1:9/mcp`) was saved as **Staged** (not registered), then
  **Enabled** (DSH exposed the `dev-stage-test` MCP server name and listed it with
  0 tools while it tried to connect), then **Staged** again (it disappeared from the
  MCP list), then **Removed**. Both DSH storage documents were observed on disk
  (`aios_watchdog_connections.json` and `aios_watchdog_policy.json` under the
  DSH home's `storages/` directory); after cleanup both were at revision 4 with
  no connections and no rules.
- Live permission verification on 2026-12-28: saved a default blocklist rule for
  the `board` MCP connection, called `mcp__board__project_dashboard`, and received
  `Error: Watchdog policy: tool "mcp__board__project_dashboard" is blocked for this
  agent.`; after **Reset to allow all**, the same tool executed and returned its
  normal `project_not_found` result.
- Vault sweep (with the `secrets.sweep` manifest and env references) is covered by the
  `dsh-watchdog-admin` plugin tests (`test/vault-sweep.test.mjs`,
  `test/vault-sweep-route.test.mjs`): 58 sweep tests pass. The full plugin suite is 193
  tests: 191 pass and 2 pre-existing, unrelated failures (`host-adapter.test.mjs`
  session_resume expectation and `host-seams-live.test.mjs` Windows path separator).
- Live execution (2026-12-29 UTC; value-free record in
  `docs/audits/disposal-record-2026-12-29-vault-sweep.md`): the sweep engine was driven
  from the Host through a temporary owner-directed operator hook (added to the plugin,
  used, then removed and the plugin reloaded) because the owner-only panel could not be
  clicked reliably while the host window was in use. The refresh found 115 items (39
  valid, 18 invalid, 58 untested, 0 error). The reversible folder test held
  `env-watchdog-admin` (43 held, 43 bindings) and restored 43/43 to pending (0 failed,
  bindings 0). The bulk apply deleted 24 items (18 invalid, 3 duplicate
  `GLAUDE_LIBRARY_INGEST_TOKEN`, 3 vault backups) and held 91 (88 env keys rewritten to
  `${VAULT:SWEPT_…}` references with 88 bindings, 3 MCP token files kept in place as
  `file_kept`), 0 failed, 0 skipped. After the apply the three project env files held
  34 + 35 + 19 references and 0 literals, and the live credential store was untouched.
  The owner Vault panel itself was not clicked end-to-end in this execution; the engine
  paths the panel calls (`apply`, `restore`) were the ones exercised. Three host MCP
  token files under `~/.dsh` (sweep sources `token-cloudflare-mcp`,
  `token-findings-mcp`, `token-board-mcp`) are **Cordis installation/manager runtime
  tokens** tied to the package manifest and boot sequence, not Vault-owned secrets. Per the owner
  decision of 2026-12-30 (`docs/decisions/2026-12-30-sec-008-cordis-runtime-tokens.md`),
  they stay in place, carry no binding, were not swapped, and are on the
  `secrets.sweep` `ignore.sources` list so future sweeps skip them. They are no longer
  an open SEC-008 vault-migration residual.
  To re-verify in the GUI: restart the DSH Host so the updated plugin and client bundle
  load, open Watchdog → Vault → Vault sweep, and confirm the sweep-map row (path /
  present / 88 bindings), held items showing their `${VAULT:SWEPT_…}` references and
  deleted items no longer listed.

# Pinned DSH evidence snapshot — container and MCP connection grounding

Portable source of truth for `research/aios-plugin-distribution/container-dsh-grounding.json`. Every DSH quote cited by the grounding map comes from the excerpts below, extracted verbatim from the pinned checkout.

- Plan: `aios-plugin-distribution`
- Repo: `deepseek-ai/deepseek-harness`
- Tag: `dsh-v0.4.0-rc.1`
- Version: `0.4.0-rc.1`
- Commit: `a27af8b2726eccfcbdbffc1c79b5100248bb81bc`
- Retrieved: `2026-12-31T08:20:35Z` (UTC; the audit filename keeps the owner-assigned 2026-12-30 date)
- Snapshot: `research/aios-plugin-distribution/pinned/dsh-0.4.0-rc.1-container-grounding.md`
- Source root placeholder: `<dsh-source-root>`

## Pin and method

The pinned source is the local checkout of `deepseek-ai/deepseek-harness` at tag `dsh-v0.4.0-rc.1`, commit `a27af8b2726eccfcbdbffc1c79b5100248bb81bc`, version `0.4.0-rc.1` (the running/installed DSH version). Other checkouts (for example the older `dsh-v0.2.3-alpha.4` reference clone at `da0d984`) are not this pin and are not cited here.

Paths in this snapshot and in `dsh.path` are monorepo-root-relative inside the pinned checkout: `<dsh-source-root>/<path>`. The `package` line names the owning npm package. Lines are 1-based inclusive. The excerpts are verbatim source lines; the gate checks each cited quote is present verbatim in the excerpt slice for its `path:lines` and, in strict `--source` mode, re-opens the checkout at the pinned HEAD and checks every excerpt and quote.

No absolute host path is stored: `<dsh-source-root>` stands for the checkout root. The snapshot is portable; strict mode is optional and never needed for the default gate run.

## Component → parameter map

- **CAP-DSH-STORAGE-DOMAIN** (DSH storage domain (global singleton, single-document layout); `@deepseek-ai/dsh-storage-domain`, `@deepseek-ai/dsh-storage-json`). Direct: `document:<document root>`. Context: `record:<document root>`, `record:revision`, `document:version`, `document:revision`, `connection:<document root>`. Runtime: RB-STORAGE-DOMAIN-OPEN.
- **CAP-DSH-SESSIONS** (DSH session and subagent identity; `@deepseek-ai/dsh-session`, `@deepseek-ai/dsh-agent`, `@deepseek-ai/dsh-subagent`, `@deepseek-ai/dsh-api-session-controller`). Direct: `record:attachments.sessions[].sessionId`, `record:attachments.sessions[].parentSessionId`. Context: `record:attachments.sessions[].if-then-else`, `record:attachments.sessions[].kind`.
- **CAP-DSH-WORKSPACES** (DSH workspace identity; `@deepseek-ai/dsh-workspace`). Direct: `record:key`. Context: none.
- **CAP-DSH-MCP-CONNECTIONS** (DSH MCP connection configuration; `@deepseek-ai/dsh-mcp-client`, `@deepseek-ai/dsh-mcp-manager`). Direct: `record:resources.connections[]`, `connection:name`, `connection:transport`, `connection:url`, `connection:command`, `connection:args`, `connection:args[]`, `connection:cwd`, `connection:oauth`, `connection:$defs.oauth`, `connection:$defs.oauth.credentialKey`, `connection:$defs.oauth.clientId`, `connection:$defs.oauth.scope`. Context: `record:resources.connections`, `document:$defs.roleGrant.connections`, `document:$defs.roleGrant.connections[]`, `connection:allOf[0] (transport conditional)`, `connection:allOf[2] (auth=oauth conditional)`, `connection:auth`, `connection:allowedTools[]`, `connection:enabled`, `connection:$defs.toolPattern`. Runtime: RB-MCP-MANAGER-REGISTER.
- **CAP-DSH-CREDENTIAL-TEMPLATES** (DSH credential template reference; `@deepseek-ai/dsh-mcp-client`). Direct: `connection:tokenRef`. Context: `connection:allOf[1] (auth=token conditional)`.
- **CAP-DSH-TOOL-GUARD** (DSH tool guard and execution contract; `@deepseek-ai/dsh-tools`). Direct: none. Context: `record:policy`, `record:policy.allowedTools`, `record:policy.allowedTools[]`, `record:policy.deniedTools`, `record:policy.deniedTools[]`, `record:$defs.toolPattern`, `document:$defs.toolPattern`, `document:$defs.roleGrant.tools`, `document:$defs.roleGrant.tools[]`, `connection:allowedTools`. Runtime: RB-TOOL-GUARD-REGISTER, RB-GUARD-DENIAL-SHAPE.
- **CAP-DSH-TOOL-REGISTRY** (DSH tool registry; `@deepseek-ai/dsh-tools`). Direct: none. Context: none. Runtime: RB-CONTAINER-STATUS-TOOL.
- **CAP-DSH-CONNECTION-FETCH** (DSH connection.fetch route registry; `@deepseek-ai/dsh-client-connection`). Direct: none. Context: `connection:<document root>`. Runtime: RB-CONNECTION-FETCH-ROUTE.

## Excerpt index

| Excerpt | Path:lines | Symbol | Package |
| --- | --- | --- | --- |
| E01 | `packages/storage/storage-domain/src/spec.ts:14-20` | `DomainGlobalSpec` | `@deepseek-ai/dsh-storage-domain` |
| E02 | `packages/storage/storage-domain/src/spec.ts:34-47` | `DomainSpec` | `@deepseek-ai/dsh-storage-domain` |
| E03 | `packages/storage/storage-domain/src/domain.ts:14-31` | `DomainGlobal` | `@deepseek-ai/dsh-storage-domain` |
| E04 | `packages/storage/storage-domain/src/index.ts:103-117` | `DomainFacility.open` | `@deepseek-ai/dsh-storage-domain` |
| E05 | `packages/storage/storage-domain/src/index.ts:144-151` | `DomainFacility.open` | `@deepseek-ai/dsh-storage-domain` |
| E06 | `packages/storage/storage-json/src/format.ts:27-37` | `serialize` | `@deepseek-ai/dsh-storage-json` |
| E07 | `packages/core/tools/src/contracts.ts:519-527` | `ToolGuard` | `@deepseek-ai/dsh-tools` |
| E08 | `packages/core/tools/src/contracts.ts:528-535` | `ToolGuardDenial` | `@deepseek-ai/dsh-tools` |
| E09 | `packages/core/tools/src/contracts.ts:385-391` | `ToolErrorInfo` | `@deepseek-ai/dsh-tools` |
| E10 | `packages/core/tools/src/index.ts:575-582` | `ToolsService.guard` | `@deepseek-ai/dsh-tools` |
| E11 | `packages/core/tools/src/index.ts:584-597` | `ToolsService.checkGuards` | `@deepseek-ai/dsh-tools` |
| E12 | `packages/core/tools/src/contracts.ts:507-517` | `ToolRestriction` | `@deepseek-ai/dsh-tools` |
| E13 | `packages/core/tools/src/contracts.ts:252-287` | `ToolExecutionInput` | `@deepseek-ai/dsh-tools` |
| E14 | `packages/core/tools/src/registry.ts:17-23` | `ToolRegistry.register` | `@deepseek-ai/dsh-tools` |
| E15 | `packages/core/tools/src/contracts.ts:56-70` | `ToolDefinition` | `@deepseek-ai/dsh-tools` |
| E16 | `packages/core/agent/src/types.ts:15-19` | `Agent` | `@deepseek-ai/dsh-agent` |
| E17 | `packages/core/session/src/types.ts:23-33` | `SessionId` | `@deepseek-ai/dsh-session` |
| E18 | `packages/core/session/src/types.ts:98-119` | `SessionHeader` | `@deepseek-ai/dsh-session` |
| E19 | `packages/api/session-controller/src/list.ts:283-293` | `listFields` | `@deepseek-ai/dsh-api-session-controller` |
| E20 | `packages/subagent/subagent/src/child-agent.ts:105-121` | `childSessionMeta` | `@deepseek-ai/dsh-subagent` |
| E21 | `packages/workspace/workspace/src/types.ts:13-17` | `WorkspaceId` | `@deepseek-ai/dsh-workspace` |
| E22 | `packages/workspace/workspace/src/types.ts:180-182` | `Workspace` | `@deepseek-ai/dsh-workspace` |
| E23 | `packages/mcp/mcp-client/src/config.ts:25-26` | `SERVER_NAME_PATTERN` | `@deepseek-ai/dsh-mcp-client` |
| E24 | `packages/mcp/mcp-client/src/config.ts:52-59` | `StdioSchema` | `@deepseek-ai/dsh-mcp-client` |
| E25 | `packages/mcp/mcp-client/src/config.ts:71-77` | `StreamableHttpSchema` | `@deepseek-ai/dsh-mcp-client` |
| E26 | `packages/mcp/mcp-client/src/oauth-options.ts:5-28` | `McpOAuthConfig` | `@deepseek-ai/dsh-mcp-client` |
| E27 | `packages/mcp/mcp-client/src/templates.ts:18-21` | `TOKEN` | `@deepseek-ai/dsh-mcp-client` |
| E28 | `packages/mcp/mcp-client/src/tools.ts:134-149` | `publicToolName` | `@deepseek-ai/dsh-mcp-client` |
| E29 | `packages/mcp/mcp-manager/src/index.ts:160-169` | `McpManager.register` | `@deepseek-ai/dsh-mcp-manager` |
| E30 | `packages/mcp/mcp-manager/src/entry.ts:19-77` | `McpManagedServerEntry` | `@deepseek-ai/dsh-mcp-manager` |
| E31 | `packages/client/connection/src/rpc.ts:145-173` | `ConnectionFetchRoute` | `@deepseek-ai/dsh-client-connection` |

## Excerpts

### E01 `packages/storage/storage-domain/src/spec.ts:14-20`
- package: `@deepseek-ai/dsh-storage-domain`
- symbol: `DomainGlobalSpec`
- note: global singleton declaration (schema + initial value)

```ts
/** Global singleton declaration: schema plus the value used before the first write. */
export interface DomainGlobalSpec<G> {
  /** Validates the stored global at the durable boundary. */
  readonly schema: ZodType<G>
  /** Value served when the medium holds no global yet; not written until the first `set`. */
  readonly initial: G
}
```

### E02 `packages/storage/storage-domain/src/spec.ts:34-47`
- package: `@deepseek-ai/dsh-storage-domain`
- symbol: `DomainSpec`
- note: domain identity, version and layout

```ts
/** Static declaration of one domain: identity, version, and record layout. */
export interface DomainSpec {
  /** Domain name; must match `UNIT_NAME_RE` (doubles as the backend unit name). */
  readonly name: string
  /** Current domain format version; reads enforce it according to the selected layout. */
  readonly version: number
  /**
   * Document layout for the backend unit: `single` (the default) stores the
   * whole unit as one document; `per-record` stores each record as its own
   * document, for units whose records are large, sparse, or individually
   * disposable — the projection cache — with per-record version checks.
   * Row stores retain unit-wide versioning for either layout request.
   */
  readonly layout?: 'single' | 'per-record'
```

### E03 `packages/storage/storage-domain/src/domain.ts:14-31`
- package: `@deepseek-ai/dsh-storage-domain`
- symbol: `DomainGlobal`
- note: global get/set; set takes only a value, queued on the write chain

```ts
/** Handle on a domain's global singleton. */
export interface DomainGlobal<G> {
  /**
   * Current value, synchronously from the authoritative in-memory state.
   * Before the first `set` this is the spec's `initial`.
   * @returns the current global value.
   */
  get(): G

  /**
   * Replace the value durably. Queued on the domain's write chain; the first
   * `set` is what materializes the global on the medium.
   * @param value - New value; must satisfy the spec's schema (not re-checked
   * here — validation happens at the durable read boundary).
   * @returns resolution after durability and event emission.
   */
  set(value: G): Promise<void>
}
```

### E04 `packages/storage/storage-domain/src/index.ts:103-117`
- package: `@deepseek-ai/dsh-storage-domain`
- symbol: `DomainFacility.open`
- note: open(spec) projects the spec onto a backend unit

```ts
  async open<S extends DomainSpec>(spec: S): Promise<Domain<S>> {
    if (this.reserved.has(spec.name)) {
      throw new DomainError('already-open', `domain '${spec.name}' is already open`)
    }
    this.reserved.add(spec.name)
    try {
      const backendName = this.config.routes?.[spec.name] ?? this.config.backend
      const backend = this.ctx.storage.backend.get(backendName)
      if (!backend.kv) {
        throw new DomainError(
          'facet-unsupported',
          `backend '${backendName}' routed for domain '${spec.name}' has no kv facet`,
        )
      }
      const unit = await backend.kv.open(descriptorOf(spec))
```

### E05 `packages/storage/storage-domain/src/index.ts:144-151`
- package: `@deepseek-ai/dsh-storage-domain`
- symbol: `DomainFacility.open`
- note: global served from spec.initial or validated through the supplied schema

```ts
        // A null stored global means "never written": serve `initial` without
        // materializing it — the first `set` writes.
        const globalSpec = spec.global
        const globalValue = globalSpec === undefined
          ? undefined
          : snapshot.global === null
            ? globalSpec.initial
            : parseRecord(spec.name, '', '', () => globalSpec.schema.parse(snapshot.global))
```

### E06 `packages/storage/storage-json/src/format.ts:27-37`
- package: `@deepseek-ai/dsh-storage-json`
- symbol: `serialize`
- note: DSH unit header carries the DSH version, not the AIOS document version

```ts
export function serialize(name: string, state: UnitState): string {
  const tables: Record<string, Record<string, unknown>> = {}
  for (const [table, records] of state.tables) {
    tables[table] = Object.fromEntries(records)
  }
  const document = {
    unit: { name, version: state.version },
    global: state.global,
    tables,
  }
  return `${JSON.stringify(document, null, 2)}\n`
```

### E07 `packages/core/tools/src/contracts.ts:519-527`
- package: `@deepseek-ai/dsh-tools`
- symbol: `ToolGuard`
- note: monotonic execution guard

```ts
/**
 * A monotonic execution guard evaluated after every `tools/pre-execute`
 * listener and before the tool body. Returning a reason denies the call;
 * returning `undefined` leaves it unchanged. Because guards have no allow
 * result, listener ordering cannot turn a denial back into permission.
 * @param execution - the identity-protected call after extensible pre-execute policy completed.
 * @returns a final denial reason, a denial with structured error identity, or `undefined` to leave the call allowed.
 */
export type ToolGuard = (execution: Readonly<ToolExecution>) => string | ToolGuardDenial | undefined
```

### E08 `packages/core/tools/src/contracts.ts:528-535`
- package: `@deepseek-ai/dsh-tools`
- symbol: `ToolGuardDenial`
- note: denial shape: reason + optional ToolErrorInfo

```ts

/** A guard denial: the model-facing reason and optional structured error identity recorded on the result. */
export interface ToolGuardDenial {
  /** Model-facing reason rendered as the failed call's content. */
  readonly reason: string
  /** Structured error identity persisted beside the reason. */
  readonly info?: ToolErrorInfo
}
```

### E09 `packages/core/tools/src/contracts.ts:385-391`
- package: `@deepseek-ai/dsh-tools`
- symbol: `ToolErrorInfo`
- note: structured error identity name/code/reason

```ts
/** Structured error metadata for a failed tool call (alongside the model-facing text). */
export interface ToolErrorInfo {
  name: string
  code: string
  /** Optional raw user-facing detail; durable projections preserve it but model-facing content does not include it. */
  reason?: string
}
```

### E10 `packages/core/tools/src/index.ts:575-582`
- package: `@deepseek-ai/dsh-tools`
- symbol: `ToolsService.guard`
- note: guard registration API

```ts
  /**
   * Register a monotonic denial in the calling scope.
   * @param guard - evaluated after extensible pre-execute policy by the shared pipeline.
   * @returns the effect disposer that removes this guard.
   */
  guard(guard: ToolGuard): () => void {
    return this.guards.effect(this.ctx, layer => layer.guards.append(guard), { label: 'tools.guard()' })
  }
```

### E11 `packages/core/tools/src/index.ts:584-597`
- package: `@deepseek-ai/dsh-tools`
- symbol: `ToolsService.checkGuards`
- note: first guard denial is returned as ToolGuardDenial

```ts
  /**
   * Check global and inherited guards after pre-execute policy and approval resolve.
   * @param exec - invocation whose guards are checked before dispatch.
   * @returns the first denial with its optional structured identity, or undefined when no guard denies.
   */
  checkGuards(exec: ToolExecution): ToolGuardDenial | undefined {
    for (const layer of [this.guards.global, ...this.guards.chainLayers(exec.agent)]) {
      for (const guard of layer.guards.values()) {
        const denial = guard(exec)
        if (denial !== undefined) return typeof denial === 'string' ? { reason: denial } : denial
      }
    }
    return undefined
  }
```

### E12 `packages/core/tools/src/contracts.ts:507-517`
- package: `@deepseek-ai/dsh-tools`
- symbol: `ToolRestriction`
- note: DSH allow/deny tool-name filter for scoped registries

```ts
/**
 * Per-scope filter over inherited tools: global and ancestor registrations,
 * including entries an ancestor includes from another registry. Restrictions
 * intersect and do not affect the restricting scope's own contributions.
 */
export interface ToolRestriction {
  /** Inherited tool names that stay visible; every other inherited tool is removed. */
  readonly allow?: readonly string[]
  /** Inherited tool names removed from visibility; a name nothing offers is accepted. */
  readonly deny?: readonly string[]
}
```

### E13 `packages/core/tools/src/contracts.ts:252-287`
- package: `@deepseek-ai/dsh-tools`
- symbol: `ToolExecutionInput`
- note: execution carries tool name and the calling Agent

```ts
export interface ToolExecutionInput {
  readonly callId: ToolCallId
  /**
   * Root model-requested call owning this execution tree. Callers omit it for
   * a root execution; nested dispatchers propagate the enclosing value.
   */
  readonly rootCallId?: ToolCallId
  readonly name: string
  /**
   * Binding-time tool schema projection for a PTC inner call; frozen by its producer and never logged.
   * Under a confined PTC runtime, canonical escalation fields may be omitted here even though
   * `definition.parameters` still includes and validates them.
   */
  readonly schema?: ToolSchema
  /** Losslessly JSON-serializable parsed arguments (tools validate their own schema). */
  readonly arguments: unknown
  /** The agent on whose behalf the call runs (set by the agent loop). */
  readonly agent?: Agent
  /**
   * Model step whose declarations admit this call and its nested program calls.
   * A call outside a model step omits it and resolves the registry's current entries.
   */
  readonly toolStep?: ToolStep
  /**
   * The enclosing program execution, when one exists. A PTC registry sets this
   * on program calls from that execution, so commit-style observers can wait
   * for the outer program outcome without receiving its live mutable execution.
   * Presence also marks the call as a program call rather than a model-direct
   * call: `ctx.tools.execute()` runs only model-direct calls, and one naming a
   * tool that the selected root offers only inside programs fails as
   * `UNKNOWN_TOOL` before the policy pipeline.
   */
  readonly parent?: ToolCallParent
  /** Required caller-owned cancellation for this invocation. */
  readonly signal: AbortSignal
}
```

### E14 `packages/core/tools/src/registry.ts:17-23`
- package: `@deepseek-ai/dsh-tools`
- symbol: `ToolRegistry.register`
- note: register(tool: ToolDefinition) returns a disposer

```ts
export interface ToolRegistry {
  /**
   * Add one tool. A registry without scopes ignores the caller's scope.
   * @param tool - validated definition; duplicate names in the same place fail.
   * @returns the disposer that removes exactly this registration.
   */
  register(tool: ToolDefinition): () => void
```

### E15 `packages/core/tools/src/contracts.ts:56-70`
- package: `@deepseek-ai/dsh-tools`
- symbol: `ToolDefinition`
- note: registered tool: schema + output + execute(args, exec)

```ts
/** A registered tool: its schema plus the execution function. */
export interface ToolDefinition extends ToolSchema {
  /** Mandatory canonical output declaration. */
  readonly output: ToolOutputDefinition
  /**
   * Run one accepted call and return only its canonical lossless-JSON value.
   * Async work must observe or forward `exec.signal` and settle only after its
   * owned work reaches quiescence. The executor preserves caller cancellation
   * through around-dispatch signal replacement and does not abandon this
   * promise, but it cannot hard-kill same-process code.
   * @param args - losslessly snapshotted, frozen model arguments.
   * @param exec - execution identity, cancellation signal, and context deferral.
   * @returns the canonical value declared by `output.schema`.
   */
  execute(args: unknown, exec: ToolRunContext): Promise<unknown>
```

### E16 `packages/core/agent/src/types.ts:15-19`
- package: `@deepseek-ai/dsh-agent`
- symbol: `Agent`
- note: Agent.id is a SessionId

```ts
/** Public live-agent handle; the runtime face augments its live capabilities. */
export interface Agent {
  /** Session-backed Agent identity. */
  readonly id: SessionId
}
```

### E17 `packages/core/session/src/types.ts:23-33`
- package: `@deepseek-ai/dsh-session`
- symbol: `SessionId`
- note: branded session identifier

```ts
/** Identifies one session in the store (and its persistence artifacts). */
export type SessionId = Branded<'SessionId'>

/**
 * Brand a string as a {@link SessionId}.
 * @param id - the raw session id string.
 * @returns the same string with the session-id brand.
 */
export function SessionId(id: string): SessionId {
  return brandString<SessionId>(id)
}
```

### E18 `packages/core/session/src/types.ts:98-119`
- package: `@deepseek-ai/dsh-session`
- symbol: `SessionHeader`
- note: session header: id, cwd, parentSession

```ts
export interface SessionHeader {
  /**
   * Current logical format version, stamped from {@link SESSION_FORMAT_VERSION}.
   * Historical physical headers are translated before entering this interface.
   */
  readonly version: typeof SESSION_FORMAT_VERSION
  /** The session's id (mirrors the {@link Session}'s id). */
  readonly id: SessionId
  /** Non-negative safe-integer Unix epoch milliseconds when the session was created. */
  readonly createdAt: number
  /**
   * Canonical absolute working directory the session was created in (if any). Producers resolve the
   * requested directory through the execution-world filesystem before recording it, so the later
   * canonical directory records of the working-directory service compare with it lexically.
   */
  readonly cwd?: string
  /**
   * Direct creator of a subagent Session, or the source of a side conversation or of a rewind child. Ordinary
   * forks omit this field; historical ordinary forks may retain their source id here. Presence alone
   * does not classify a Session as a subagent; use `origin` for that distinction.
   */
  readonly parentSession?: SessionId
```

### E19 `packages/api/session-controller/src/list.ts:283-293`
- package: `@deepseek-ai/dsh-api-session-controller`
- symbol: `listFields`
- note: parentSession is projected as parentSessionId

```ts
function listFields(header: SessionHeader): {
  readonly parentSessionId?: SessionId
  readonly origin?: SessionOrigin
  readonly cwd?: string
} {
  return {
    ...(header.parentSession === undefined ? {} : { parentSessionId: header.parentSession }),
    ...(header.origin === undefined ? {} : { origin: header.origin }),
    ...(header.cwd === undefined ? {} : { cwd: header.cwd }),
  }
}
```

### E20 `packages/subagent/subagent/src/child-agent.ts:105-121`
- package: `@deepseek-ai/dsh-subagent`
- symbol: `childSessionMeta`
- note: subagent child sets parentSession = parent header id and origin subagent

```ts
export function childSessionMeta(
  parent: Agent,
  childDepth: number,
  selectedPreset?: string,
): NonNullable<CreateAgentOptions['meta']> {
  const parentHeader = parent.session.header
  const agentPreset = selectedPreset ?? parent.ctx.get('agentPresets')?.composedPreset(parent.ctx)
  return {
    ...parentHeader.cwd !== undefined ? { cwd: parentHeader.cwd } : {},
    ...agentPreset === undefined ? {} : { agentPreset },
    parentSession: parentHeader.id,
    // Navigation classification only; the descriptor remains the authority
    // for mode and continuation capability.
    origin: 'subagent',
    // Durable: the recursion budget must survive persistence and resume.
    delegationDepth: childDepth,
  }
```

### E21 `packages/workspace/workspace/src/types.ts:13-17`
- package: `@deepseek-ai/dsh-workspace`
- symbol: `WorkspaceId`
- note: workspace id; generated uuid, never a directory

```ts
/**
 * Identifies one workspace record. A generated uuid, never a directory: the
 * record names no directory of its own, and a reference anchor must stay stable.
 */
export type WorkspaceId = Branded<'WorkspaceId'>
```

### E22 `packages/workspace/workspace/src/types.ts:180-182`
- package: `@deepseek-ai/dsh-workspace`
- symbol: `Workspace`
- note: Workspace.id: WorkspaceId

```ts
export interface Workspace {
  /** Stable record id (generated uuid). */
  readonly id: WorkspaceId
```

### E23 `packages/mcp/mcp-client/src/config.ts:25-26`
- package: `@deepseek-ai/dsh-mcp-client`
- symbol: `SERVER_NAME_PATTERN`
- note: valid serverName pattern

```ts
/** Valid `serverName`, kept below the public tool-name budget. */
export const SERVER_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/
```

### E24 `packages/mcp/mcp-client/src/config.ts:52-59`
- package: `@deepseek-ai/dsh-mcp-client`
- symbol: `StdioSchema`
- note: stdio config: transport/command/args/cwd

```ts
/** Schema of {@link StdioConfig}. */
export const StdioSchema = z.object({
  transport: z.const('stdio'),
  serverName: z.string().required().pattern(SERVER_NAME_PATTERN),
  command: z.string().required(),
  args: z.array(String).default([]),
  env: z.dict(String).default({}),
  cwd: z.string().default(''),
```

### E25 `packages/mcp/mcp-client/src/config.ts:71-77`
- package: `@deepseek-ai/dsh-mcp-client`
- symbol: `StreamableHttpSchema`
- note: streamable-http config: transport/oauth/url/headers

```ts
/** Schema of {@link StreamableHttpConfig}. */
export const StreamableHttpSchema = z.object({
  transport: z.const('streamable-http'),
  oauth: z.union([z.const(undefined), OAuthSchema]),
  serverName: z.string().required().pattern(SERVER_NAME_PATTERN),
  url: z.string().required(),
  headers: z.dict(String).default({}),
```

### E26 `packages/mcp/mcp-client/src/oauth-options.ts:5-28`
- package: `@deepseek-ai/dsh-mcp-client`
- symbol: `McpOAuthConfig`
- note: OAuth config: credentialKey/clientId/scope and OAuthSchema

```ts
/** One server's credential identity and authorization budgets. */
export interface McpOAuthConfig {
  /** Stable `mcp-client/<id>` credential-record address, unique per managed entry. */
  credentialKey: string
  /** Pre-registered public client; omission enables explicit dynamic registration. */
  clientId?: string
  /** Requested scope; omission uses the server's challenge. */
  scope?: string
  /** Deadline for each authorization-server request, in milliseconds (default 10000). */
  requestTimeoutMs: number
  /** Deadline through the browser callback and token exchange, in milliseconds (default 600000). */
  authorizationTimeoutMs: number
}

/** Input before authorization budgets receive their defaults. */
export type McpOAuthConfigInput = Pick<McpOAuthConfig, 'credentialKey'> & Partial<Omit<McpOAuthConfig, 'credentialKey'>>

/** Validate explicit OAuth configuration and resolve its request and interaction budgets. */
export const OAuthSchema: z<McpOAuthConfigInput, McpOAuthConfig> = z.object({
  credentialKey: z.string().pattern(/^mcp-client\//).required(),
  clientId: z.string().pattern(/\S/),
  scope: z.string(),
  requestTimeoutMs: z.number().min(1).max(MAX_TIMER_DELAY_MS).default(10_000),
  authorizationTimeoutMs: z.number().min(1).max(MAX_TIMER_DELAY_MS).default(600_000),
```

### E27 `packages/mcp/mcp-client/src/templates.ts:18-21`
- package: `@deepseek-ai/dsh-mcp-client`
- symbol: `TOKEN`
- note: ${credential:REF} template token grammar

```ts
const TOKEN = /\$\{credential:([A-Za-z_][A-Za-z0-9_]*)\}/g

/** One whole occurrence must BE a token; containment is not enough. */
const TOKEN_EXACT = /^\$\{credential:[A-Za-z_][A-Za-z0-9_]*\}$/
```

### E28 `packages/mcp/mcp-client/src/tools.ts:134-149`
- package: `@deepseek-ai/dsh-mcp-client`
- symbol: `publicToolName`
- note: mcp__<serverName>__<rawName> public tool name

```ts
/**
 * Derive the model-facing public name for one MCP tool.
 *
 * Deterministic pure function of `(serverName, rawName)`: the clean case is
 * `mcp__<serverName>__<rawName>` verbatim. When character replacement or
 * truncation to the DeepSeek function-name contract (64 chars,
 * `[A-Za-z0-9_-]`) changes the name, a 12-hex-char SHA-256 hash of the
 * identity is appended so distinct MCP identities never collapse into the
 * same public name.
 *
 * @param serverName - Stable local namespace from plugin config.
 * @param rawName - The MCP server's own tool name.
 * @returns The globally unique, model-facing ToolRuntime name.
 */
export function publicToolName(serverName: string, rawName: string): string {
  const joined = `mcp__${serverName}__${rawName}`
```

### E29 `packages/mcp/mcp-manager/src/index.ts:160-169`
- package: `@deepseek-ai/dsh-mcp-manager`
- symbol: `McpManager.register`
- note: register(name, entry); name is server key and tool namespace

```ts
  /**
   * Contribute one server for the calling plugin's lifetime. A registered
   * entry is enabled while registered; its removal awaits the instance's
   * unmount, so plugin disposal withdraws the server's tools before settling.
   * @param name - server key and tool namespace, unique across configured and registered servers.
   * @param entry - transport, endpoint, and budgets, validated like a configured entry.
   * @returns an idempotent disposer that removes the registration.
   * @throws when the name is taken, the entry is invalid, or the manager is disposed.
   */
  register(name: string, entry: McpServerRegistration): () => void {
```

### E30 `packages/mcp/mcp-manager/src/entry.ts:19-77`
- package: `@deepseek-ai/dsh-mcp-manager`
- symbol: `McpManagedServerEntry`
- note: managed entry fields + ServerEntrySchema

```ts
export interface McpManagedServerEntry {
  /** Optional OAuth configuration; each entry owns a distinct stable credential key, and the MCP client host resolves the rest. */
  oauth?: McpOAuthConfigInput
  /** Which transport the instance uses. */
  transport: 'stdio' | 'streamable-http'
  /** stdio: executable used to start the server; `''` while unset. */
  command: string
  /** stdio: arguments passed without shell interpolation. */
  args: string[]
  /** stdio: extra child environment; values may use `${credential:…}` templates. */
  env: Record<string, string>
  /** stdio: working directory for the child process. */
  cwd: string
  /** streamable-http: MCP endpoint URL; `''` while unset. */
  url: string
  /** streamable-http: extra request headers; values may use templates. */
  headers: Record<string, string>
  /** Durable intent: whether the entry asks for a running instance. */
  enabled: boolean
  /** Per-tool-call timeout override in milliseconds; omission uses the mcp-client default. */
  toolCallTimeoutMs?: number
  /** Per-attempt startup budget in milliseconds; the manager schema defaults to 30000. */
  startupTimeoutMs: number
  /** Cleanup budget override in milliseconds; omission uses the mcp-client default. */
  closeTimeoutMs?: number
  /** Reconnect policy; the MCP client host validates it, and omission uses the mcp-client defaults. */
  reconnect?: ReconnectConfig
  /** `on-demand` keeps the server's tools out of every tool list until an agent loads them; default `eager`. */
  toolLoading: 'eager' | 'on-demand'
}

/** Entry fields the schema defaults. */
type DefaultedField = 'command' | 'url' | 'args' | 'env' | 'cwd' | 'headers' | 'enabled' | 'startupTimeoutMs' | 'toolLoading'

type EntryInput = Omit<McpManagedServerEntry, DefaultedField> & Partial<Pick<McpManagedServerEntry, DefaultedField>>

/** One server a plugin contributes for its own lifetime; it is enabled while registered. */
export type McpServerRegistration = Omit<EntryInput, 'enabled'>

/**
 * Schema of {@link McpManagedServerEntry}. `oauth` and `reconnect` pass through unresolved: the MCP client host
 * owns their fields, defaults, and bounds, and validates them with the rest of the client configuration.
 */
export const ServerEntrySchema = z.object({
  oauth: z.any(),
  transport: z.union(['stdio', 'streamable-http']).required(),
  command: z.string().default(''),
  args: z.array(String).default([]),
  env: z.dict(String).default({}),
  cwd: z.string().default(''),
  url: z.string().default(''),
  headers: z.dict(String).default({}),
  enabled: z.boolean().default(true),
  toolCallTimeoutMs: z.number(),
  startupTimeoutMs: z.number().min(1).max(MAX_TIMER_DELAY_MS).default(30_000),
  closeTimeoutMs: z.number().min(1).max(MAX_TIMER_DELAY_MS),
  reconnect: z.any(),
  toolLoading: z.union(['eager', 'on-demand']).default('eager'),
}) as z<EntryInput, McpManagedServerEntry>
```

### E31 `packages/client/connection/src/rpc.ts:145-173`
- package: `@deepseek-ai/dsh-client-connection`
- symbol: `ConnectionFetchRoute`
- note: exact Fetch route registration via connection.fetch.register

```ts
/** One exact, transport-independent Fetch route owned by a Host feature. */
export interface ConnectionFetchRoute {
  /** Absolute path below `/api`; query parameters remain available on the request URL. */
  readonly path: string
  /** Methods this route owns. Other methods continue through normal shared-channel dispatch. */
  readonly methods: readonly ConnectionFetchMethod[]
  /**
   * Buffered requests obey the configured JSON cap; streaming requests arrive
   * with backpressure and no aggregate cap. GET and HEAD requests never carry
   * a request body in either mode.
   */
  readonly requestBody: ConnectionRequestBodyMode
  /**
   * Handle one request after the physical carrier has applied its trust and
   * authentication policy. Only owner Peers reach an exact route; the shared
   * handler answers 403 for every other principal.
   */
  readonly fetch: (request: Request) => Promise<Response>
}

/** Host registry for exact Fetch routes that cannot use JSON Remote invocation. */
export interface HostConnectionFetch {
  /**
   * Register one exact route on the shared API channel.
   * @param route - path, methods, and Fetch-shaped implementation.
   * @returns asynchronous disposer removing this exact contribution.
   */
  register(route: ConnectionFetchRoute): () => Promise<void>
}
```

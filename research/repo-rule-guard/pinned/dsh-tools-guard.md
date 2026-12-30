# Pinned DSH tools Service guard contract

**Runtime:** DeepSeek Harness 0.4.0-rc.1
**Read:** 2026-12-29 UTC, `cordis_inspect` Host Service `tools`
**Source:** runtime inspection, not an external web page

`guard(guard: ToolGuard): () => void` registers a monotonic denial in the calling scope. The guard is evaluated after extensible pre-execute policy by the shared pipeline.

`checkGuards(exec: ToolExecution): ToolGuardDenial | undefined` checks global and inherited guards after pre-execute policy and approval resolve. It returns the first denial with its optional structured identity, or undefined when no guard denies.

`ToolGuard = (execution: Readonly<ToolExecution>) => string | ToolGuardDenial | undefined`

`ToolGuardDenial = { readonly reason: string; readonly info?: ToolErrorInfo }`

`ToolExecutionInput` exposes `name`, `arguments`, `agent`, `definition`, `host` (including the execution host's `cwd`), and the call identity. The execution is already approved when the guard runs, so the guard may only veto; it cannot grant approval or relax another guard.

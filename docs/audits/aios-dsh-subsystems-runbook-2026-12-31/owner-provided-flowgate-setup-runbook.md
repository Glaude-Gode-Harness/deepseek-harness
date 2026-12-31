# Owner-provided FlowGate Setup Runbook — DSH contract-aligned (transcribed from owner message)

> This file transcribes the FlowGate Setup Runbook supplied by the owner in chat on 2026-12-31 as the reference shape for per-Core-System and per-subsystem runbooks. It is an owner-provided input, not an authored catalog runbook. The message as received rendered the code-block language labels (`text`, `bash`) as bare lines without fence markers; the original fenced code blocks are restored here around those blocks. All prose, steps, sources and the Reference pins list are otherwise as supplied.

FlowGate Setup Runbook — DSH contract-aligned
Scope and normative sources
Source	What it governs
docs/core-guidelines/README.md	Rule format, stable IDs, and review obligation; business-domain rules belong with the subsystem page, not here
docs/core-guidelines/general.md	G.1 rule format, G.2 callback avoidance in public interfaces, G.3 gate-recorded existing violations
docs/subsystems/README.md	The index of subsystem contracts; each page is the reference for one subsystem’s vocabulary and wiring
docs/subsystems/boot.md	Current-profile plugin management and launcher reload coordination
docs/subsystems/scope.md	Registration identity, scoped visibility, and shared lifetime ownership
docs/subsystems/settings.md	Plugin configuration forms and profile-backed settings resolution
docs/subsystems/credentials.md	Secret references, per-operation resolution, and never storing values in configuration
docs/subsystems/commands.md	Human-command registration and direct invocation for an exact agent
docs/subsystems/persistence.md	Durable session log, flush, crash recovery, and single-writer ownership
Rule of use: where a step below touches one of these seams, cite the subsystem page; where a step defines a rule about how the procedure must be written or reviewed, cite the core-guideline ID.

RB-0 — Pin the normative sources
Requirement. Before running or editing the runbook, pin the core-guidelines README, the subsystems README, and each subsystem page used below to a specific commit SHA.

Reason. main moves; a procedure whose justification is “the subsystem page says so” is only reproducible if the page is pinned. This is the operational equivalent of G.1’s requirement that every rule state its reason and enforcement.

Procedure.

```text
https://github.com/deepseek-ai/deepseek-harness/blob/<commit-sha>/docs/subsystems/boot.md
https://github.com/deepseek-ai/deepseek-harness/blob/<commit-sha>/docs/subsystems/credentials.md
...
```
Enforcement. Every citation in the runbook includes a commit SHA or a rule ID; a reviewer rejects a citation that resolves to master without a pin.

RB-1 — Create the isolated profile
Requirement. Create flowgate-dev from the default web profile using the launcher-provided profile mechanism.

Reason. Profile management is owned by the boot subsystem: profiles are the unit of plugin composition and reload coordination. Using an isolated profile prevents a development install from contaminating the daily profile.

Source. subsystems/boot.md; core-guidelines README rule that business-domain rules live with the subsystem owner.

Procedure.

```bash
DSH="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"
"$DSH" flowgate-dev --from-default-profile web
```
Enforcement. The profile appears in the boot subsystem’s profile list; re-running the command is known to overwrite the profile and must be treated as a destructive action.

RB-2 — Install FlowGate into that profile
Requirement. Use the plugin manager’s add operation for the target profile. Install the published package (dsh-flowgate@0.1.0) for normal use; use link: only when you are actively developing the source and have already built it.

Reason. The boot page defines plugin entries, package operations, and the distinction between installation-provided and profile-provided packages. The plugin manager owns persistence and reload behavior, so installation must go through it rather than by editing profile files directly.

Source. subsystems/boot.md (§ Management records; Plugin Manager).

Procedure — published package.

```bash
"$DSH" plugin --profile flowgate-dev add dsh-flowgate@0.1.0
```
Procedure — source checkout (development only).

```bash
"$DSH" plugin --profile flowgate-dev add link:/path/to/dsh-flowgate
```
Enforcement. The plugin manager records the install; --dump-config shows the flowgate entry. A direct edit to the profile composition that bypasses the plugin manager is a defect because it breaks the manager’s persistence and reload contract.

RB-3 — Verify composition and registration
Requirement. Confirm that the plugin is present in the effective composition for flowgate-dev before starting the host.

Reason. Registration identity and scoped visibility are governed by the scope subsystem: one registration context carries both per-agent visibility and shared lifetime ownership. If the composition check fails, the plugin did not register through the scoped seam.

Source. subsystems/scope.md; subsystems/boot.md.

Procedure.

```bash
"$DSH" --profile flowgate-dev --dump-config | grep -i flowgate
```
Enforcement. A non-empty line referencing flowgate is required; otherwise stop and inspect the plugin manager’s operation result rather than starting the host with a half-installed plugin.

RB-4 — Start the isolated host
Requirement. Launch DSH with the flowgate-dev profile only.

Reason. The boot subsystem owns launcher reload coordination; starting a different profile would exercise a different composition and invalidate RB-3’s verification.

Procedure.

```bash
"$DSH" --profile flowgate-dev
```
Enforcement. The host’s active profile must match the profile verified in RB-3.

RB-5 — Initialize the project through an authorized seam
Requirement. Initialize FlowGate for a workspace either through the UI authorization card or through the registered human command /flow init. Do not initialize by writing .flowgate/project.md by hand.

Reason. Human commands are plugin-owned registrations executed against an exact agent without creating a model message; the command registry validates and freezes the definition, and the handler owns the result. The UI authorization card exercises the approval seam rather than bypassing it.

Source. subsystems/commands.md; subsystems/approval.md; core guideline G.2’s preference for explicit, serializable interfaces over ad hoc side channels.

Procedure.

UI: click Enable FlowGate on the input dock authorization card.

Command: run /flow init.

Enforcement. Initialization produces the expected durable state and the command returns a CommandResult; a hand-edited project artifact is a review defect unless the runbook records an exception with its reason.

RB-6 — Configure settings and credentials correctly
Requirement. Store only credential references (environment-variable names) in configuration. Let the credential provider own the values and resolve them per operation.

Reason. The credential seam keeps secrets out of configuration by construction; consumers re-resolve at each operation and never cache across operations, which is also the hot-update mechanism. Settings forms are owned by the settings subsystem and validate the complete configuration before persistence.

Source. subsystems/credentials.md; subsystems/settings.md.

Procedure.

```text
configuration: apiKeyEnv: FLOWGATE_API_KEY
provider: store the value outside the profile document
```
Enforcement. describe(ref) must report configured/source/writable without exposing the value; a secret value appearing in a profile file or a settings form is a violation of the credential seam and should be treated as a security defect.

RB-7 — Recovery and safe mode
Requirement. If the plugin breaks the host, recover with the documented safe-mode path before attempting an uninstall. Use the persistence seam’s flush/crash-recovery behavior rather than deleting session logs.

Reason. The persistence subsystem owns the durable event log, flush checkpoints, crash recovery, and single-writer ownership. Recovery must preserve that log’s invariants. The boot subsystem owns reload coordination, so recovery goes through the host’s recovery path rather than manual file surgery.

Source. subsystems/persistence.md; subsystems/boot.md.

Procedure.

```bash
pnpm host:recover --safe-mode --reason "describe the issue"
```
After the fix and verification:

```bash
pnpm host:recover --clear
```
Enforcement. verify:host passes before clearing safe mode. A recovery that deletes or rewrites session logs outside the persistence seam is a defect because it violates the single-writer and crash-recovery contract.

RB-8 — Record deviations with a rule ID
Requirement. If any step is skipped, reordered, or performed differently, state the rule ID or subsystem clause that does not apply and why.

Reason. The core guidelines require a reviewer to flag violations or the change to state why the rule does not apply; existing violations recorded by a gate need not be migrated unless the change touches them (G.3).

Procedure. In the runbook execution record:

```text
Deviation: skipped RB-6 credential reference; used launch env directly.
Basis: credentials.md says consumers re-resolve per operation; this run is a one-off diagnostic and no value is persisted.
```
Enforcement. Review rejects a deviation without a cited rule or subsystem clause.

Reference pins for this runbook
Pin at minimum:

```text
docs/core-guidelines/README.md
docs/core-guidelines/general.md
docs/subsystems/README.md
docs/subsystems/boot.md
docs/subsystems/scope.md
docs/subsystems/settings.md
docs/subsystems/credentials.md
docs/subsystems/commands.md
docs/subsystems/persistence.md
```
Use blob/<commit-sha>/... URLs, not blob/main/..., so the runbook’s justifications do not silently change when the subsystem pages are edited. The subsystem README itself notes that each page is the reference for one subsystem’s vocabulary and wiring, and that the generated Cordis API sections are verified fresh by verify-cordis-catalog; those generated sections are part of the contract, not commentary.

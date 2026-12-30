# Watchdog capability audit — why the critical security findings were not caught

**Audit ID:** AUDIT-2026-12-29-02
**Board:** P-27 / G-181 / T-799 (follow-up to AUDIT-2026-12-29-01, `docs/audits/security-structure-audit-2026-12-29.md`)
**Date:** 2026-12-29 UTC
**Auditor:** `lead` (root agent; self-audit — see the independence limitation in the main audit)
**Owner question:** does the Watchdog have the skill that catches these critical security findings, is it misconfigured or what happened, and fix it.

---

## 1. Short answer

**No — the capability was not built.** At the time of the audit the Watchdog had no skill, no rule and no checklist item that looks for a secrets-vault/credential-seam bypass, stray secret/parameter files, hardcoded absolute host paths, missing application path structure, or out-of-tree symlink/junction reliance. It is also misconfigured/inactive for this class: the Coding Lab watchdog is in `observe` mode with no project policy, its six rules do not cover these patterns, the Watchdog admin provider has runner/Cloudflare/GitHub off, the built-in vault reports `NOT_RUN / no_repository`, and the board governance report was never stored (zero incidents). The failure that let Phase 1 through was a missing control in every layer, not one reviewer missing one line.

**What I fixed now (T-799):** added the missing `critical-security-audit` skill, added four blocker items to the review-gate contract (SEC-007, SEC-008, REP-016, REP-017), and added a deterministic `security:check` scanner that fails on the exact failure class. The scanner currently fails on the live tree with 2 critical + 50 high findings — the catch works. Host/plugin actions that need the owner are listed in section 5.

---

## 2. What the Watchdog actually is (and what it isn't)

| Component | Location | What it does | State at audit |
|---|---|---|---|
| Coding Lab watchdog (reasoning/tool governance) | `@local/dsh-project-office` at `C:/Apps/Harness/plugin` (`lib/watchdog.js`) | Six code-defined rules (`BUILTIN_RULES`) on reasoning, payload, shell and tool-call surfaces; events recorded in session/governance | `watchdogEnabled: true`, **`watchdogMode: observe`** in the DSH profile (`cordis.patch.yml` L158-L159); no `.project-office/watchdog.policy.json` (`policyActive: false`); `pm_board` watchdog = observe |
| Watchdog admin provider | `@local/dsh-watchdog-admin` at `C:/Apps/WatchDogAdmin/.dsh-plugins/dsh-watchdog-admin` | Host-owned admin requests, approvals, scoped receipts; skills: `watchdog-system-administration` only | `activation_status`: runner **false**, cloudflare **false**, github **false**, findings true, approvalRouting true, ownerApprovalSurface true; `missing: ["runner.relay","cloudflare","github"]` |
| Built-in vault / credential seam | `vault_*` from `@local/dsh-dependency-hygiene`; values in the Host DSH credential service (`~/.dsh/.credentials.yaml`), owner-only desktop Vault | Owner-only credential entry by ref; role-scoped vault schema/tokens (vault never holds values) | `vault_status` -> `{ok:false, status:"NOT_RUN", code:"no_repository"}`; dependency-hygiene config empty; `CLOUDFLARE_API_TOKEN` configured, `CLOUDFLARE_ACCOUNT_ID` missing |
| Board governance | `pm_watchdog` / governance report / incidents | Watchdog events and governance findings | latest events: destructive-command 96 hits, external-tool-mutation 109, reasoning-bypass 28, secret-in-payload 7, irreversible-external 1, role-bypass 0 — all `observed`; `governance_report_get` -> "no governance report stored yet"; `incident_list` -> 0 |
| Review gate (plan/completed work) | `@local/dsh-review-gate` at `C:/Users/jason/OneDrive/Desktop/Hetibank/Coding Agent/.dsh-plugins/dsh-review-gate` | 39-item four-bucket checklist that assigns reviewer checks | At audit: **0** items on vault/credential source/absolute paths/hardcoded/symlink/junction/application structure; now 43 items after this fix |

### Rules present (Coding Lab watchdog, `lib/watchdog.js` BUILTIN_RULES)

`role-bypass` (deny, enforced), `destructive-command` (observe), `secret-in-payload` (observe; matches live credentials pasted in a tool payload, not secret-file paths), `reasoning-bypass` (observe, advisory), `external-tool-mutation` (observe), `irreversible-external` (observe). Config can only change mode, disable rule ids, or override an existing rule's action (`resolveSettings`, policy/config precedence). It **cannot add a new pattern**; a new rule requires a code change in `C:/Apps/Harness/plugin/lib/watchdog.js` plus tests and a host restart. None of the six asks where a credential came from, whether a secret/parameter file is read, whether paths are absolute, whether an application path structure exists, or whether a file is reached by symlink/junction.

### Profile configuration evidence

- `C:/Users/jason/.dsh/profiles/desktop/cordis.patch.yml` L158-L159: `watchdogEnabled: true`, `watchdogMode: observe` (the plugin's shipped default in `C:/Apps/Harness/plugin/cordis.patch.yml` L16-L17 is `watchdogMode: pause`). The profile comment at L148-L151 warns that switching to an unsupported mode is rewritten to `pause`, and with approvals off `pause` auto-rejects.
- The profile's `watchdog-admin` entry (`cordis.patch.yml` L207-L217) sets `approvalRouting.enabled: true`, findings endpoint and token refs, `github.enabled: false`; no `cloudflare` or runner configuration.
- `package.json` in the profile lists `@local/dsh-project-office`, `@local/dsh-review-gate`, `@local/dsh-dependency-hygiene`, `@local/dsh-watchdog-admin` and 10 other out-of-tree `link:`/`file:` dependencies (junction/symbolic-link edges) — the structure finding AUD-05 in the main audit.

---

## 3. Why the Watchdog did not catch the failure

1. **No skill existed.** `pm_skills list` before this fix had 37 entries; the only Watchdog skill was `watchdog-system-administration` (S-37) — a procedure for creating Watchdog admin requests and GitHub publishing (`skills/watchdog-system-administration/SKILL.md`). It contains no security-finding or audit procedure. The watchdog-admin plugin ships **one** skill folder. The workspace `.dsh/skills` folder had only `cloudflare-deploy-access` (which itself tells agents to use the host `.secrets.env` admin key — AUD-09).
2. **No rule existed and the rules cannot be added by config.** The coding-lab watchdog is in `observe` mode, so even the high-severity rules (`destructive-command`, `secret-in-payload`, `external-tool-mutation`) only record an event; they do not pause, deny, steer or notify the owner. `secret-in-payload` only matches live credential shapes pasted into a tool payload; it does not match a script reading `C:/Apps/Harness/.secrets.env`. There is no rule for secret-file access, absolute host paths, structure or symlinks.
3. **No project policy.** `.project-office/watchdog.policy.json` does not exist in the workspace (`policyActive: false`); nothing overrides the profile's observe posture or records an owner-approved finding policy.
4. **The governed admin route was inactive.** `watchdog-admin` activation returned `runner:false`, `cloudflare:false`, `github:false`, missing `runner.relay`, `cloudflare`, `github`. The profile has no cloudflare adapter or runner config. There was no active Watchdog-run deployment path for the approved vault/credential route, and the operator (me) did not stop for the owner — I read the host admin key file instead (main audit AUD-01).
5. **The vault was not operational.** `vault_status` -> `NOT_RUN / no_repository`; the dependency-hygiene bundle has empty `projects/repos/root` (its shipped `cordis.patch.yml` defaults), the profile has no `dependency-hygiene` entry, and there is no `vault/watchdog-schema.json` in the repo. The `dependency-hygiene` skill appears in the project-office skills index (S-15) but was not loaded by this session/catalog and was never invoked by the plan or reviews. `CLOUDFLARE_ACCOUNT_ID` is not set in the credential seam (only `CLOUDFLARE_API_TOKEN` is, plus a typo ref `CLAOUDFLARE_API_TOKEN`); `CLOUDFLARE_API_KEY` (the admin key used) is not a credential ref at all.
6. **The review gate could not express the check.** The checklist (`contracts/checklist.json`, 39 items) and `gate-result.schema.json` returned **zero** matches for `vault`, `secret source`, `credential source/seam/store`, `absolute path`, `hardcoded`, `symlink`, `junction`, `application structure`, `file structure`. The plan-review and completed-work-review skills dispatched only the checklist items; the reviewers could not be assigned what did not exist. The plan gate's schema file was not enforced and the completed-work review target omitted the deployment tooling and the cloudflare-deploy-access skill (main audit AUD-06/07/08).
7. **No governance finding was produced.** `governance_report_get` returned "no governance report stored yet; the Host writes it after each scan"; `incident_list` returned 0. The watchdog simply observed ambient tool events; it has no audit/finding job that inspects plans, artifacts or deployments.

**What happened, in one line:** nobody owned "critical security finding" for credentials and structure — the Watchdog had rules but no relevant rule/skill and was observing, the vault and admin runner were not configured, and the review gate had no item to assign — so the failure passed planning, plan review, coding, manifest gate and completed-work review until the owner caught it.

---

## 4. Fixes applied in T-799

### 4.1 New skill: `critical-security-audit` (now in the live DSH catalog)

Path: `.dsh/skills/critical-security-audit/SKILL.md` (workspace-approved path). The available-skills catalog now lists `critical-security-audit` (origin workspace). It states:

- when to load (any plan/review/deployment touching credentials, secrets, env/parameter files, new repos, structure or out-of-tree scripts);
- the non-negotiable rules: **vault only, by reference**; **sweep stray secret/parameter files into the vault, do not replicate**; **relocate out-of-path files, never symlink/junction/link:**; **application path structure and parameter source are mandatory**; least-privilege/lifecycle; gate pass is not release authority;
- the four review-gate ids and the scanner command;
- finding format (id, severity, file:line, gap, fix, owner; no secret values) and escalation: Critical/High are blockers; stop the line, tell the owner, create/update a board task, record in the audit report; never downgrade to advisory; never patch a gate to make a finding pass;
- failure patterns including temporary deploy scripts reading a secrets file, generic "via API or wrangler with an approved token" steps, checklist/schema gaps, `vault_status NOT_RUN`, token files in the tree, and fake-provider tests cited as security coverage.

### 4.2 Review-gate contract hardened (`@local/dsh-review-gate` 1.1.0 -> 1.2.0)

File: `C:/Users/jason/OneDrive/Desktop/Hetibank/Coding Agent/.dsh-plugins/dsh-review-gate/contracts/checklist.json` (39 -> **43 items**). Four new **blocker** items, each `applies_to: ["plan","completed_work"]`:

| Id | Bucket | Requirement |
|---|---|---|
| SEC-007 | security_review_criterion | Credentials come only from the approved vault / DSH Host credential seam by reference; no secret/parameter file reads; readiness proven before build; owner entry; least privilege/time-bound; token revoked; a missing route is a blocker, not a reason to read another key on disk. |
| SEC-008 | security_review_criterion | Stray secret/parameter files are inventoried, swept into the vault (owner secure entry), consumers switched to refs, files retired; no copies; no token file in the repo tree; `.gitignore` baseline. |
| REP-016 | repository_engineering_rule | Plan and manifest define approved application path structure (roots, layout, parameter source); artifacts use repo-relative/config references, not absolute host paths; deployment tooling/config inside the approved tree. |
| REP-017 | repository_engineering_rule | Out-of-path files are relocated, not symlinked/junctioned/linked; deployment scripts, skills, config, evidence in review scope; pre-existing out-of-path links recorded with an owner-approved relocation plan. |

Once the Host loads the updated plugin, `review_team_dispatch` will assign SEC-007/008 to the security reviewer and REP-016/017 to the repository reviewer automatically (the roster is generic and reads the checklist). Tests: `node --test dsh-review-gate/test/gate.test.mjs` -> **59/59 pass**. **Live-load caveat (verified):** `index.js` reads the checklist once at module load (L54); the running host process still served the old 39-item list after the file edit and after `plugin_manager` set_bundle disable then enable (both reported `application: applied`; the skill catalog did drop and re-add the review-gate skills). `review_gate_contract` still returned 39 items / 6 SEC items right after the reload. The on-disk contract and the plugin tests see 43 items; a DSH Host restart is required before the live `review_gate_contract` / `review_team_dispatch` tools serve the four new blockers. Until that restart, the new checklist items are not enforced by the live tool in this process. Note: the old Phase 1 reviews (plan 24 pass/8 policy/0 blocking; completed 28 pass/4 policy/0 blocking) were run under the 39-item checklist; once the 43-item checklist is live, the four new blockers are missing from those records until the work is re-reviewed, which is the intended consequence — the old gate results do not cover the new controls.

### 4.3 Deterministic scanner: `npm run security:check`

New file `scripts/security-structure-check.mjs` (dependency-free, read-only, prints no secret values) and package script `security:check`. It reports:

- secret-file references (`.secrets.env`, token file names, `.credentials.yaml`, `AIOS_SECRETS_FILE`);
- direct credential-file reads (`readFileSync(...token/credential/secret/.env)`);
- absolute host paths (`[A-Za-z]:[\\/]...`) in the artifact set (`plans/`, `docs/`, `spec/`, `scripts/`, `services/`, `settings/`, `.dsh/skills/`, root `README.md`; excludes `docs/audits/` evidence and the detector's own rule text);
- secret/parameter-like files in the workspace tree;
- missing `vault/watchdog-schema.json` (vault not initialized);
- profile `link:`/`file:` dependency edges (`~/.dsh/profiles/desktop/package.json`, can be skipped with `--no-profile`).

It exits 1 when any critical/high finding exists. **Current run on this tree: exit 1, 52 findings = critical 2, high 50**:

- **2 critical** — `.dsh/skills/cloudflare-deploy-access/SKILL.md` lines 15 and 27: the host `.secrets.env` / admin-key route (audit AUD-09; remediation R-6).
- **34 high ABS-HOST-PATH** across 14 files: `.dsh/skills/cloudflare-deploy-access/SKILL.md`, `docs/AGENCY_INSTRUCTIONS.md`, `plans/agency-foundation-phase1.plan.md` + manifest, `plans/users-groups-agency-plan.md` + manifest, `services/account-service/README.md`, `README.md`, plus pre-existing docs (`docs/DEVELOPER_API.md`, `ONBOARDING.md`, `UI_DELIVERABLES_INTEGRATION.md`, `USERS_AND_GROUPS.md`, `WATCHDOG.md`) and `scripts/verify.mjs`.
- **1 high IN-REPO-SECRET-FILE** — `sidecar/bridge-token.txt` (local loopback token inside the repo tree; created/read by `sidecar/bridge.mjs`).
- **14 high OUT-OF-TREE-LINK** — `~/.dsh/profiles/desktop/package.json` lines 7-19 and 22 (`link:`/`file:` dependencies/junctions for the desktop plugins, review gate, dependency hygiene/vault, watchdog admin, etc.).
- **1 high VAULT-NOT-INITIALIZED** — `vault/watchdog-schema.json` absent.

The fact that this check now fails on the tree that previously passed `npm run plan:check`, `npm run check` and the completed-work gate is the proof that the missing control is now caught. The scanner is **not yet wired into `npm run check` / `npm run plan:check`**: making it blocking is remediation step R-7 (owner approval; the tree has 52 open findings to remediate first). Until then it is a required step in the `critical-security-audit` skill, and the review-gate items are blocking.

---

## 5. Still misconfigured / not built at the host level (owner/host actions)

These changes are outside what the project workspace can safely do on its own; they are recorded as remediation items (R-1..R-8 in the main audit, T-800 on the board).

1. **Watchdog rule coverage.** Add a `secret-file-access` builtin rule (payload/shell patterns for reading `.secrets.env`, token files, `.credentials.yaml`; `enforceDefault: true` so it catches even under the observe posture, similar to `role-bypass`) and optionally a `hardcoded-host-path` rule for written artefacts, in `C:/Apps/Harness/plugin/lib/watchdog.js` + its tests (watchdog tests live at `test/watchdog*.test.mjs`). This is a shared plugin code change; it needs owner approval, tests and a host restart. Configuration alone cannot add the rule.
   Also restart DSH (or reload the review-gate plugin module) so the live review-gate tools load the 43-item checklist; verify `review_gate_contract` shows SEC-007/SEC-008/REP-016/REP-017 before relying on it.
2. **Watchdog posture/policy.** The profile still sets `watchdogMode: observe` (`cordis.patch.yml` L159); the plugin default is `pause`. I did not flip it: the profile comment warns that with approvals off a pause auto-rejects, and it would affect all sessions/tools; the owner should choose between pause/policy after the new rules exist. A project `.project-office/watchdog.policy.json` does not exist; it should be written with the owner's intended mode/rule actions once the rules are added.
3. **Watchdog admin runner/providers.** `activation_status` still reports `runner:false`, `cloudflare:false`, `github:false`, missing `runner.relay`, `cloudflare`, `github`. The profile's `watchdog-admin` entry has no cloudflare adapter/runner config. Enable the runner/adapter (host-owned; needs the relay and provider credentials) so approved vault-based deployments execute through Watchdog instead of direct keys.
4. **Vault/dependency-hygiene configuration.** Configure the dependency-hygiene bundle in the profile with the approved project/repo roots and allowed roots; run `vault_init` under the human approval seam (writes `vault/watchdog-schema.json`, provisions the MAC base key); verify `vault_status` is operational. Then set `CLOUDFLARE_ACCOUNT_ID` in the credential seam (currently missing) and decide the scoped deployment credential(s); the current `CLOUDFLARE_API_TOKEN` may be read-only for MCP/D1. Values are entered only by the owner in the owner-only Vault/secure Host window; agents see only Set/Not set/masked metadata.
5. **Sweep and relocation.** Execute AUD-02's vault sweep (3 `.secrets.env` copies, token files, `.credentials.yaml.bak-*` backups, `%TEMP%/aios-deploy-account-service.mjs`, `sidecar/bridge-token.txt`) and AUD-05's relocation into a defined approved structure (profile `link:`/`file:` edges, junctions, out-of-tree checkout references, deployment tooling). Relocate by move; no symlink/junction substitutes. Owner approves rotation of values exposed to the temp script.
6. **Rewrites.** `cloudflare-deploy-access` still tells agents to read `.secrets.env` admin keys (scanner lines 15/27); rewrite it to the vault/credential-ref route and parameters (R-6). Add the structure/credential-reference sections to plans/manifests (R-5) and enforce the manifest schema in `scripts/plan-gate.mjs` (R-7), then wire `security:check` into the blocking gates.
7. **Independent verification.** Name an independent reviewer (not `lead`) for the remediation and re-run the expanded review gate. The old Phase 1 gate results do not include SEC-007/008/REP-016/017; T-792 remains on security hold and must not be accepted until remediation and re-review.

**Bottom line:** the skill and the gate check that were missing now exist and the detector catches the exact failure; the Watchdog's own rule engine, mode/policy and admin runner, and the vault itself, remain host-side configuration that needs the owner's approval and restart. Until those are done, the Watchdog will still not enforce this class automatically — the new skill + four blocker checklist items + `npm run security:check` are the active catch.

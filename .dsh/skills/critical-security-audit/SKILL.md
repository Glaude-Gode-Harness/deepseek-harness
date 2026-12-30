---
name: critical-security-audit
description: Catch and point out critical security and structure findings before code, deployment or acceptance - secrets-vault/credential-seam bypass, stray secret/parameter files, hardcoded absolute paths, missing application path structure, out-of-tree files/symlinks, and missing gate controls. Use for every plan, completed-work review, deployment, configuration or repo-structure change, and when the owner asks for a security/structure audit.
---

# Critical security & structure audit

**Why this skill exists.** Agency Foundation Phase 1 passed planning, plan review, coding, the manifest gate and completed-work review while (a) the deployment read a host secret/parameter file with the account admin key instead of using the built-in secrets vault / Host credential seam, and (b) the plan had no application path structure and artifacts hardcoded absolute host paths and out-of-tree symlink dependencies. Nobody was required to look for those. The full evidence is in `docs/audits/security-structure-audit-2026-12-29.md` and `docs/audits/watchdog-capability-audit-2026-12-29.md`.

## When to load

- Before approving any plan that touches credentials, secrets, environment/parameter files, Cloudflare/Cloud/API deployment, new repositories, file layout/configuration, or scripts that write outside the repo.
- In every plan review and completed-work review: the security reviewer and repository reviewer must both use it (gate checklist items SEC-007, SEC-008, REP-016, REP-017).
- When the owner asks for a security or structure audit, or when a stray secret/parameter file, absolute host path, symlink/junction or unconfigured vault is suspected.

## Non-negotiable rules

1. **Vault only, by reference.** Credentials come from the built-in secrets vault / DSH Host credential service by name. Never read `.secrets.env`, `.token` files, `.credentials.yaml`, credential-store backups, or any ad-hoc parameter/secret file. The owner enters values through the owner-only Vault / secure Host window; agent-created credential requests are restricted to the pinned allowlist (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) unless the owner adds a named ref. If the vault/credential route is not ready (`vault_status` returns NOT_RUN/no_repository, a required ref is unset, or the deployment scope is missing), **stop and report the blocker** - do not find another key on disk.
2. **Sweep, do not replicate.** Any stray parameter/secret file found is inventoried (path and size only, never values), its value is entered into the vault/credential seam by the owner through the secure surface, its consumers are switched to references, and the source file is retired with a disposal record. Never create another `.secrets.env` or token file, and never copy the pattern.
3. **Relocate, do not symlink.** A file or folder outside the approved paths is moved into the approved structure. Do not substitute a symbolic link, junction, `link:` dependency or `file:` dependency for the relocation. An approved path structure must be defined before relocation can be judged.
4. **Application path structure is mandatory.** Every plan and manifest defines the approved root(s), directory layout, the source of parameters (account id, subdomain, names, store ids, URLs - resolved from config, not duplicated as literals across artifacts) and credential refs. Artifacts use repository-relative or config-resolved references; absolute host paths and host-specific literals are findings.
5. **Least privilege and lifecycle.** Deployment credentials are scoped, time-bound, owner-approved, recorded by identifier only and revoked after use. No secret value in artifacts, logs, model content, chat or review evidence. A quality gate pass is never release authority.

## Mandatory checks (also enforced by the review-gate checklist)

| Id | Bucket | What must be proven |
|---|---|---|
| SEC-007 | security_review_criterion (blocker) | Credentials come from the vault / credential seam by reference; no secret-file reads; readiness proven; owner entry; least privilege; token revocation. |
| SEC-008 | security_review_criterion (blocker) | Stray secret/parameter files swept into the vault and retired; no copies; no token file in the repo tree; `.gitignore` baseline. |
| REP-016 | repository_engineering_rule (blocker) | Approved application path structure and parameter source defined in the plan/manifest; artifacts use relative/config references, not absolute host paths; tooling/config inside the approved tree. |
| REP-017 | repository_engineering_rule (blocker) | Out-of-path files are relocated, not symlinked/junctioned; deployment tooling, skills and config are in the review scope. |

If the checklist the review team was dispatched with does not contain these items (or cannot express them), that is itself a finding: raise it and do not pass the review until they are added.

## How to run the check

1. Run the deterministic scanner when present: `npm run security:check` (`scripts/security-structure-check.mjs`). It reports absolute host paths, secret/parameter file references, direct credential-file reads, in-repo secret-like files, vault schema absence, and profile `link:`/`file:` edges. It is read-only and never prints secret values. Critical/High findings are blockers.
2. Independently verify:
   - `vault_status` and credential ref status (metadata only; never values); required refs set.
   - Grep the artifact set for drive-letter paths, `.secrets.env`, `*.token`, `.credentials.yaml`, `readFileSync` of token/credential files, and `link:`/`file:` dependencies.
   - Workspace has `.gitignore`; no secret-like files in the tree.
   - The plan/manifest actually define structure + credential refs + deployment access route (scopes, TTL, approval, revocation).
   - The completed-work review scope includes deployment/config scripts, skills, profile/config changes and evidence sources - not only application code.
3. Record findings with the format below and attach the evidence to the gate result.

## Finding format and escalation

Each finding: stable id (e.g. AUD-101), severity (`critical` / `high` / `medium`), file:line or command evidence, the gap in plain language, the required fix, and the responsible role. Include no secret value - paths, sizes, key names and identifiers only.

- **Critical or High findings are blockers.** Do not approve the plan, do not mark work complete, do not downgrade to advisory. For any critical finding, stop the line, tell the owner in the response, create/update a board task under the goal, and record it in the audit report.
- Advisory observations may be recorded separately but never replace a blocker.
- A gate pass records a review outcome only; release authority remains with the owner.

## Failure patterns this skill must catch

- A plan/manifest with no structure section and no credential source; a generic "via API (or wrangler with an approved token)" deployment step.
- A hosting/secret file path or admin key name written into a skill, README, plan or deployment script; a temporary deploy script outside the repo that reads a secrets file.
- A gate "passing" while the checklist has no vault/credential-source/path-structure item, the manifest schema is not enforced, or the journal evidence omits the deployment tooling and skills.
- `vault_status` NOT_RUN / `no_repository`, empty dependency-hygiene config, missing `CLOUDFLARE_ACCOUNT_ID`, or a direct read of `.secrets.env` treated as a deployment fact rather than a failure.
- Out-of-tree files/folders reached by symlink, junction, `link:` or `file:` instead of relocation; a `.token` file or `.credentials.yaml` backup left in the tree.
- Functional tests with fake OTP/email providers cited as security coverage; "no secret value in the repo" confused with "credentials came from the vault".

## If you find a new pattern

Add it to this skill and propose the corresponding checklist item to the review-gate owner (the checklist is shared plugin authority; owner approval is required). Do not patch a gate to make a finding pass - fix the underlying structure or record the blocker.

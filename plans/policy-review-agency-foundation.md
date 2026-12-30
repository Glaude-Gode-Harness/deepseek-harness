# Policy review — Agency Foundation Phase 1 (POL-001..POL-008)

**Prepared by:** Glaude Gode Policy Advisor (role charter: [`agents/glaude-policy-advisor.md`](../agents/glaude-policy-advisor.md)) — advisory role for the owner.
**For:** Jason (owner, final authority).
**Date:** 2026-12-29 UTC.
**Scope:** P-27 / G-179 / agency-foundation-phase1 (hosted account service + phone-verified invitations).
**Status:** advisory recommendations and editable defaults. **Not legal advice; no legal risk is cleared.**
**Companion settings:** [`settings/policy.json`](../settings/policy.json) (`schemaVersion` 1.0, `status` `recommended-defaults`, `editable` `true`).

**Inputs read (read-only):** [`plans/agency-foundation-phase1.plan.md`](agency-foundation-phase1.plan.md); [`plans/agency-foundation-phase1.manifest.json`](agency-foundation-phase1.manifest.json); [`spec/account-service-api.json`](../spec/account-service-api.json); [`plans/users-groups-agency-plan.md`](users-groups-agency-plan.md); [`docs/USERS_AND_GROUPS.md`](../docs/USERS_AND_GROUPS.md); [`docs/ONBOARDING.md`](../docs/ONBOARDING.md); [`.review/returns/policy-router-plan-rev2.json`](../.review/returns/policy-router-plan-rev2.json). The owner instruction relayed through the lead (2026-12-29 UTC) supplies the approved sender `jason@glaudegode.com` and the direction that policy items are non-blockers and become settings.

**Gate posture.** The plan review passed with no blocking failures; the policy-router return lists eight advisory items, `POL-001`..`POL-008`, each with status `needs_policy_legal_verification`. **This note does not change those returns.** No item is marked pass, signed, resolved or human-approved here. Nothing in this note edits the plan, manifest, API contract, code or reviewer returns.

---

## Executive summary

- **All eight items have a practical recommended default now.** They are advisory and do not require a human signature or a blocker waiver to proceed with the internal build and validation. The defaults live in [`settings/policy.json`](../settings/policy.json); the owner can adopt, edit or reject any of them.
- **Approved sender:** SendGrid, **`jason@glaudegode.com`**, from name **"Glaude Gode"** (`approvedSender`). This is the owner-provided approved sender (2026-12-29 UTC). **Flagged drift:** plan `REQ-017` still says the from name is "AI OS"; the plan owner must align the plan text to "Glaude Gode" before the send path is built. This note does not edit the plan.
- **Retention defaults (proposed):** `users` — while active, then delete or anonymize PII within **30 days** after verified closure; `otp_starts` — delete **24 hours** after creation; `sessions` — 30-day TTL, delete expired/revoked rows within **7 days**; `invitations` — 7-day link, retain record **90 days** after a terminal state, then delete/anonymize target contacts; `group_events` and `invitation_events` — **24 months**, then delete/anonymize actor ids. Items genuinely needing counsel confirmation are flagged `counselConfirm: true` (users, invitations, events; privacy; consent; compliance gate). The frozen contract has no deletion endpoint and this slice builds no purge job: **until a scheduled purge exists, nothing is deleted automatically.**
- **Consent and purpose:** transactional only — owner/admin-initiated invitations and phone OTP verification; no marketing; every invitation carries a plain "why you received this" line; no automated resends. **A real invitation to Jeremy still requires the owner's explicit go-ahead** (`jeremyInvitation.goAheadGiven: false`).
- **Workspace, marketplace, assets, licensing:** the owner authorizes the new standalone Worker `aios-account-service` + new D1 `aios-account-service`; the existing signup Worker/D1 are untouched; the later desktop Groups plugin gets its own plan and policy review. No marketplace submission in this slice; publisher identity stays unset and owner-only. Hosted page ships no third-party icons/images/fonts (system fonts only), verified at completion. Cloudflare OS (Apache-2.0, commit `f348329`) is patterns-only, no code copied, so no attribution is triggered now; Twilio Verify and SendGrid are used as APIs under their terms.
- **Where counsel is genuinely needed:** retention/deletion obligations (POL-001), the legal text/basis of the privacy notice and any cross-border or statutory privacy obligations (POL-002), whether the review/validation gate satisfies applicable compliance obligations (POL-004), and confirmation of the consent/opt-out basis for email and SMS before broad public or commercial sending (POL-006). These are advisory flags for the owner to decide when/whether to engage counsel; they do not block the build. The other four items are practical owner-preference, workspace, asset and license choices recorded as defaults.

---

## POL-001 — Retention and deletion periods

**Question (policy-router).** No retention period is set for the new D1's phone numbers, emails, sessions, invitation records or append-only events. What retention and deletion periods should apply to `users`, `otp_starts`, `sessions`, `group_invitations`, `group_events` and `invitation_events`?

**Recommended guidance for the owner.** Adopt the following schedule as the target policy (editable under `dataRetention`):

| Data | Proposed default | `counselConfirm` |
|---|---|---|
| `users` (phone, email, display name) | Keep while the account is active. After a verified account-closure request, delete or irreversibly anonymize phone, email and display name within **30 days**. | `true` — deletion window and any longer lawful retention |
| `otp_starts` (phone, purpose, created_at) | Delete rows **24 hours** after `created_at` (rolling throttle window is 15 minutes). | `false` |
| `sessions` (token hash, user_id, timestamps) | Active TTL **30 days** (matches the plan/contract cookie `Max-Age=2592000`); delete expired or revoked rows within **7 days** after expiry/revocation. | `false` |
| `group_invitations` (target phone/email, status, timestamps) | Pending link expires **7 days** after creation or resend; retain the row **90 days** after it reaches a terminal state (accepted, declined, revoked, expired), then delete it or irreversibly anonymize `target_phone_e164` / `target_email`. | `true` — whether 90 days fits dispute/audit needs |
| `group_events` (actor, target, detail, time) | Retain **24 months** from the event time, then delete or irreversibly anonymize actor identifiers. | `true` — audit/records retention |
| `invitation_events` (actor, event, time) | Retain **24 months** from the event time, then delete or irreversibly anonymize actor identifiers. | `true` — audit/records retention |

Enforcement: a scheduled purge job (for example a Worker cron trigger) outside request handlers, recorded in `dataRetention.enforcement`. It is **not implemented in this slice** and the frozen contract has no delete endpoint.

**Reasons.** Keep data only as long as the service and its audit need it. `otp_starts` exists only for the 3-per-phone-per-15-minute throttle, so 24 hours is generous and drops phone PII quickly. Sessions hold only a SHA-256 token hash and user id. Invitations hold an invitee's phone and email even if they never join, so a short tail after the terminal state limits exposure while still allowing support/dispute handling. Append-only membership and invitation events carry actor identity; a 24-month window supports audit and ownership disputes without keeping them indefinitely. The 7-day expiry and 30-day session TTL come from the existing plan and contract; the other numbers are conservative defaults chosen for this slice, not legal requirements.

**Residual risk / where counsel is genuinely needed.** Whether a law requires a longer or shorter period for account records, invitation records or audit logs — including any record-keeping, tax or dispute-hold obligation — is a legal determination for counsel. D1 backup, point-in-time-recovery or log copies (if enabled) may outlive a row purge and need the same schedule; confirm at implementation. The slice has no account-deletion endpoint or purge job yet, so the schedule is a target policy, not an operating control until that job exists. Nothing here claims deletion is implemented.

**Settings keys.** `dataRetention.users.period`, `.postClosureDeletionDays`, `.counselConfirm`; `dataRetention.otpStarts.period`, `.retentionHours`; `dataRetention.sessions.period`, `.activeTtlDays`, `.postExpiryDeletionDays`; `dataRetention.invitations.period`, `.linkExpiryDays`, `.postTerminalRetentionDays`, `.counselConfirm`; `dataRetention.groupEvents.period`, `.retentionMonths`, `.appendOnly`; `dataRetention.invitationEvents.period`, `.retentionMonths`, `.appendOnly`; `dataRetention.enforcement.method`, `.implementedInThisSlice`.

---

## POL-002 — Personal-data handling, masking, residency and privacy notice

**Question (policy-router).** The plan stores verified phone (PII), contact email, display name and roster data, and forwards phone to Twilio and email to SendGrid. What is the recommended handling, masking, residency and privacy-notice basis?

**Recommended guidance for the owner.**

- **Collect only what the service needs** (`dataMinimization.collect`): verified E.164 phone (required; the only sign-in and account-creation identity), email (required for invitation delivery; optional user contact, never used to sign in), optional display name, and the group/membership/invitation/event records the contract defines. Never store OTP codes, plaintext invitation tokens, passwords, provider keys or advertising/tracking identifiers. No sale, no ad tech, no account-existence oracle.
- **Mask in every preview, roster and invitation list** (`masking`): phone shows at most the last 4 digits; email masks the local part (for example `j***@glaudegode.com`); full values appear only in server-side rows, explicit API inputs and the authenticated `/api/me` user object. Never log full phone, email, OTP code, token or hash. The contract already types these as `maskedPhone`/`maskedEmail`; the exact format is an implementation choice.
- **Residency preference** (`privacy.residency`): Cloudflare Worker + D1, matching the US-only phone identity. Prefer a US location hint for the new D1 if Cloudflare offers one at creation, and record the actual primary location in the deployment record. Disclose Cloudflare (Workers, D1), Twilio (Verify SMS OTP) and SendGrid (email delivery) as processing subprocessors.
- **Privacy notice placement** (`privacy.notice.placement`): (1) on the hosted invitation acceptance page — a short plain-language notice plus a link to the full notice before the invitee requests an OTP or accepts; (2) in the invitation email footer — who sent it, why the recipient got it, and a link to the full notice; (3) a service README/docs entry for operators. The notice should state what is collected, why, who processes it, the retention periods, how to request deletion or raise a privacy question, and that there is no sale or marketing. **The final legal text and public URL are owner/counsel items** (`privacy.notice.fullNoticeUrl: null`, `ownerMustPublishFinalNotice: true`).

**Reasons.** The contract already limits identity to verified phone and treats email as delivery/contact only; collecting nothing beyond those fields keeps the privacy surface small. Masking is already a requirement in the plan (REQ-029) and contract shapes. Naming the three processors and placing the notice where the invitee actually acts (the accept page and the invitation email) makes the disclosure visible at the point of collection. The US preference follows the product's US-only phone scope.

**Residual risk / where counsel is genuinely needed.** The content and legal sufficiency of the privacy notice, and whether a specific privacy policy or statutory notice is required for the owner's jurisdiction and audience, are legal determinations. The actual Cloudflare data locations, replication and backup behavior need to be confirmed against Cloudflare documentation and reflected truthfully in the notice — the "United States" preference is not a guarantee that all processing is US-only. Counsel should review before public or commercial launch.

**Settings keys.** `dataMinimization.collect.*`, `dataMinimization.neverCollectOrStore`, `dataMinimization.storeOnly`, `dataMinimization.noSaleOrAdTech`, `dataMinimization.noExistenceOracle`; `masking.phone`, `.email`, `.appliesTo`, `.logs`; `privacy.hosting`, `.processingSubprocessors`, `.residency.preference`, `.residency.recordActualRegion`, `.residency.counselConfirm`, `.notice.placement`, `.notice.mustState`, `.notice.fullNoticeUrl`, `.notice.ownerMustPublishFinalNotice`, `.notice.counselConfirm`.

---

## POL-003 — Workspace policy for the new Worker and D1

**Question (policy-router).** This slice adds a standalone Worker and D1 (`spec/account-service-api.json`) rather than installing a plugin in a managed workspace. Are the account service and the later desktop Groups plugin permitted under workspace policy?

**Recommended guidance for the owner.** Record the owner's authorization for this project (relayed 2026-12-29 UTC):

- The workspace administrator is the owner (Jason); no managed-workspace admin policy is identified for this workspace (`workspacePolicy.workspaceAdministrator`, `.managedWorkspace: false`).
- Authorize the **new standalone Worker `aios-account-service`** and the **new D1 database `aios-account-service`** for this slice (`standaloneWorker.authorizedByOwner: true`, `d1Database.authorizedByOwner: true`).
- The live `glaude-harness-signup` Worker, its D1, and existing Secrets Store entries are untouched. Bindings are by reference; if the existing shared sender binding does not carry the approved sender, add a service-scoped binding through the approved deployment route rather than editing the signup Worker.
- The **Phase 2 desktop Groups plugin is out of scope** and requires its own detailed plan, manifest gate and policy review before code or installation (`desktopGroupsPlugin.requiresOwnPlanAndPolicyReview: true`).

**Reasons.** The owner is the workspace administrator and gave the go-ahead for a new Worker + D1; the plan's scope (§3, REQ-030) is explicitly a new standalone service with the existing signup Worker untouched; the desktop UI and plugin are explicitly out of scope (§3 non-goals, §1). There is no managed-workspace policy in evidence that would require a separate admin allow/deny.

**Residual risk / where counsel is genuinely needed.** No legal question arises on the facts recorded here. If this workspace is later brought under a managed/admin policy, or the work is moved into a different workspace, the owner/administrator should re-confirm the Worker/D1 allowance before deploying there. No counsel needed for this slice.

**Settings keys.** `workspacePolicy.workspaceAdministrator`, `.managedWorkspace`, `.standaloneWorker.name`, `.standaloneWorker.authorizedByOwner`, `.d1Database.name`, `.d1Database.newDatabase`, `.d1Database.authorizedByOwner`, `.existingResourcesUntouched`, `.desktopGroupsPlugin.inThisSlice`, `.desktopGroupsPlugin.requiresOwnPlanAndPolicyReview`, `.residualRisk`.

---

## POL-004 — Sufficiency of the review/validation gate for compliance obligations

**Question (policy-router).** Whether this plan-review and validation gate satisfies any applicable compliance obligation (privacy notice, SMS/email consent, audit evidence) is a legal determination. Does the gate suffice, or what additional control is needed?

**Recommended guidance for the owner.** Treat the plan-review gate, completion-validation evidence and this policy note as the project's **internal engineering evidence process, not a legal compliance certification**. Record that policy items are advisory non-blockers so the build can proceed on the settings defaults, and plan for counsel review before general public or commercial launch to determine which privacy, SMS/email consent and records obligations apply and whether these gates plus the settings are sufficient or need additional controls. If counsel later names an additional control, it becomes a normal follow-up requirement — not a retroactive blocker on this slice.

**Reasons.** The plan itself states that reviewer returns are not a legal determination (§11.1) and leaves policy items for owner signoff (§10, §11). The gate can establish that the plan is complete, testable and evidenced; it cannot decide which law applies or whether a notice/consent text is legally sufficient. Separating "engineering ready to build and validate internally" from "cleared for public/commercial operation" lets work proceed without misrepresenting compliance.

**Residual risk / where counsel is genuinely needed.** This item is the legal determination itself. No advisor or reviewer can state that applicable obligations are satisfied. Until counsel confirms, the owner should not represent the service as legally compliant, and any broad public or commercial sending should wait for counsel's confirmation of notice, consent and record-keeping obligations. The flag `complianceGate.counselConfirm: true` records that.

**Settings keys.** `complianceGate.gateSatisfiesEngineeringReadinessEvidence`, `.gateIsLegalComplianceCertification`, `.policyItemsAreAdvisoryNonBlockers`, `.legalReviewBeforeGeneralPublicOrCommercialLaunch`, `.counselConfirm`.

---

## POL-005 — Marketplace submission and publisher identity

**Question (policy-router).** No marketplace submission is in this slice. What verified developer or business name would apply to any later marketplace distribution, and can the package override it?

**Recommended guidance for the owner.** Confirm **no marketplace or plugin-store submission is planned in this slice** (`marketplace.submissionInThisSlice: false`). Leave `publisherIdentity` unset (`null`) rather than inventing a name: the owner must set the verified developer/business name before any future submission, it must satisfy the marketplace's verification rules, and the package/manifest must not be able to override it (`publisherIdentityMustBeSetByOwner`, `publisherIdentityMustBeVerifiedForTheMarketplace`, `packageCannotOverridePublisherIdentity`).

**Reasons.** The plan and contract scope only a standalone Worker + D1 and hosted acceptance page; no marketplace package is being produced. The policy-router fix itself allows the owner to confirm that no submission is planned in this slice. Inventing a publisher identity now would create an unverified claim and a hidden assumption; keeping it owner-set is the accurate state and satisfies "package cannot override".

**Residual risk / where counsel is genuinely needed.** None in this slice. Before any future submission, the owner should check the marketplace's then-current verification and listing rules; that may raise a legal/brand question (which legal entity or business name is verified) for the owner and, if needed, counsel. Not needed now.

**Settings keys.** `marketplace.submissionInThisSlice`, `.publisherIdentity`, `.publisherIdentityMustBeSetByOwner`, `.publisherIdentityMustBeVerifiedForTheMarketplace`, `.packageCannotOverridePublisherIdentity`.

---

## POL-006 — Email/SMS consent, sender identity, opt-out and Jeremy's invitation

**Question (policy-router).** The plan sends email invitations via SendGrid and SMS OTP to invited customers such as Jeremy. What consent basis, opt-out and sender identity should apply before any real send, and is Jeremy's invitation authorized?

**Recommended guidance for the owner.**

- **Sender identity:** use SendGrid with **`jason@glaudegode.com`** as the approved sender address and **"Glaude Gode"** as the from name (`approvedSender.provider`, `.email`, `.fromName`, `approvedByOwner: true`). This is the owner-provided approved sender (2026-12-29 UTC). The policy-router return and plan `REQ-017` still refer to from name **"AI OS"**; that wording is superseded by the owner's approved sender and must be aligned in the plan by its owner. **This note does not edit the plan.**
- **Email purpose and consent** (`emailPurposeConsent`): transactional account/invitation email only; owner/admin-initiated; target-specific; no automated bulk or drip campaigns; no marketing; not sold or shared with advertisers. Every invitation includes a plain **"why you received this"** line naming the inviter and agency (recommended text is recorded in the setting). For this one-off transactional flow the opt-out is to ignore or decline the invitation, and no further email is sent unless an owner/admin explicitly resends; no marketing unsubscribe or `List-Unsubscribe` header is recommended. Invitation content includes inviter, agency, role, expiry and masked phone hint, and never includes the roster or other members.
- **SMS** (`smsOtpConsent`): transactional verification only via Twilio Verify — sent only after the person enters their own phone for sign-in, or after an owner/admin creates an invitation and the invitee requests a code to the invitation's bound phone; on request only; no marketing; identify the service as Glaude Gode. The existing 3-per-phone-per-15-minute throttle stays.
- **Jeremy's invitation:** no real invitation, email or SMS to Jeremy (or anyone else) is authorized by this note. `jeremyInvitation.requiresOwnerGoAhead: true`, `goAheadGiven: false`. The owner must explicitly say go; until then tests and completion validation use fake providers only, as the plan already requires.

**Reasons.** Transactional, owner/admin-initiated invitations that the recipient can ignore or decline, sent to a specific business contact, are the narrowest use consistent with the product's purpose. The plain "why you received this" line makes the sender and reason visible. OTP SMS is requested by the person receiving it and verifies control of the bound phone, which is also an anti-abuse control. The approved sender comes directly from the owner. Keeping the "no real send without go-ahead" rule matches the plan (§9, §12) and the options plan.

**Residual risk / where counsel is genuinely needed.** Whether invitation email and OTP SMS fall under particular consent, opt-out or sender-identification rules (and whether an unsubscribe mechanism or sender postal address is required) is a legal determination — flagged `counselConfirm: true` for both `emailPurposeConsent` and `smsOtpConsent`. Confirmation matters most before sending at scale or to recipients beyond direct owner-initiated contacts. The owner's Twilio and SendGrid accounts remain subject to those providers' terms. Also verify that the binding used by the new Worker resolves to `jason@glaudegode.com`; do not alter the live signup Worker to change it.

**Settings keys.** `approvedSender.provider`, `.email`, `.fromName`, `.approvedByOwner`; `emailPurposeConsent.purpose`, `.initiation`, `.marketing`, `.whyYouReceivedThisLine`, `.whyYouReceivedThisText`, `.optOut`, `.counselConfirm`; `smsOtpConsent.purpose`, `.initiation`, `.marketing`, `.messageCadence`, `.identifyService`, `.counselConfirm`; `invitationContent.*`; `jeremyInvitation.requiresOwnerGoAhead`, `.goAheadGiven`.

---

## POL-007 — Hosted acceptance page assets (icons, images, fonts)

**Question (policy-router).** The plan specifies a self-contained HTML/CSS/JS acceptance page with no third-party resources. Does any third-party artwork or font ship, or what licence and attribution apply to anything added?

**Recommended guidance for the owner.** Confirm the default: the hosted page ships **no third-party icons, images, fonts, scripts or styles**; it is self-contained inline HTML/CSS/JS, uses only a **system font stack**, and keeps CSP `default-src 'none'` (with only the inline style/script allowances in plan REQ-026). No image asset is needed; any wordmark is text only. Verify at completion by inspecting the served `/invite/:token` HTML and headers for any external URL and confirming the CSP; the plan's page test covers this. If the owner later wants a logo, icon or webfont, record its source, licence and attribution in this settings file and on the page **before** it ships.

**Reasons.** No asset is identified in the plan or contract (`REQ-026`, `/invite/{token}`). Shipping nothing third-party is the lowest-risk, lowest-license-surface option and matches the existing CSP, which blocks external loads anyway. A completion check is cheap and keeps the setting honest.

**Residual risk / where counsel is genuinely needed.** None while no third-party asset ships; the setting should be revisited if assets are added (the licence of each added asset would be an owner/licence-review question). No counsel needed now.

**Settings keys.** `assets.hostedPageIsSelfContained`, `.thirdPartyIcons`, `.thirdPartyImages`, `.thirdPartyFonts`, `.thirdPartyScriptsOrStyles`, `.fontStrategy`, `.wordmark`, `.cspDefaultSrcNone`, `.verifyAtCompletion`, `.verification`.

---

## POL-008 — Open-source and third-party API terms

**Question (policy-router).** The plan uses `cloudflare/cloudflare-os` patterns only (Apache-2.0, commit `f348329`, no code copied) and calls third-party Twilio Verify and SendGrid APIs. Are those terms respected, and what attribution is required if code is later copied or third-party content embedded?

**Recommended guidance for the owner.** Confirm:

- **Cloudflare OS:** `cloudflare/cloudflare-os`, commit `f348329`, **Apache-2.0**, used for **patterns and invariants only**; **no code copied**; attribution is therefore **not triggered now** (`licensing.openSource.codeCopied: false`, `.attributionRequiredNow: false`). If code is later copied or a derivative work is created, include the Apache-2.0 license text, attribution/NOTICE and change markers, and review before merge (`ifCodeCopied`).
- **Third-party APIs:** Twilio Verify (SMS OTP via the existing signup Worker route) and SendGrid (invitation email) are used **as APIs under their applicable terms**; no vendor code, icons, fonts or other content is embedded (`vendorContentEmbedded: false`). No provider secrets are stored in the repo or in responses; they stay in the Secrets Store/credential seam.
- **No marketplace or other distribution claim** is made here that would require additional licences (see POL-005).

**Reasons.** The manifest records the repo, commit, license and "patterns/invariants only; no code copied" usage; the plan (§2, §13) and options plan record the same, and the license note says attribution is required only if code is reused. API calls under the provider's terms do not embed vendor code or content.

**Residual risk / where counsel is genuinely needed.** If Cloudflare OS code is ever copied, or third-party content embedded, a licence/attribution review is needed before merge — a legal/licence question at that point. The owner's Twilio and SendGrid accounts remain subject to those providers' terms, which can change; revisit if usage or terms change. No counsel needed now on the facts recorded.

**Settings keys.** `licensing.openSource.repo`, `.url`, `.commit`, `.license`, `.usage`, `.codeCopied`, `.attributionRequiredNow`, `.ifCodeCopied`; `licensing.thirdPartyApis.twilioVerify`, `.sendgrid`; `licensing.vendorContentEmbedded`; `licensing.counselConfirm`.

---

## Settings created

[`settings/policy.json`](../settings/policy.json) is the single editable defaults file. Metadata: `schemaVersion` `"1.0"`, `scope` `"P-27 / G-179 / agency-foundation-phase1"`, `updatedAt` current UTC, `status` `"recommended-defaults"`, `editable` `true`, `authority`, `notes`, `source`; it also lists `reviewItems` `POL-001..POL-008` with `reviewItemStatus` stating that no reviewer signoff/pass/resolution is recorded. **It contains no secret values** (the approved sender email is not a secret).

| Setting key | What it records | Default (summary) | `counselConfirm` |
|---|---|---|---|
| `approvedSender` | SendGrid sender for Glaude Gode | `jason@glaudegode.com`, from name `Glaude Gode`, `approvedByOwner: true` | — |
| `emailPurposeConsent` | Email purpose, consent posture, "why you received this", opt-out | Transactional invitations only; owner/admin-initiated; no marketing; opt out by ignoring/declining; no resends without explicit owner/admin action | `true` |
| `smsOtpConsent` | SMS OTP purpose and cadence | Transactional verification only to the entered/bound phone; no marketing; 3 per phone per 15 minutes | `true` |
| `invitationContent` | What invitation email contains | Inviter, agency, why-received line, expiry, masked phone hint; never roster/other members | — |
| `jeremyInvitation` | Real invitation authorization | `requiresOwnerGoAhead: true`, `goAheadGiven: false` | — |
| `dataMinimization` | What is collected/stored and what is never stored | Minimal verified phone/email/name/group records; never OTP codes, plaintext tokens, passwords, secrets, ad ids | — |
| `masking` | Masking in previews/rosters/lists and logs | Phone last 4; email local-part masked; no full contact in logs/errors | — |
| `dataRetention` | Retention per table and enforcement | users 30 days post-closure; otp_starts 24 hours; sessions 30-day TTL + 7 days; invitations 90 days post-terminal; events 24 months; purge job not yet built | `true` on `users`, `invitations`, `groupEvents`, `invitationEvents`; `false` on `otpStarts`, `sessions` |
| `privacy` | Hosting, subprocessors, residency preference, notice placement/content | Cloudflare + Twilio + SendGrid; US preference; notice on accept page, email footer, service docs; final URL null | `true` (residency + notice) |
| `complianceGate` | What the review gate does and does not establish | Engineering evidence: yes; legal certification: no; legal review before public/commercial launch: yes | `true` |
| `workspacePolicy` | Workspace authorization | Owner is admin; new Worker + D1 authorized; existing resources untouched; desktop plugin separate review | — |
| `marketplace` | Marketplace submission / publisher identity | No submission in this slice; publisher identity `null`, owner-set and verified before any future submission | — |
| `assets` | Hosted-page third-party assets | None (icons/images/fonts/scripts/styles all false); system fonts only; CSP `default-src 'none'`; verify at completion | — |
| `licensing` | Open-source and third-party terms | Cloudflare OS Apache-2.0 patterns only, no code copied, attribution not triggered; Twilio/SendGrid API terms; vendor content not embedded | `false` |

Top-level `counselConfirm: true` flags appear in `emailPurposeConsent`, `smsOtpConsent`, `dataRetention.users`, `dataRetention.invitations`, `dataRetention.groupEvents`, `dataRetention.invitationEvents`, `privacy.residency`, `privacy.notice`, and `complianceGate`. Each flag carries a plain-language note saying what counsel should confirm.

---

## Implementation alignment notes (flags only — no edits made)

1. **Sender from-name drift (plan `REQ-017`, line 82; also referenced in POL-006).** The plan says from name **"AI OS"**; the owner-approved setting is from name **"Glaude Gode"** with sender **`jason@glaudegode.com`**. The plan owner should align the plan before the SendGrid send path is built. Verify that the `SENDGRID_APPROVED_SENDER` binding used by the new Worker resolves to `jason@glaudegode.com`; if the shared Secrets Store value differs or is used by the live signup Worker, add a service-scoped binding through the approved route instead of changing the signup Worker.
2. **Retention is target policy, not yet enforced.** The frozen contract has no delete endpoint and this slice builds no purge job. `dataRetention.enforcement.implementedInThisSlice` is `false`. The plan's "append-only events" means the service API has no update/delete path; any retention purge must be a separate scheduled maintenance job, not a request-handler mutation. Until then nothing is deleted automatically — completion evidence must not claim retention enforcement.
3. **Residency must be recorded, not assumed.** Select the D1 location hint at creation if available and record the actual location in the deployment record; the privacy notice must describe Cloudflare/Twilio/SendGrid processing truthfully.
4. **Privacy notice final text and URL** are owner/counsel items (`privacy.notice.fullNoticeUrl: null`). The placement preference is on the hosted acceptance page, the invitation email footer and service docs.
5. **Verification at completion:** hosted page source/headers show no third-party assets and CSP `default-src 'none'` holds; automated tests and live checks use fake OTP/email providers and send no real SMS/email/invitation; masking is exercised in previews/rosters/lists.
6. **No changes outside the two deliverables.** The plan, manifest, OpenAPI contract, source code and `.review/returns` records are untouched; the gate records remain exactly as returned.

---

## What remains for the owner

These are genuinely owner-only decisions. **None is a blocking dead end for the internal build and validation**, because the settings defaults are usable as-is and every policy item is advisory.

1. **Adopt, edit or reject the recommended defaults.** The settings file is editable and the owner remains final authority. No reply is required to proceed on these defaults; changing a value later is a settings edit.
2. **Give explicit go-ahead before any real invitation, email or SMS** — including the invitation to Jeremy. `jeremyInvitation.goAheadGiven` stays `false` until the owner says go. Completion checks must stay non-messaging.
3. **Decide whether and when to engage counsel** for the flagged legal confirmations: retention/deletion obligations (POL-001), the privacy notice and its legal basis/residency (POL-002), whether the review/validation gate satisfies applicable compliance obligations (POL-004), and the consent/opt-out basis for email and SMS before broad or public sending (POL-006). Recommended timing: before general public or commercial launch; not required to start the internal build. Until then, do not represent the service as legally compliant or cleared.
4. **If a marketplace/plugin-store submission is ever planned (not in this slice):** set the verified developer/business name and check the marketplace's then-current rules; the package must not override it (POL-005).
5. **If third-party assets or Cloudflare OS code are ever added (not planned):** approve the licence and attribution before merge/ship (POL-007, POL-008).

Nothing in this note asks the owner to sign a reviewer's `needs_policy_legal_verification` item to unblock work. The policy-router returns stay as recorded, and these recommendations are guidance plus editable settings — not legal advice and not a legal clearance.

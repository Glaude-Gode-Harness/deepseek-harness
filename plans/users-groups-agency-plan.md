# Users, Groups & Agency — approved options plan (owner decision record)

**Status:** **APPROVED by the owner (Jason) on 2026-12-28** — **Option B in §4** (the owner's "4B"), staged; decisions **9.1–9.4, 9.5B, 9.6–9.12 approved**. This is the **options/decision record**: it authorizes no code by itself, and each build slice still needs its own detailed implementation plan, plan review and completion validation (see §10).
**Delivery note (recorded 2026-12-29 UTC; NOT part of the 2026-12-28 decision):** the Phase 1 slice (Milestone 1) has since been built and deployed — [`plans/agency-foundation-phase1.plan.md`](agency-foundation-phase1.plan.md) (plan review passed; now amended under the approved plan standard and awaiting a fresh independent review under the amended checklist), Worker `aios-account-service` + new D1 (deployed and live-verified 2026-12-29 UTC, recorded in `services/account-service/release-record.json`), completed-work review passed — and is now under an **active security hold** (T-800 remediation in progress, **not complete**). The delivery is **not accepted**; **T-792 must not be marked done** until remediation is complete, independently verified and the owner accepts. The hold is not lifted by this record. Milestones 2+ are not built.
**Date:** 2026-12-28 (UTC) for the owner decision; the reduced-profile amendments in this document were applied 2026-12-29 UTC under P-27 / G-182 / T-803.
**Board:** P-27 · goal **G-179** · task **T-793** (discovery + plan; this options record) · **T-792** (account-service build — built/deployed, under security hold, awaiting owner acceptance) · **T-791** (earlier design, in review) · plan-standard amendment context: goal **G-182** / task **T-803**.
**Decision owner:** Jason.
**Manifest:** [`plans/users-groups-agency-plan.manifest.json`](users-groups-agency-plan.manifest.json) — `schemaVersion` 2.0, `planType: "options"`, reduced profile.
**Research index:** [`research/users-groups-agency-plan/research.md`](../research/users-groups-agency-plan/research.md) — the reduced bundle/index for this options record; it points at the shared research notes in place (see §13).
**Inputs:**
- Direction and model: [`docs/USERS_AND_GROUPS.md`](../docs/USERS_AND_GROUPS.md).
- Workshops/workspaces/apps: [`research/cloudflare-os-workshops.md`](../research/cloudflare-os-workshops.md).
- Users, groups, sharing, invitations, UI: [`research/cloudflare-os-people-sharing.md`](../research/cloudflare-os-people-sharing.md).
- The 36 Cloudflare OS plans and how to convert them: [`research/cloudflare-os-plans.md`](../research/cloudflare-os-plans.md).
- Existing phone-OTP boundary relied on by decision 9.5B: [`docs/ONBOARDING.md`](../docs/ONBOARDING.md) (existing signup Worker SMS route + Twilio Verify via the Identity MCP server).
- Pinned reference: `cloudflare/cloudflare-os` at commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24) — referenced by URL and commit; **no local host path is recorded**; read-only, no Cloudflare OS code copied. An earlier reading at `23385a19a025e05826f20e38e958a1ccd71633bb` (2026-12-15) is superseded and not relied on. The upstream commit is **UNVERIFIED** in this repository session (it was not fetched or re-checked against upstream; see §13 and the citation appendix).

### Owner approval and mandatory process requirements (2026-12-28)

- **Scope:** keep it tight. Build **Option B** in stages; the first build slice is the **hosted account service + Agency membership + invitations** (Milestone 1). Sharing stays Milestone 2 and is not started until its own detailed plan is approved.
- **Identity:** **9.5B approved — verified identity, phone is the only way.** Phone OTP is the only sign-in and account-creation factor. Email is a delivery/contact channel only; there is no email-first identity and no email OTP sign-in. The draft migration's email-keyed users table is superseded.
- **Mandatory work items:**
  1. **A more detailed plan with a plan review and validation checks after completion.** No product code resumes on the strength of this options plan; each build slice gets a detailed plan, an independent plan review, and completion validation evidence.
  2. **Every plan includes a gate that ensures the open-source repo location, API docs, and validation method are included with a plan manifest.** The standard, schema and gate are in `plans/README.md`, `spec/plan-manifest.schema.json`, and `scripts/plan-gate.mjs` (`npm run plan:check`). A plan without a passing manifest gate is not approved to build.

---

## 1. Recommendation in one page

**Recommended: Option B — Agency membership + invitations, then group-keyed sharing (staged).**

1. Build our own hosted account service (**new Cloudflare Worker + D1**) for users, Agencies, memberships, invitations and the hosted accept page. Keep the live signup Worker untouched.
2. Make **Agency** a membership container **and** a share principal. A share is one grant `resource → Agency → role`, resolved against active members at every access check — never copied to members.
3. Define the product hierarchy in our own words: **User → Workspace (DSH) → App (AI OS Desktop)**, with Template/Blueprint as a later option. **Do not introduce a "Workshop" entity.** In Cloudflare OS "Workshop" is the name of the whole application, and their real model is Workspace (container) → Gadget (app) → Blueprint (template).
4. Lead with the owner's principle: **intent-first**. The user says "add Jeremy to my Agency" or "share this with my Agency group". The agent resolves people, groups and resources, shows exactly what will happen and who gains access, asks only for the decision it needs, then executes through server-checked tools and reports the real result. No gatekeepers, connectors, permission graphs or infrastructure configuration in the normal path.
5. **Do not copy Cloudflare OS's runtime or UX.** Borrow its permission invariants, token discipline, role-scoped visibility, consequence previews, truthful states and a few UI patterns. Reject its config-heavy setup, Durable Objects/Dynamic Workers/RPC stack, share-links-as-invites, global user directory and ownerless-group semantics.
6. Keep **shared collaborative container** work (Cloudflare-OS-style "Workshop" where several people edit the same apps) as a separate future option (**Option C**). It is much larger and conflicts with the current per-profile isolation direction.

**What this gives:** Jason can create an **Agency** group, invite **Jeremy Lewis (AgentHouse AI)** by a real email invitation, Jeremy accepts on a hosted page after proving his contact, and the Agency can later share a workspace/app with the group — while customers keep their own AI OS and never see the roster.

### 1.1 Decision logic — how this decision was reached

The diagram below is the **decision logic only** (problem → discovery findings → options → criteria → owner decision → roadmap → slice plans). It is not a runtime sequence, state model or API flow: this record defines no handler, schema, migration or interface. It is diagram **D-1** in the manifest `design.diagrams[]`.

```mermaid
%% D-1 — decision logic for the 2026-12-28 owner decision (no runtime behaviour is defined by this options record)
flowchart TD
  P["Problem: the owner needs to add a customer to an Agency and reach them cross-device; local profiles have no hosted groups, memberships or invitations"] --> D["Discovery: read the three Cloudflare OS research notes against commit f348329877d85e98087aa80f5ff984f1d20b2b67 (2026-12-24)"]
  D --> F1["Finding: no stored named groups in Cloudflare OS; no invitation flow; share links are reusable capability URLs, not invitations"]
  D --> F2["Finding: reusable invariants — one authoritative ACL, role-scoped visibility, at least one owner, revoke at the next check, honest states"]
  F1 --> O["Options shaped: A directory and invitations / B A plus share-to-group / C collaborative containers / D local preview"]
  F2 --> O
  O --> E["Evaluate against owner criteria: real cross-device invite, share something with an Agency, intent-first fit, effort and risk"]
  E --> A["Option A: good first milestone, no sharing"]
  E --> B["Option B: approves the direction, staged M1 + M2"]
  E --> C["Option C: later only, separate direction"]
  E --> D2["Option D: not recommended as the real feature"]
  A --> G{"Owner decision, 2026-12-28"}
  B --> G
  C --> G
  D2 --> G
  G -->|"Approved: Option B staged"| R["Roadmap: Phase 0 decision freeze, Phase 1 hosted account service, Phase 2 desktop Groups, Phase 3 share-to-group, Phase 4 later options"]
  R --> X["Decisions 9.1 to 9.12 recorded, including 9.5B phone-only identity"]
  X --> S1["Phase 1 slice plan: plans/agency-foundation-phase1.plan.md — its own manifest gate and independent review"]
  X --> S2["Phase 2 and Phase 3: not planned yet; each needs its own detailed plan before code"]
  S1 --> N["Delivery note, recorded 2026-12-29 UTC and NOT part of the 2026-12-28 decision: Phase 1 built and deployed; active security hold T-800; not accepted (services/account-service/release-record.json)"]
```

The terminal **delivery note** is deliberately separate from the decision. The 2026-12-28 decision did not decide deployment or acceptance; the delivery state comes from `services/account-service/release-record.json` and must never be read as this options plan approving delivery or lifting the hold.

---

## 2. What discovery found

### 2.1 Cloudflare OS: the "workshop" question

| Term | What it actually is in Cloudflare OS | Evidence |
|---|---|---|
| **Workshop** | The application name ("Gadgets Workshop", `@gadgets/workshop-*`), later branded Cloudflare OS. Not an entity. The five packages the owner highlighted are the app's layers: kernel, evals, two UIs, shared RPC schema. | `research/cloudflare-os-workshops.md` §"What a workshop is" |
| **Workspace** | The owned container: one `Overseer` Durable Object and everything in it — chats, gadgets/apps, gatekeepers/connections, outputs. Owned by one user (`ownerId`), set on first open. | same §"Entity map", "Lifecycle" |
| **Gadget** | The app instance inside a workspace, run in a Dynamic Worker facet. One workspace can hold several. The Library's **Apps** tab lists gadgets. | same |
| **Blueprint** | Shareable template code that others instantiate into a new workspace. No automatic updates. | same |
| **Gatekeeper** | Connector/capability adapter to an external service, not an app. | same |

Consequences:
- "Creating different workshops like apps" maps to **creating workspaces and apps inside them**. There is no per-app "Workshop" object to copy.
- Ownership is single-user; the owner is the implicit root for sharing. The research found **no ownership-transfer RPC**; only the owner deletes a workspace (with a tombstone and wipe).
- Their **sharing** is collaboration inside one shared container (`build` = edit the workspace) or use of named gadgets (`use`, optionally view-only snapshot). Ours is different: an **Agency** is a membership group and sharing principal over resources that users keep separately.

### 2.2 Users, groups, sharing and invitations

- **Users are real and server-side**: account objects keyed by verified email (Cloudflare Access/OAuth) or lowercased username. Sign-in is password, allowlisted OAuth, or Cloudflare Access. A deployment-wide lazy user directory powers name/email search when allowed.
- **No named groups exist.** `packages/ui/src/lists/nameGroups.ts` is A–Z display grouping for lists. The "Everyone in {workspace}" row with a group icon is a non-interactive aggregate of that workspace's editors; "Anyone with your link" is the share-link row. Gatekeeper `{kind:"group", email}` is a provider-reported audience, not a Cloudflare OS group. There is no stored group, membership record, team, organisation or group-as-principal.
- **Sharing roles**: `build` (edit the whole workspace and invite) and `use` (use named gadgets, live or view-only snapshot). Access is a permission graph rooted at the owner, recomputed at each open. Removing a collaborator or revoking a link is lazy in the graph (no cascade) but live sessions are force-restarted and listings refreshed on narrowing. `ownerInvitesOnly` is a one-way latch; `containsRestrictedData` triggers observer/preflight verification. Roster is owner/build-only; a `use` viewer sees only their own row.
- **Share links are not invitations**: 128-bit keys with only an HMAC hash stored, revocable and rotatable — but durable, reusable, not expiring, not target-bound, and any signed-in account can redeem them. Redemption grants access immediately.
- **There is no invitation flow**: `addCollaborator` adds an **existing** account by exact username/email and returns null if none exists. There is no invitation record, status, token, expiry, accept page, decline, resend, email or SMS; push notifications only cover task completion and permission requests.
- **No multi-tenant/agency/customer structure**: one deployment, one user namespace, no org container, no delegated administration between customers, no network effect across deployments.

### 2.3 What the plans add

The 36 plans are design records at mixed maturity, not a product spec. The useful ones are about **invariants and acceptance**, not machinery:

- **`context-collection-sharing.md`** — the strongest reusable access model: one authoritative server-side ACL; discovery separate from authorization; roles with a permission matrix; ownership invariants (at least one owner, last owner cannot leave without transfer, batch guard); live checks on every call despite stale indexes/sessions; derived credentials revoked when their issuer loses authority; a concrete acceptance list.
- **`gmail-group-sharing.md`** — live identity-provider group membership checked with the **member's own credential**; stable provider IDs (not email addresses); direct members only; fail closed; explicit revocation window. Mail-reading mechanics are Cloudflare-specific.
- **`skill-collections.md`** — a direct validation of our group-grant design: fanning a share out per member "wouldn't follow membership changes". Share once with the group, resolve live.
- **`restricted-data-sharing.md`** — a historical plan; useful for fail-closed admission and an accepted-risk ledger, but its one-step share-key redemption (grant before verification) and minutes-long lazy revocation should be **rejected** for Agency invitations.
- **`workshop-app-port.md`**, **`gadget-approvals.md`**, **`agents.md`**, **`decision-models.md`** — UX/state honesty, approvals belong to the user (not the agent), agents as managed entities, and admin switches re-checked on every call.

### 2.4 The intent-first principle (owner positioning)

Cloudflare OS asks people to configure gatekeepers, connectors, providers, workspaces and capability rules. Its strength is permission rigor; its cost is setup. Our product's advantage is that **intent is the interface**:

- The user states the outcome ("share this with my Agency group"; "add Jeremy to my Agency").
- The agent resolves the entities, picks sensible defaults, does the setup, and shows only the decision/approval that matters.
- Infrastructure (Worker, D1, email sender, tokens, expiry, audit) is invisible to the end user and handled by the system.
- Advanced controls exist behind **Admin**, not in the normal path.
- Zero configuration never means hidden truth: the user can always see who has access, what was sent, what failed, what expires and what was revoked.

This is the top evaluation criterion for the options below.

---

## 3. Product model proposed for our AI OS

### 3.1 Nouns (glossary)

| Noun | Proposed meaning | Notes |
|---|---|---|
| **User** | A person's platform account: **verified phone (the only identity)**, display name, plan; email is a contact/delivery address only. | Local DSH profiles stay device/workspace sessions; linking a platform account to a local profile is a later step. |
| **Agency (Group)** | A named membership container and a share principal. Type `agency` first. | Owner/admin/customer roles are **organisational**; they are not resource roles. A user can belong to several Agencies. |
| **Membership** | `(groupId, userId)` with role and status (active/suspended), joinedAt, invitedBy. | One row per pair. |
| **Invitation** | A single-use, expiring offer to join an Agency, **bound to the invited phone** (identity) and a delivery email, with a role. States: pending → accepted / declined / expired / revoked. | Resend rotates the token; a pending invitation is not a member. Acceptance requires OTP to the bound phone. |
| **Resource** | Something with an owner that can be shared. | **First: a DSH Workspace (container).** Later: an AI OS App inside it, a document, a Template. |
| **Grant** | `resourceId → principal (user or group) → role`, with who granted it and when. | **Group grants are resolved live against active memberships; never copied to users.** |
| **Workshop** | **Not our noun.** In Cloudflare OS it is the application name; their container is Workspace and their app is Gadget. | Avoid "Workshop"/"Gadget" in our UI. |

**Workshop / app structure options:**

| Option | Shape | Assessment |
|---|---|---|
| **W1 — recommended** | Keep **User → Workspace (DSH) → App (AI OS Desktop)**; Template/Blueprint as a later option. Agency is separate and can be a principal on grants. | Minimal new vocabulary; uses existing DSH workspace and desktop app concepts; supports per-profile isolation. |
| W2 | Introduce a new **Workshop** container separate from DSH workspaces, holding several AI OS apps; Template = copyable app. | Closest to Cloudflare OS; new storage/UI/semantics; more surface before the first real invite. Revisit only if shared containers are wanted (Option C). |
| W3 | One Workshop = one app/container (collapse them). | Simplest today, but conflates container and app; Cloudflare OS separates them precisely because a container holds several apps. Not recommended. |

### 3.2 Roles and authority

| Context | Role | Meaning |
|---|---|---|
| Agency | **owner** | Owns the group; invites/removes admins and customers; transfers ownership; deletes the group; (future) billing. Cannot be removed by member removal. |
| Agency | **admin** | Invites/removes customers, views the roster. Cannot delete the group, transfer ownership, change the owner, or invite/remove an admin (recommendation). |
| Agency | **customer** | Accepts an invitation; sees the Agency name and own role; uses their own AI OS. **Never sees the roster.** |
| Resource | **view** | Read-only. |
| Resource | **use** | Operate/run the shared thing without modifying it. |
| Resource | **edit** | Modify the resource; sharing rights only if the policy explicitly grants them. |

**Keep group roles and resource roles separate.** An Agency admin is not automatically able to edit or re-share another owner's resource. In v1 only the resource owner (or a grant that explicitly includes sharing) may share a resource. An Agency role alone never confers re-share authority.

### 3.3 The intent-first flows (target behaviour)

These are **target behaviours**, not delivered behaviour. Each flow carries a serving-slice label so no reader mistakes the target for a shipped capability; delivery status is recorded separately in the header delivery note, the roadmap status notes (§5) and `services/account-service/release-record.json`.

1. **"Add Jeremy to my Agency group."**
   - **Serving slice (target):** Phase 1 — hosted account service + hosted accept page (built and deployed, under active security hold, not accepted); desktop Groups UI and agent tool path — Phase 2/later (not built).
   - The agent lists the Agencies the signed-in user owns/admins. If there is no Agency, it offers to create one (name suggested, confirmation required).
   - It shows the invitation card: Agency name, Jeremy's phone (identity), delivery email, role **Customer**, expiry. The user confirms.
   - Server creates a single-use, expiring, phone-bound invitation and emails the link to the delivery address (copy-link fallback if email delivery fails). Result: "Invitation sent to jeremy@… — expires in 7 days." Status is **Sent** only when the mail provider accepted it.
   - Jeremy opens the hosted page, sees the Agency/inviter/role, enters the invited phone number and verifies the SMS OTP, accepts, gets an account/session and membership. **Email is delivery only; phone OTP is the only identity factor.** The owner sees "Jeremy Lewis — Customer — Active".
2. **"Share this with my Agency group."**
   - **Serving slice (target):** Phase 3 (Milestone 2) — not built; no grant schema exists yet.
   - The agent identifies the resource (e.g., the current DSH workspace, later an app), the Agency group, and the access level in plain words (view/use/edit). Default is the least access that meets the stated intent.
   - It shows: who gains access (active members), what they can do, what data the resource depends on that those members must themselves be able to open (advisory "unknown" allowed), and asks for confirmation.
   - Server writes **one grant keyed by the group**; access is computed live. Result: "Shared with Agency — 3 active customers can view it." No per-member copies.
3. **"Remove Jeremy from the Agency."**
   - **Serving slice (target):** Phase 1 API only (membership removal; built/deployed under hold); Phase 2 UI (not built).
   - The agent shows what he loses: the Agency membership and every resource shared with the Agency (and any grants that depended on it), plus who else is affected (e.g., other dependants).
   - On confirmation the membership is revoked; access stops at the next check and live sessions/listings are refreshed. No silent ownerless state.
4. **Customer side.** "What has my Agency shared with me?" lists resources and any pending questions. The customer sees own membership, own pending requests and who can decide them — **never the roster**. **Serving slice (target):** Phase 3 (not built).
5. **Guardrails.** The agent never decides access and has no authority of its own. Reads/lists/previews may run from the user's request. Creating an Agency, membership changes, role changes, invitations, resends/revokes and share grants/revokes require an explicit human confirmation (high-impact or restricted actions also require owner approval, T-787). No "Auto" mode for membership changes in v1.

### 3.4 Where things live

- **Hosted account service (our code, new Worker + D1):** users, memberships, Agency groups, invitations, grants, sessions, audit. Source of truth and sole authorization point. Identity is verified phone via Twilio Verify (existing SMS OTP route/reuse of the verified signup Worker); SendGrid delivers invitation emails. No secret values in repo or chat. The live signup Worker stays untouched.
- **AI OS Desktop (later milestone):** Groups app (create/list Agency, invite, members, pending invitations, resend/revoke, roles), Profile sign-in state, hosted invitation accept page served by the account service, agent tools behind the Host. Session tokens stay in the Host credential seam/Vault, never in browser localStorage or the repo.
- **Not in this plan:** AI Gateway 50-free request gate (T-790), API keys for customers, billing, IdP sync, shared collaborative containers, templates, public links, platform-admin console, email-first identity or email OTP sign-in.

---

## 4. Options

### Option A — Agency directory + invitations (foundation only)

- **Scope:** hosted account service with users, **phone-verified sign-in**, sessions, Agency groups, memberships, invitations + accept page, Groups UI, audit, rate limits. **No resource sharing yet.**
- **Answers:** Jason can create an Agency, invite Jeremy, Jeremy accepts and is a member; customers join the platform.
- **Does not answer:** "share something with my Agency group" — no grants, no agent share path.
- **Effort:** medium. **Risk:** low. **Intent-first fit:** good, but the agent can only manage people and groups, not share resources.
- **When to choose:** if getting real customers onto the platform is the only immediate goal, with sharing explicitly deferred.

### Option B — Agency membership + share-to-group (recommended)

- **Scope:** Option A, then resource grants to groups: one resource type first (recommend a **DSH Workspace container**), live permission check, share/revoke API, agent tools and intent-first flow, consequence previews, audit, derived-credential policy, plus the desktop Groups/sign-in surfaces.
- **Answers:** both halves of the real situation — **add a customer to an Agency** and **share something with that Agency**. Group-keyed grants follow membership changes automatically.
- **Sequencing (recommended):** Milestone 1 = Option A (real invite to Jeremy); Milestone 2 = share-to-group for the chosen resource type. Approving B approves the direction; each milestone is separately gated and live-verified.
- **Effort:** large, staged. **Risk:** medium — the extra risk is resource ownership/permission semantics and revocation in a local-first client; both are spelled out below.
- **Intent-first fit:** strongest: "share this with my Agency group" is the product.
- **When to choose:** the default — it matches the owner's stated real-world need and the network-effect goal.

### Option C — Cloudflare-OS-style collaborative workshop containers

- **Scope:** a shared container ("Workshop" / shared Workspace) with its own chats, apps and connections; members collaborate on the **same** apps; roles like owner/build/use/view; Templates/Blueprints; group as a principal on top. This is Cloudflare OS's real model.
- **Answers:** multi-user collaboration inside one shared place (an agency builds and runs apps with customers, or customers share a working container).
- **Cost/risk:** very large. It changes isolation assumptions (customers inside one container may see each other's metadata/activity), touches DSH workspace semantics and local-first state, needs sharing graphs/re-sharing/ownership-transfer decisions, and risks becoming configuration-heavy. It also goes beyond "share something with a group".
- **Intent-first fit:** possible if the agent hides the setup, but the underlying model is heavier and the user pays for it in complexity.
- **When to choose:** only if the product direction explicitly includes shared collaborative workspaces/apps as a first-class surface. Keep as a later option; the Workspace → App → Template mental model from research is worth borrowing if we get there.

### Option D — Local-only preview (not recommended as the real feature)

- **Scope:** Groups/memberships/invitations in local storage only, redeemable by another local profile on this host.
- **Answers:** a UI/state-machine demo only. **No real invitation reaches Jeremy**, no cross-device accounts, no network effect. Must be labelled "Local preview — invites work only on this device".
- **When to choose:** only if the owner wants to see the screens before the hosted service exists. Do not present it as an invitation to the platform.

### Comparison

| Option | Real cross-device invite | Share something with an Agency | Intent-first agent path | Relative effort | Risk | Verdict |
|---|---|---|---|---|---|---|
| **A** — Agency + invitations | Yes | No (later) | Partial (people only) | Medium | Low | Good first milestone; approve B if sharing is the point |
| **B** — A + share-to-group | Yes | Yes (one resource type first) | Yes | Large, staged | Medium | **Recommended** |
| **C** — collaborative workshop containers | Yes | Shared container collaboration | Complex to hide | Very large | High | Later only, separate direction |
| **D** — local preview | No | No real access | No | Small | Misleading if unlabelled | Not recommended as the real feature |

**Not recommended:** adopting Cloudflare OS itself as our product, or copying its Durable Object / Dynamic Worker / RPC / gatekeeper / Blueprint-git stack. It is a different application with a different configuration model; we take the patterns, not the implementation.

---

## 5. Roadmap — Option B approved (staged)

**Phase 0 — Decision freeze and instructions (no product code).**
**Approved 2026-12-28** (decisions 9.1–9.4, 9.5B, 9.6–9.12). Update `docs/USERS_AND_GROUPS.md` from direction to the approved decisions. Write a **detailed plan for each build slice** with a plan manifest, then run an **independent plan review** before any code. Write the DeepSeek/DSH-ready instruction document `docs/AGENCY_INSTRUCTIONS.md` using the template in §7. Gate: `npm run plan:check` passes for the manifest (open-source repo location, API docs, validation method); the plan review passes (no blocking failures); the instruction is owner-approved.

**Phase 1 — Hosted account service + invitation acceptance (Milestone 1).**
New Worker `aios-account-service` in `services/account-service/`, new D1, migration SQL. **Phone-verified identity only:** sign-in and account creation require phone OTP via Twilio Verify (reuse the existing signup Worker route or the same Secrets Store bindings); email is delivery/contact only. Sessions, users, Agencies, memberships, invitations bound to the invited phone, hosted accept page, audit events, rate limits. Deploy new Worker + D1; do not touch the live signup Worker. Tests run against real SQLite (D1 adapter) covering phone OTP auth, roles, single-use/expiry/resend rotation/revoke/removal, email-failure fallback, the HTML page and concurrency. Live: health, unauthorized 401, invalid token, valid preview without sending a real invite until the owner says go.
Gate: detailed Phase-1 plan has passed plan review; migration/schema revised for phone identity; tests pass; Worker live; **owner-approved completion validation checks recorded**; no real invitation to Jeremy until the owner says go.
**Status (recorded 2026-12-29 UTC; NOT part of the 2026-12-28 decision):** Phase 1 is built and deployed — `aios-account-service` + new D1, live-verified 2026-12-29 UTC; the slice plan is [`plans/agency-foundation-phase1.plan.md`](agency-foundation-phase1.plan.md) (amended under the approved plan standard and awaiting a fresh independent review under the amended checklist); completed-work review passed. The delivery is under an **active security hold** (T-800 remediation in progress, not complete), is **not accepted**, and T-792 must not be marked done until remediation is complete, independently verified and the owner accepts. `services/account-service/release-record.json` is the record of this state. The gate above describes the original roadmap gate, not a claim that acceptance is complete.

**Phase 2 — Desktop Groups and account sign-in (Milestone 1).**
Host-side account-service session (Vault), Groups app (create/list Agency, invite, members/roles, pending invitations, resend/revoke, remove customer), Profile account **phone OTP** sign-in state, accept-page handoff. Gate: live flow with a test account/phone — create Agency, invite, accept with OTP in a browser, revoke, remove; customer view shows own membership only; no roster leak; owner's local profile and owner demo behaviour unchanged. This slice gets its own detailed plan + manifest gate before code. **Status (2026-12-29 UTC):** not built; not planned in detail yet.

**Phase 3 — Share-to-group (Milestone 2).**
First resource type per §9 Q2 (recommend DSH Workspace). `grants(resourceId, principal user|group, role view|use|edit)` with provenance. **One** server policy function for every entry point (API, agent tools, UI) answering "effective role for (user, group, resource)". Agent tools: `groups.list`, `groups.members`, `groups.invite`, `share.grant`, `share.list`, `share.revoke`; reads/previews free, mutations human-confirmed, sensitive shares via T-787. Share and removal consequence previews; live revocation at the next check and refresh of live sessions/listings; audit. Gate: tests for group-grant resolution, view/use/edit, membership removal cutting access, unauthorized/agent self-grant refused, external revocation with stale cache/session, and a live smoke through the agent prompt. No derived-credential story yet until T-790 API keys exist; record the policy now. **Status (2026-12-29 UTC):** not built; no grant schema exists; needs its own detailed plan before code.

**Phase 4 — Later options (not committed).**
App-level resources inside a workspace; Templates/Blueprints; shared collaborative containers (Option C direction); IdP-synced membership; view-only/snapshot and public/agency-wide visibility; platform-admin surface; billing/entitlement; derived-credential revocation for T-790 API keys.

**Sequencing note:** T-790 (authoritative 50-free request gate in an account-service Worker + D1 with customer API keys) remains a separate task. The account service built here is the right future home for customer/API-key tables; this plan does not implement the gate or issue keys.

---

## 6. Invariants and intent-first UX rules to adopt

These are cheap to freeze now and expensive to change later; each should have a negative test.

1. **Server authoritative.** Every group, membership, invitation and grant mutation is checked server-side; the desktop UI and the agent are projections. Hidden UI controls are not authorization. One policy function is used by management reads, agent tools, catalogs and any verification.
2. **Role separation.** Agency roles (owner/admin/customer) are organisational; resource roles (view/use/edit) are per-resource. A group role never confers ownership of or re-share authority over another user's resource unless explicitly granted.
3. **At least one active owner per Agency.** The owner cannot be removed through member removal; the last owner must transfer ownership before leaving; a batch change that would remove every owner is rejected.
4. **Group grants resolve live; never copy to members.** A group grant applies to every active member at check time; removing someone from the Agency removes that access on the next check. Discovery/listing never grants access.
5. **Revocation is effective.** Revoked invitations, removed members and revoked grants stop access at the next check; live sessions/listings that relied on the removed access are refreshed or denied. No cache (D1 or otherwise) is the authority.
6. **Invitation hygiene.** At least 128 bits of randomness; only a hash stored; single-use; expiring (7 days default); bound to group + invited phone + delivery email + role; no account-existence oracle; resend rotates the token and invalidates the old one; revoke/decline/expire invalidates it; acceptance is one atomic step after OTP to the invited phone is verified.
7. **Identity is server-verified and phone-only.** User-supplied names or ids never establish identity; the only identity factor is a verified phone OTP (email is delivery/contact only; no email-first identity, no email OTP sign-in). No passwords, API keys or OTPs are collected through invitation forms or returned by the API; secrets stay in the credential seam.
8. **Fail closed.** An error, outage or expired credential in verification/authorization is a denial, never a grant.
9. **Audit is append-only.** Invitation, membership, role, grant and revocation events record actor, time and action; the record is written atomically with the decision.
10. **Derived credentials follow authority.** When T-790 issues API keys/tokens through an Agency role, losing that authority revokes what the person minted through it (personal keys untouched). Record the issuer from day one.
11. **Preflight is advisory, not theatre.** Show what will be exposed and what is unknown; never oversell "safe"; restrictive checks are enforced separately. No view-only/snapshot shares without an explicit disclosure decision.
12. **Intent-first and approvals.** The agent never holds authority of its own; reads/previews run from the user's request; Agency creation, membership/role changes, invitations, resends/revokes and grant changes require explicit human confirmation; restricted/high-impact actions require owner approval; no Auto mode for membership changes in v1; customers see their own pending asks, never the roster.

### Rejected Cloudflare OS patterns (do not "adopt" these from the plans)

- **Share links as Agency invitations** — durable, reusable, any signed-in account, no expiry/target binding, immediate grant.
- **Add-existing-account-only "invitation"** — needs an existing account, sends nothing, has no pending/accept/decline/resend states.
- **One-step redemption that grants before verification** — accepted residual in `restricted-data-sharing.md`; our invitations are verify-then-grant in one transaction.
- **Minutes-long membership caches as the access authority** — fine for external provider calls, not for our D1.
- **Per-member fan-out of a group share** — does not follow membership changes; explicitly rejected in `skill-collections.md`.
- **Deployment-wide user search and existence disclosure** — our invitations go to exact targets; no platform directory for customers.
- **Ownerless continuation by default** — an Agency with customers must not silently lose its owner; transfer/recovery is explicit.
- **Build-collaborators-can-invite-anyone as our admin rule** — our admin is a deliberate middle tier; Cloudflare's editor role is not our admin.
- **Public link sharing / view-only snapshot** in the first share slice — separate decision with disclosure risk.
- **Cloudflare runtime and UI machinery** — Durable Objects per user/workspace, Dynamic Worker facets, Cap'n Web RPC, gatekeepers/observer verification, git-backed blueprint engine, KV/R2/DO replication, Kumo/Phosphor/TanStack UI. We build a Worker + D1 account service and a Host-mediated desktop client.

---

## 7. Converting Cloudflare OS plans into DeepSeek/DSH instructions

The Cloudflare OS plans are written for Cloudflare engineers. Convert the **decisions, product rules, invariants and acceptance criteria**, not the mechanism sections. The full extraction rules, instruction template and three worked examples (IdP-synced membership; Agency roles/ownership; agent-led approvals) are in [`research/cloudflare-os-plans.md`](../research/cloudflare-os-plans.md) §5. Summary:

- **Extract:** problem/intent, current boundary, numbered testable requirements, entities and invariants, role/authority matrix, acceptance criteria, phases/gates, non-goals, rejected alternatives, accepted risks, owner-decision questions. Cite the source plan and mark each item `Decided in source` / `Proposed` / `For us to decide`.
- **Drop or re-derive:** Durable Objects, Dynamic Workers, Cap'n Web RPC, Kumo UI, gatekeepers/observer kit, Workers AI, git/blueprint storage, provider-specific APIs, quotas.
- **Restate in our nouns:** User, Agency (Group), Membership, Invitation, Resource, Grant, Workspace, App, Template, Account service, Agent. No "gatekeeper/gadget/workpiece/collection" in requirements.
- **Every requirement gets an acceptance criterion and evidence** (test name/command, plus live smoke where relevant). Do not treat mocked forwarding tests as proof of delivery.
- **Owner decisions stay visible** in a dedicated block; an implementation task must not silently choose them.
- **Output location after approval:** `docs/AGENCY_INSTRUCTIONS.md` (one file; per-milestone instruction blocks), linked from the approved `docs/USERS_AND_GROUPS.md` and the board task/runbook packet. The instruction's status is `owner-approved` only after Jason approves this plan and the decisions in §9.

Template headings: Problem & intent · Current boundary · Product requirements (REQ-n) · Entities & invariants · Roles & authority matrix · Interfaces (decided only; TBD marked) · Phases & gates · Acceptance criteria · Non-goals / rejected alternatives / accepted risks · Owner decisions needed · Source map & unknowns.

---

## 8. Risks and honest limits

- **Identity fragmentation:** today's desktop profiles are local (`aios_profiles.json`) with real phone OTP; the hosted account service is a separate identity unless explicitly linked. **Approved: phone-verified identity is the only way**; linking the local desktop profile to the hosted account is a later milestone. Do not imply the desktop profile is already a platform account.
- **The real invitation needs a hosted route + email sender + phone OTP.** SendGrid and Twilio live in Cloudflare Secrets Store; the new service can bind them (or reuse the verified signup Worker route) without exposing values. Until deployed, no email/SMS can be sent.
- **Local-first caching:** a local desktop that caches shared resources needs invalidation on revocation; the first share slice should deny at the server on the next request and refresh listings. Full offline enforcement is out of scope and must be stated.
- **Scope creep:** the Cloudflare OS surface is huge (re-sharing graphs, templates, gatekeepers, observers, admin inspection). The plan deliberately stops at memberships + invitations + one resource type for grants.
- **Agent misuse:** the agent must not be able to invite, remove, grant or revoke without the signed-in user's confirmed action. The server must enforce; prompt-level "please confirm" is not security.
- **Email delivery is not delivery to the inbox:** "Sent" means the mail provider accepted it. A failed send keeps the invitation pending and surfaces a copy-link fallback.
- **Shared-container collaboration (Option C)** would need a separate isolation/privacy decision; it is not assumed by this plan.
- **No AI Gateway gate or customer API keys here** (T-790 remains backlog). The 50-free entitlement is still a display model until T-790 lands.
- **Research is static:** the three notes are source reading, not runtime verification; the 36 plans are at mixed maturity. Evidence is cited so claims can be re-checked.

---

## 9. Decisions — approved by the owner, 2026-12-28

**Approved:** 9.1–9.4 as recommended; **9.5B — verified identity with phone as the only way**; 9.6–9.12 as recommended. Retained here as the decision record. The original recommendation wording is kept for traceability.

1. **Build option.** ✅ **Approved: Option B**, staged: Milestone 1 = Agency + invitations; Milestone 2 = share-to-group. Alternatives: Option A first only; Option C later only after explicit direction.
2. **First shareable resource.** ✅ Recommend a **DSH Workspace container** first (grants at container level; apps inside later). Alternative: a desktop App directly; or both. This decides what "workshop" means for sharing.
3. **Structure/vocabulary.** ✅ Recommend **W1**: User → Workspace (DSH) → App (AI OS Desktop), Template later; no new "Workshop" entity; Agency is not a shared container. Alternative: W2 new Workshop container (bigger; closer to Cloudflare OS).
4. **Agency ownership.** ✅ Recommend **co-owners allowed** (owners are peers; at least one active owner; last owner must transfer before leaving; a batch that removes all owners is rejected), plus an explicit transfer; block owner offboarding while owner of a non-empty Agency; platform-admin recovery later. Alternative: single owner only with transfer.
5. **Identity and invite channel.** ✅ **Approved: B — phone-verified identity; phone is the only way.** Phone OTP is the only sign-in and account-creation factor (Twilio Verify via the existing SMS route/Secrets Store binding). Invitations are bound to the invited phone; the link is delivered to the invited email as a delivery channel only; acceptance requires OTP to the bound phone. **No email-first identity and no email OTP sign-in.** Copy-link fallback if email send fails. The draft email-keyed migration is superseded.
6. **Admin authority.** ✅ Recommend admins may invite/remove **customers** and view the roster; only the owner may invite/remove admins or transfer/delete. An admin role does **not** confer re-share authority over another owner's resource. Alternatives: owner-only membership management; admins may share agency-owned resources (needs a separate ownership rule).
7. **Agent authority.** ✅ Recommend: reads/lists/previews from the user's request; **explicit human confirmation** for create Agency, invite/resend/revoke, role change, remove member, grant/revoke share; restricted/high-impact via T-787 owner approval; no Auto mode in v1. Alternative: allow the agent to send a prepared invite without a second confirmation once the user's message named person+group+role.
8. **IdP-synced groups (Google/Microsoft).** ✅ Recommend **defer**. If later: direct members only, stable provider IDs, member's own credential, fail closed; never mailbox-derived; role defaults to customer. Alternative: include now (adds provider config and identity work).
9. **Visibility extras.** ✅ Recommend **none in v1**: no view-only/snapshot shares, no public or agency-wide links, no platform-admin console. If added later: explicit disclosure decisions, reason + time-boxed + audited admin views.
10. **Derived credentials & pending asks.** ✅ Recommend revoking agency-derived API keys/tokens when authority is lost (record issuer now, applies when T-790 keys exist); customers see their own pending requests and who can decide, never the roster.
11. **Plan/billing.** ✅ Recommend invited customers start **Free** (50-free model, not yet metered); agency-paid/billing later; no billing in this plan.
12. **Instruction conversion and plan review.** ✅ **Approved:** Phase 0 writes `docs/AGENCY_INSTRUCTIONS.md` from this plan using the template, plus the detailed slice plan with its manifest. No product code resumes until the detailed plan passes the plan review and the instruction is approved.

---

## 10. Plan review and validation

- **Plan review (this options plan):** owner review and approval are recorded in the header and §9 on 2026-12-28 — Option B, decisions 9.1–9.4, 9.5B, 9.6–9.12. This is an options/decision record, not an implementation plan: **no independent `plan-review` gate result is claimed for this record** (manifest `planReview.gate: "owner-approval"`). Under the approved plan-standard redefinition (P-27 / G-182 / T-803) the options record follows the reduced profile and the recorded owner approval remains its approval. The first implementation slice has its own detailed plan, [`plans/agency-foundation-phase1.plan.md`](agency-foundation-phase1.plan.md), and an independent plan review; the amended Phase 1 plan is `in_review`, awaiting a fresh independent review under the amended checklist (55 items) — the previously recorded `.review/` results are historical only and are not hand-edited.
- **Validation method (this plan):** `npm run plan:check` (manifest gate against `spec/plan-manifest.schema.json`, `schemaVersion` 2.0) and `npm run check`; every relative link in this plan and in the research index resolves (verified 2026-12-29 UTC — see the citation appendix); research claims are traceable to the three research notes, whose external citations are recorded at commit `f348329877d85e98087aa80f5ff984f1d20b2b67` and were **not** re-verified against upstream in this session. No runtime validation is claimed for a docs-only plan.
- **Completion validation (each build slice):** run the slice's completion-validation commands and checks (tests including negative cases, live checks, evidence) and record them before a human accepts the task. The detailed plan carries those checks; this options plan alone does not authorize code. For the Phase 1 slice, the recorded completion validation and completed-work review are history of the delivered revision; they do not lift the T-800 security hold or accept T-792.
- **Skills and role identities (reduced profile, U-06):** Process skills used for this decision record: **none of the workspace `.dsh/skills`** (`cloudflare-deploy-access`, `critical-security-audit`) were applied to the options analysis, and the canonical Loop 1 planning runbook and `schema-first` skill were not available in this profile at decision time (2026-12-28). The record therefore rests on the three research notes, the owner's decisions and the repo plan standard (`plans/README.md`, now restated in `docs/PLAN_STANDARD.md`). The approved plan-standard implementation (2026-12-29 UTC) has since adopted pinned adapted copies at `.dsh/skills/planning-runbook/SKILL.md` and `.dsh/skills/schema-first/SKILL.md`; this record does not claim they were applied to the 2026-12-28 decision. Role identity for the decision is the decision owner recorded in the header (Jason). No independent reviewer identity is claimed for this options record beyond the owner approval; the reduced-profile amendments were applied by `options-plan-agent` under task T-803.

### Citation verification appendix

Commands executed 2026-12-29 UTC from the repository root (Node v24.6.0, PowerShell). Every row records what was actually run and what came back; items that could not be checked in this session are marked **UNVERIFIED** and are not stated as fact in the body.

| Id | Claim | Command run | Real output or exit code | Status |
|---|---|---|---|---|
| C-01 | The plan manifest gate passes for both plans under `schemaVersion` 2.0 | `npm run plan:check` | PASS: plan manifest gate — 2 plans validated; exit 0 | VERIFIED |
| C-02 | Every relative Markdown link in this plan resolves | Node relative-link check over `plans/users-groups-agency-plan.md` (skips http(s) and `#`, tests fs.existsSync relative to the file) | relative links total=31 broken=0; exit 0 | VERIFIED |
| C-03 | The three shared notes and the direction/onboarding docs exist with the digests recorded in `research/users-groups-agency-plan/research.md` §6 | `Get-FileHash -Algorithm SHA256` over the three `research/cloudflare-os-*.md` notes, `docs/USERS_AND_GROUPS.md` and `docs/ONBOARDING.md` | workshops=d1ac86b1b8859c09b84a377d25a45954c54821f6867aeb3739e4a51a2a60482b; people-sharing=a50c79f9a6f199631e33530e069a49e914336045d1b7398f6772883bd44a7c0d; plans=cf9481ca21bab02eef47e036f0f157aeaf9de19378de105651092807e5a68431; docs/USERS_AND_GROUPS.md=c0229e251a498b892de9753cd46112a5da3ec2e830ab2acf19bd479f5726b910; docs/ONBOARDING.md=81ee4e50ba57fd5a39b4b36e449525abd5e56f3d958ef68d662b6c817c50521a | VERIFIED |
| C-04 | The workspace has no local git commits to pin, so provenance is by URL/commit and sha256 | `git rev-parse HEAD` | exit 128: fatal: ambiguous argument 'HEAD': unknown revision or path not in the working tree. | VERIFIED |
| C-05 | The account-service test suite passes 12/12 | `npm run account:test` | tests 12, pass 12, fail 0; exit 0 | VERIFIED |
| C-06 | The security structure gate reports no workspace-blocking findings | `npm run security:gate` | RESULT: PASS - no workspace-blocking critical/high findings; workspace-blocking: 0; owner/host-blocked: 15; exit 0 | VERIFIED |
| C-07 | Recorded Phase 1 delivery state: deployed 2026-12-29T01:40:18Z, 16 migration statements, active T-800 security hold, not accepted | Node read of `services/account-service/release-record.json` revision and securityHold fields | deployedAt=2026-12-29T01:40:18Z migrationStatements=16 hold.status=active hold.task=T-800 hold.recordedAt=2026-12-29T02:28:11Z | VERIFIED |
| C-08 | Downstream contract and migration counts: 16 paths / 19 operations / 32 component schemas; 8 tables / 8 indexes / 16 statements | Node count over `spec/account-service-api.json` and `services/account-service/migrations/0001_init.sql` | API openapi=3.1.0 version=0.1.0 paths=16 operations=19 componentSchemas=32 errorResponses=13; MIGRATION tables=8 indexes=8 statements=16 | VERIFIED |
| C-09 | Owner approval is recorded as the options record's review gate (`owner-approval`) | Node read of `plans/users-groups-agency-plan.manifest.json` | planType=options status=approved schemaVersion=2.0 gate=owner-approval citation={"heading":"Citation verification appendix","total":14,"verified":11,"unverified":3,"planned":0} | VERIFIED |
| C-10 | Upstream `cloudflare/cloudflare-os` commit f348329877d85e98087aa80f5ff984f1d20b2b67 is the exact revision the notes describe | Not run — upstream not fetched and no approved-root checkout read | not fetched; commit recorded from research-note headers only (U-01) | UNVERIFIED |
| C-11 | The "36 plans" count reported by the research notes | Not run — no upstream plans listing in this session | not re-counted; recorded as reported by the research notes (U-02) | UNVERIFIED |
| C-12 | Provider docs are pinned for this decision record | Not run — no vendor doc fetch in this session | no vendor doc fetched, versioned or pinned; named URLs only (U-03) | UNVERIFIED |
| C-13 | The 2026-12-28 decision did not apply workspace plan-standard skills; the adopted pinned copies now exist on disk | Node fs.existsSync over `.dsh/skills/planning-runbook/SKILL.md` and `.dsh/skills/schema-first/SKILL.md` | planning-runbook exists=true; schema-first exists=true; not applied to the 2026-12-28 decision | VERIFIED |
| C-14 | The reduced research index exists and its relative links resolve | Node relative-link check over `research/users-groups-agency-plan/research.md` | relative links total=16 broken=0; exit 0 | VERIFIED |

## 11. Plan manifest

[`plans/users-groups-agency-plan.manifest.json`](users-groups-agency-plan.manifest.json) follows `spec/plan-manifest.schema.json` (`schemaVersion` 2.0) and must pass `npm run plan:check`. It is the **reduced options profile**: `planType: "options"`, `status: "approved"` (the recorded owner approval of 2026-12-28 — no delivery status is recorded here; the delivery state lives in the header delivery note and `services/account-service/release-record.json`), the open-source repository location (Cloudflare OS, full commit `f348329877d85e98087aa80f5ff984f1d20b2b67`, URL and commit only, no local path, Apache-2.0, reference-only usage), pinned API docs/references, the research index pointer (`research/users-groups-agency-plan/research.md`), the decision-logic diagram (`design`, D-1), validation method, completion validation, the `owner-approval` plan-review gate and the related board. `securityHold` is not applicable to this options record — the hold is a Phase 1 delivery/board fact recorded in the Phase 1 manifest and `services/account-service/release-record.json`. The manifest gate is part of `npm run check`.

## 12. Evidence map

| Question | Where the evidence is |
|---|---|
| Research index and provenance for this options record | [`research/users-groups-agency-plan/research.md`](../research/users-groups-agency-plan/research.md) — reduced bundle/index; sources, decision→source→downstream map, open questions |
| What "workshop" means; workspace/gadget/blueprint model; lifecycle; sharing; admin; reuse verdict | [`research/cloudflare-os-workshops.md`](../research/cloudflare-os-workshops.md) |
| Users/auth; groups (nameGroups is display; no stored groups); sharing roles/permission graph; share links vs invites; UI components and copy; mapping to our design; license | [`research/cloudflare-os-people-sharing.md`](../research/cloudflare-os-people-sharing.md) |
| Plans: context-collection-sharing, gmail-group-sharing, restricted-data-sharing, workshop-app-port, gadget-approvals, agents, skill-collections, decision-models; instruction template and worked examples; 15 owner options; A/B/C recommendation | [`research/cloudflare-os-plans.md`](../research/cloudflare-os-plans.md) |
| Our current product direction (roles, lifecycle, API sketch, delivery stages, open decisions) | [`docs/USERS_AND_GROUPS.md`](../docs/USERS_AND_GROUPS.md) |
| Existing phone-OTP boundary relied on by 9.5B (signup Worker routes + Twilio Verify via Identity MCP) | [`docs/ONBOARDING.md`](../docs/ONBOARDING.md) |
| Source of truth for the Cloudflare OS reading | `cloudflare/cloudflare-os` at commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24; URL and commit only, no local host path recorded; the earlier reading `23385a19a025e05826f20e38e958a1ccd71633bb` is superseded and not relied on). Not re-verified against upstream in this session — UNVERIFIED (U-01) |
| Downstream delivery of the decisions | [`plans/agency-foundation-phase1.plan.md`](agency-foundation-phase1.plan.md) + its manifest; `spec/account-service-api.json`; `services/account-service/migrations/0001_init.sql`; recorded delivery state in `services/account-service/release-record.json` (deployed; active security hold; not accepted) |
| Board | G-179 (this goal), T-793 (discovery + plan), T-792 (account-service build — built/deployed, under security hold, awaiting owner acceptance), T-791 (design, review); plan-standard amendment context G-182 / T-803 |

*License note: Cloudflare OS is Apache-2.0; no Cloudflare OS code was copied into this repo. Patterns and ideas only. If code is ever reused, include the license, attribution and change markers.*

---

## 13. Research index and provenance

This is the **reduced options profile**: the record carries a research index with verified pointers (A1 MUST), pinned references for what the decision relies on (A5), and a citation appendix for its repository claims (A11); it does **not** author implementation artefacts — **no schema is defined or changed by this decision record; no interface is fixed; no runtime validation is claimed.** Entity schemas, the OpenAPI contract, the SQL migration/rollback and acceptance tests belong to the Phase 1 slice and its bundle (`spec/schemas/agency-foundation-phase1/`, `spec/account-service-api.json`, `services/account-service/migrations/`, [`plans/agency-foundation-phase1.plan.md`](agency-foundation-phase1.plan.md)).

**Research index:** `research/users-groups-agency-plan/research.md` — reduced bundle/index ([`research/users-groups-agency-plan/research.md`](../research/users-groups-agency-plan/research.md)). It indexes the shared research notes **in place** (R1–R3) and points at the companion Phase 1 bundle `research/agency-foundation-phase1/research.md` for the implementation slice's provenance/open-questions/pinned docs (authored by the Phase 1 amendment; present on disk and checked 2026-12-29 UTC — research index §7, U-06).
**Provenance register:** `research/users-groups-agency-plan/provenance.json` ([`research/users-groups-agency-plan/provenance.json`](../research/users-groups-agency-plan/provenance.json)) — reduced machine-readable register: sources, `DEC-`/`CON-`/`CAP-`/`REJ-` entries with status, locator, evidence ref and downstream pointers. **Open questions:** `research/users-groups-agency-plan/open-questions.json` ([`research/users-groups-agency-plan/open-questions.json`](../research/users-groups-agency-plan/open-questions.json)) — the `U-01`…`U-06` gaps with probes. The manifest `research` block points at these three files; the manifest `design` block records diagram D-1 (anchor `1.1 Decision logic`).

### 13.1 Pinned references and provenance pointer table

| # | Source | What it establishes | Pin | Status |
|---|---|---|---|---|
| R1 | [`research/cloudflare-os-workshops.md`](../research/cloudflare-os-workshops.md) | "Workshop" is the application name; real model Workspace → Gadget → Blueprint; single-user ownership; no transfer RPC | GitHub URL + commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24); sha256 `d1ac86b1…60482b` | VERIFIED (file); upstream commit UNVERIFIED |
| R2 | [`research/cloudflare-os-people-sharing.md`](../research/cloudflare-os-people-sharing.md) | Users are server-side; no stored named groups; roles `build`/`use`; share links ≠ invitations; no invitation flow; adopt/adapt/reject mapping; Apache-2.0 licence | same commit; sha256 `a50c79f9…44a7c0d` | VERIFIED (file); upstream commit UNVERIFIED |
| R3 | [`research/cloudflare-os-plans.md`](../research/cloudflare-os-plans.md) | 36 Cloudflare OS `plans/*.md` at mixed maturity; ownership invariants; instruction template §5; worked examples §5.4; evidence index §8 | same commit; sha256 `cf9481ca…a68431` | VERIFIED (file); upstream commit UNVERIFIED; the "36 plans" count is UNVERIFIED (not re-counted) |
| R4 | [`docs/USERS_AND_GROUPS.md`](../docs/USERS_AND_GROUPS.md) | Approved product direction: roles, invitation lifecycle, invariants, indicative model/API | sha256 `c0229e25…26b910` | VERIFIED (file) |
| R5 | [`docs/ONBOARDING.md`](../docs/ONBOARDING.md) | Existing phone-OTP boundary used by 9.5B: existing signup Worker routes (`/api/verify/start`, `/api/verify/check`) and Twilio Verify via the Identity MCP server | sha256 `81ee4e50…50521a` | VERIFIED (file) |
| R6 | [`plans/agency-foundation-phase1.plan.md`](agency-foundation-phase1.plan.md), `spec/account-service-api.json`, `services/account-service/migrations/0001_init.sql`, `services/account-service/release-record.json` | Downstream delivery of the decisions (slice plan, contract, migration, recorded delivery state) | verified counts/state in the citation appendix C-07, C-08, C-09; the Phase 1 files are amended concurrently — re-measure before relying on a digest | VERIFIED (files exist); live state not re-verified live |
| E1 | `https://github.com/cloudflare/cloudflare-os` | Upstream reference (Apache-2.0) | commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24) as recorded in the notes; earlier reading `23385a19a025e05826f20e38e958a1ccd71633bb` superseded | UNVERIFIED in this session (not fetched; no approved-root checkout) |
| E2 | `https://github.com/cloudflare/cloudflare-os/tree/f348329877d85e98087aa80f5ff984f1d20b2b67/plans` | Plans directory read (commit-pinned tree URL replaces the old branch URL) | same commit | UNVERIFIED in this session |
| E3 | Provider docs named by the direction/Phase 1 plan (Twilio Verify, SendGrid v3 Mail Send, Cloudflare Workers/D1/API) | Named provider endpoints; not relied on as pinned capability claims by this decision record | no version/commit/read date pinned here | UNVERIFIED for this record (not fetched/read); see the Phase 1 bundle for implementation pins |

### 13.2 Decision → source → downstream artefact map

| Decision (2026-12-28) | Source evidence | Where it landed |
|---|---|---|
| 9.1 Option B staged (Milestone 1 = Agency + invitations; Milestone 2 = share-to-group) | R2 §2/§4 (no groups, no invitation flow), R3 §2.2/§5.4, R1 | [`plans/agency-foundation-phase1.plan.md`](agency-foundation-phase1.plan.md) scope; roadmap §5 |
| 9.2 first shareable resource = DSH Workspace | R1 (workspace as owned container), R2 | Phase 3 (not built; no grant schema exists) |
| 9.3 W1 vocabulary — no "Workshop" entity | R1 §"What a workshop is" | Phase 1 plan §2/§3; `groups.type CHECK ('agency')` in migration; no `workshops` table |
| 9.4 co-owners allowed; at least one owner; last owner transfers first | R3 §5.4 (context-collection-sharing ownership invariants) | Phase 1 plan REQ-011/012/013; `group_members.role`; owner-invariants test |
| 9.5B phone-only identity; email delivery only; bound-phone OTP | R5 (existing verify route), R2 §4.2 | Phase 1 plan REQ-001–007, REQ-016–025; `users.phone_e164 UNIQUE`; `group_invitations.target_phone_e164`; spec auth/invite routes |
| 9.6 admin authority (customers only; no re-share) | R2 §3.2/§3.8 role semantics | Phase 1 plan REQ-010/011; `requireGroupAccess` allowed roles; roster-privacy test |
| 9.7 agent confirmation before mutations | R3 §5.5 (approvals belong to the user) | Not implemented in Phase 1 (no agent tools; Phase 1 plan §1/§3) — future slice |
| 9.8 IdP-synced groups deferred | R3 §5.3 (gmail-group-sharing invariants) | Not in scope (plan §3, §10); Phase 1 plan non-goals |
| 9.9 no public/view-only/admin console in v1 | R2 (share-link risk), R3 (restricted-data-sharing rejection) | Phase 1 plan §3 non-goals; no links/grants table; contract has no such route |
| 9.10 derived credentials/pending asks | R3 (skill-collections/membership-keyed grants) | Not in Phase 1 (T-790 separate) |
| 9.11 invited customers start Free | owner decision + existing 50-free model (R5: local plan/limits) | `users.plan DEFAULT 'free'` in migration; policy settings |
| 9.12 instruction conversion + plan review | R3 §5.2 template | [`docs/AGENCY_INSTRUCTIONS.md`](../docs/AGENCY_INSTRUCTIONS.md); Phase 1 plan; recorded `.review/` results are historical only under the amended standard |

### 13.3 Declared gaps, not-applicable artefacts and open questions

- **Not applicable (reduced options profile):** entity JSON Schemas, migration/rollback, module map, behaviour specs/acceptance-test matrix, API/Arazzo workflow contracts, capability table and completion gates are **not authored here** — no schema/interface/runtime behaviour is defined or changed by this record; the Phase 1 slice owns them (see the Phase 1 plan and bundle). The research index §5 records this artefact-by-artefact.
- **Shared bundle:** `research/agency-foundation-phase1/` (research index `research/agency-foundation-phase1/research.md`, provenance/open-questions registers, 01–05 artefacts, 03-specs, pinned stubs, sources register) is authored by the Phase 1 amendment, not duplicated here. **Present on disk (checked 2026-12-29 UTC; U-06 resolved for presence)** — it records its own MISSING/UNVERIFIED items honestly (e.g. external docs not fetched, landscape not researched, Arazzo not authored); this options record does not claim them verified.
- **Open questions / UNVERIFIED:** U-01 upstream commit `f348329877d85e98087aa80f5ff984f1d20b2b67` not re-verified against upstream; U-02 "36 plans" count not re-counted; U-03 provider docs not pinned/read for this record; U-04 per-file read dates/versions beyond the notes' 2026-12-28 document date; U-05 live deployment state read from recorded release records, not re-verified live; U-06 companion bundle presence resolved (its own unknowns remain in that bundle). Full register with probes: `research/users-groups-agency-plan/open-questions.json` and research index §7.
- **Safe to plan / still unknown:** safe to plan the product model, options, invariants and approved decisions 9.1–9.12 from R1–R5 and the owner decision; explicitly still unknown are the upstream commit's live state and line-level accuracy, the plans count, provider capability pins, and live delivery state. Nothing here claims Milestones 2+ are built, that Phase 1 is accepted, or that the T-800/T-792 security hold is lifted.

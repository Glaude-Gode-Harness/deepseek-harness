# 02 — Open-source prior art (RS-2)

**Candidate inspected:** `cloudflare/cloudflare-os` (Apache-2.0) — prior-art patterns only; **no code copied**.

- **Source:** https://github.com/cloudflare/cloudflare-os
- **Inspected commit (as recorded by the research notes):** `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24). An older revision `23385a19a025e05826f20e38e958a1ccd71633bb` (2026-12-15) was declared superseded and was not relied on.
- **How it was read:** read-only source investigation recorded in three notes (2026-12-28), folded in by reference and sanitized in place on 2026-12-29 (host-path mentions replaced by repository URL + commit; content otherwise unchanged):
  - `research/cloudflare-os-people-sharing.md` — users, groups, sharing, invitations;
  - `research/cloudflare-os-plans.md` — `plans/` discovery (36 markdown files reported at the pinned commit);
  - `research/cloudflare-os-workshops.md` — what "workshop" means (app name; real model User → Workspace → Gadget).
- **Re-verification status:** the upstream checkout is **not** present under an approved root in this session, so the commit pin and `file:line` citations are recorded from the notes and marked **UNVERIFIED for re-check** (`OQ-agency-foundation-phase1-01`). Entries derived from the notes are `INFERRED` (design implications, not provider guarantees).
- **Licence:** Apache-2.0; patterns and invariants only; no code copied, so no attribution is triggered now; attribution is required if code is later copied (see `05-qualification.md`).

## Entity model (what the notes record)

| Aspect | What Cloudflare OS actually has | Relevance to Agency Foundation Phase 1 |
|---|---|---|
| Users | Server-side accounts keyed by verified email (Access/OAuth) or lowercased username; password/allowlisted OAuth/Cloudflare Access sign-in | Different identity model; our owner decision 9.5B makes **verified phone** the only identity factor — not copied |
| Groups | **No stored named groups, memberships or group admin**; `nameGroups.ts` is A–Z display grouping; the "Everyone in {workspace}" row is a read-only aggregate; gatekeeper `group` kinds are provider audiences | Confirms our Agency membership model must be built new; no Cloudflare OS schema to copy |
| Roles | Sharing roles `build` (full workspace access) and `use` (render/interact/export, optionally snapshot view-only); owner is implicit root | We adopt the *idea* of one authoritative server-side ACL and explicit role checks; roles become owner/admin/customer (decision 9.4/9.6) |
| Sharing | Workspace + gadget grants between an owner and individual collaborators; share links (capability URLs) | Rejected as the invitation mechanism: links are not invitations and must not grant before phone OTP (`REJ-001`) |
| Invitations | **No invitation flow**; no email invite, pending state, token rotation or accept step | Confirms the invitation lifecycle is new work, designed in this slice |
| Revocation | Lazy in the permission graph, active on live sessions (revoke checked at next check) | Invariant adopted: every protected request re-checks session and role (`INV-05`, `INV-09`, `INV-12`) |
| Ownership invariants | From `plans/context-collection-sharing.md`: one authoritative ACL, role-scoped visibility, at least one owner, discovery separate from authorization, honest states | Reusable design invariants for Agency ownership and roster privacy (`CON-002`) |
| "Workshop" | The name of the Cloudflare OS application, not an entity; real model is User → Workspace → Gadget, with Blueprint templates; single-user ownership; no transfer RPC | Decision 9.3 (W1): no "Workshop" entity in our model; Agency is our group entity (`CON-003`, `REJ-004`) |

## What this prior art does not cover

- No phone-bound invitation, no OTP-gated acceptance, no pending/expired/revoked state machine, no token-hash storage.
- No multi-tenant agency/group schema with owner/admin/customer roles.
- No vendor API pins: Twilio Verify and SendGrid are **not** assessed here (see `04-capabilities.md` — UNVERIFIED).

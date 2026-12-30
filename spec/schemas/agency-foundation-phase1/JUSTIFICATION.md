# Justification and storage↔API crosswalk — agency-foundation-phase1

Every table, column, key, index and constraint of `services/account-service/migrations/0001_init.sql` maps to provenance ids in `research/agency-foundation-phase1/provenance.json` (human entry point: `research/agency-foundation-phase1/research.md`) and to the requirement/decision that justifies it. The delivered forward migration is **unchanged** in this amendment (its content hash is pinned by the delivery records), so the citations live here and in the JSON Schema `$comment`s — no `@prov` comments were added to `0001_init.sql`. `consistency-check.mjs` verifies every provenance id cited in this pack resolves.

Legend: `REQ-nnn` = requirement in `plans/agency-foundation-phase1.plan.md` §4; decisions = `plans/users-groups-agency-plan.md` §9; `INV-nn`/`FM-nn` = plan §21; `[PROV: …]` ids resolve in `provenance.json`.

## Storage ↔ API field derivation

| Table.column (snake_case storage) | API field (camelCase, contract) | Type / constraint | Justified by | Requirements |
|---|---|---|---|---|
| `users.id` | `User.id` | TEXT PRIMARY KEY | `FLD-USER-ID` `[PROV: FLD-USER-ID]` | REQ-001, REQ-004 |
| `users.phone_e164` | `User.phone` (E.164) | TEXT NOT NULL UNIQUE | `FLD-USER-PHONE`, `DEC-001` (decision 9.5B) | REQ-001, REQ-002, REQ-007 |
| `users.email` | `User.email` (nullable) | TEXT | `FLD-USER-EMAIL`, `DEC-001` (delivery/contact only) | REQ-001, REQ-029 |
| `users.display_name` | `User.displayName` | TEXT NOT NULL DEFAULT '' | `FLD-USER-DISPLAY-NAME` | REQ-004, REQ-023 |
| `users.plan` | `User.plan` | TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','paid')) | `FLD-USER-PLAN`, `DEC-005` (decision 9.11) | REQ-004 |
| `users.created_at` | `User.createdAt` | TEXT NOT NULL (ISO-8601 UTC) | `FLD-USER-CREATED-AT` | REQ-001, REQ-004 |
| `users.updated_at` | not exposed | TEXT NOT NULL | `FLD-USER-UPDATED-AT` | REQ-004, REQ-023 |
| `otp_starts.id` | not exposed | TEXT PRIMARY KEY | `FLD-OTP-START-ID` | REQ-005 |
| `otp_starts.phone_e164` | not exposed | TEXT NOT NULL | `FLD-OTP-START-PHONE`, `CON-005` | REQ-005 |
| `otp_starts.purpose` | not exposed | TEXT NOT NULL CHECK (purpose IN ('signin','invite')) | `FLD-OTP-START-PURPOSE` | REQ-005, REQ-022 |
| `otp_starts.created_at` | not exposed | TEXT NOT NULL | `FLD-OTP-START-CREATED-AT` | REQ-005 |
| `idx_otp_starts_phone` (phone_e164, created_at) | — | INDEX | `CON-OTP-STARTS-PHONE-INDEX` | REQ-005 |
| `sessions.token_hash` | not exposed (Bearer/cookie token only) | TEXT PRIMARY KEY (SHA-256 hex) | `FLD-SESSION-TOKEN-HASH` | REQ-006, REQ-025 |
| `sessions.user_id` | session → user | TEXT NOT NULL | `FLD-SESSION-USER-ID` | REQ-006, REQ-007 |
| `sessions.created_at` | not exposed | TEXT NOT NULL | `FLD-SESSION-CREATED-AT` | REQ-006 |
| `sessions.expires_at` | `AuthVerifyResponse.expiresAt` / `InviteAcceptResponse.expiresAt` | TEXT NOT NULL (30 days; cookie Max-Age 2592000) | `FLD-SESSION-EXPIRES-AT` | REQ-006 |
| `sessions.revoked_at` | not exposed | TEXT (nullable) | `FLD-SESSION-REVOKED-AT` | REQ-006 |
| `idx_sessions_user` (user_id) | — | INDEX | `CON-SESSIONS-USER-INDEX` | REQ-006 |
| `groups.id` | `GroupSummary.id` | TEXT PRIMARY KEY | `FLD-GROUP-ID` | REQ-008, REQ-009 |
| `groups.type` | `GroupSummary.type` | TEXT NOT NULL DEFAULT 'agency' CHECK (type IN ('agency')) | `FLD-GROUP-TYPE`, `DEC-004` (decision 9.3 W1) | REQ-008 |
| `groups.name` | `GroupSummary.name` | TEXT NOT NULL (validated 1–80, no control characters) | `FLD-GROUP-NAME` | REQ-008 |
| `groups.created_by` | not exposed (provenance only) | TEXT NOT NULL | `FLD-GROUP-CREATED-BY` (INV-04) | REQ-008 |
| `groups.created_at` | `GroupSummary.createdAt` | TEXT NOT NULL | `FLD-GROUP-CREATED-AT` | REQ-008 |
| `groups.updated_at` | not exposed | TEXT NOT NULL | `FLD-GROUP-UPDATED-AT` | REQ-008 |
| `group_members.group_id` + `.user_id` | `Membership.groupId`, `Member.userId` | PRIMARY KEY (group_id, user_id) | `FLD-MEMBER-GROUP-ID`, `FLD-MEMBER-USER-ID`, `CON-GROUP-MEMBERS-PK` | REQ-009, REQ-013 |
| `group_members.role` | `Membership.role`, `Member.role`, `GroupSummary.role` | TEXT NOT NULL CHECK (role IN ('owner','admin','customer')) | `FLD-MEMBER-ROLE`, `DEC-003` (decisions 9.4, 9.6) | REQ-010, REQ-011, REQ-012, REQ-013 |
| `group_members.status` | `Membership.status`, `Member.status`, `GroupSummary.status` | TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')) | `FLD-MEMBER-STATUS` (no writer route for suspended in this slice) | REQ-009, REQ-010, REQ-012 |
| `group_members.invited_by` | not exposed | TEXT (nullable) | `FLD-MEMBER-INVITED-BY` | REQ-015, REQ-023 |
| `group_members.joined_at` | `Membership.joinedAt`, `Member.joinedAt`, `GroupSummary.joinedAt` | TEXT NOT NULL | `FLD-MEMBER-JOINED-AT` | REQ-009, REQ-013, REQ-023 |
| `group_members.updated_at` | not exposed | TEXT NOT NULL | `FLD-MEMBER-UPDATED-AT` | REQ-013 |
| `idx_group_members_user` (user_id) | — | INDEX | `CON-GROUP-MEMBERS-USER-INDEX` | REQ-009 |
| `group_invitations.id` | `Invitation.id` | TEXT PRIMARY KEY | `FLD-INVITATION-ID` | REQ-016, REQ-018 |
| `group_invitations.group_id` | `InvitationPreview.group` (name only) | TEXT NOT NULL | `FLD-INVITATION-GROUP-ID` | REQ-016, REQ-021 |
| `group_invitations.inviter_user_id` | `InvitationPreview.inviter.displayName` | TEXT NOT NULL | `FLD-INVITATION-INVITER-ID` | REQ-016, REQ-021 |
| `group_invitations.channel` | not exposed | TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email')) | `FLD-INVITATION-CHANNEL`, `DEC-002` | REQ-016, REQ-017 |
| `group_invitations.target_phone_e164` | `Invitation.maskedPhone`, `InvitationPreview.maskedPhone` | TEXT NOT NULL (bound phone; OTP only to this phone) | `FLD-INVITATION-TARGET-PHONE`, `DEC-002`, `FLD-PREVIEW-MASKED-PHONE` | REQ-016, REQ-021, REQ-022, REQ-023 |
| `group_invitations.target_email` | `Invitation.maskedEmail`, `InvitationPreview.maskedEmail` | TEXT NOT NULL (delivery email only) | `FLD-INVITATION-TARGET-EMAIL`, `DEC-001`, `FLD-PREVIEW-MASKED-EMAIL` | REQ-016, REQ-017, REQ-021 |
| `group_invitations.role` | `Invitation.role`, `InvitationPreview.role` | TEXT NOT NULL CHECK (role IN ('admin','customer')) | `FLD-INVITATION-ROLE`, `DEC-003` | REQ-016, REQ-023 |
| `group_invitations.token_hash` | not exposed (one-time invite URL only) | TEXT NOT NULL UNIQUE (SHA-256 hex; no plaintext column) | `FLD-INVITATION-TOKEN-HASH`, `REJ-006` | REQ-016, REQ-025 |
| `group_invitations.expires_at` | `Invitation.expiresAt`, `InvitationPreview.expiresAt` | TEXT NOT NULL (now + 7 days; lazy expiry) | `FLD-INVITATION-EXPIRES-AT`, `DEC-002` | REQ-016, REQ-018, REQ-021, REQ-023 |
| `group_invitations.status` | `Invitation.status`, `InvitationPreview.status` | TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','revoked','expired')) | `FLD-INVITATION-STATUS`, `DEC-002` | REQ-016, REQ-018–REQ-024 |
| `group_invitations.accepted_by` | `Invitation.acceptedBy` | TEXT (nullable) | `FLD-INVITATION-ACCEPTED-BY` | REQ-023 |
| `group_invitations.accepted_at` | `Invitation.acceptedAt` | TEXT (nullable) | `FLD-INVITATION-ACCEPTED-AT` | REQ-023 |
| `group_invitations.created_at` | `Invitation.createdAt` | TEXT NOT NULL | `FLD-INVITATION-CREATED-AT` | REQ-016, REQ-018 |
| `group_invitations.last_sent_at` | `Invitation.lastSentAt` | TEXT (nullable) | `FLD-INVITATION-LAST-SENT-AT` | REQ-017, REQ-019 |
| `group_invitations.send_count` | `Invitation.sendCount` | INTEGER NOT NULL DEFAULT 0 | `FLD-INVITATION-SEND-COUNT` | REQ-017, REQ-019 |
| `idx_group_invitations_pending` (group_id, target_phone_e164) WHERE status='pending' | — | UNIQUE partial index (one pending per group+phone) | `CON-INVITATIONS-PENDING-PARTIAL-UNIQUE` | REQ-014 |
| `idx_group_invitations_group` (group_id, created_at) | — | INDEX | `CON-INVITATIONS-GROUP-INDEX` | REQ-018 |
| `idx_group_invitations_expires` (expires_at) | — | INDEX (lazy expiry; present in migration line 73 and plan §5 16-statement block) | `CON-INVITATIONS-EXPIRES-INDEX` | REQ-018, REQ-019 |
| `group_events.id` | not exposed | TEXT PRIMARY KEY | `FLD-GROUP-EVENT-ID` | REQ-015 |
| `group_events.group_id` / `actor_user_id` / `event` / `target_user_id` / `detail` / `at` | not exposed (internal events) | TEXT NOT NULL / nullable / NOT NULL / nullable / nullable / NOT NULL | `FLD-GROUP-EVENT-GROUP-ID`, `FLD-GROUP-EVENT-ACTOR-ID`, `FLD-GROUP-EVENT-EVENT`, `FLD-GROUP-EVENT-TARGET-USER-ID`, `FLD-GROUP-EVENT-DETAIL`, `FLD-GROUP-EVENT-AT` | REQ-015, REQ-029 |
| `idx_group_events_group` (group_id, at) | — | INDEX | `CON-GROUP-EVENTS-GROUP-INDEX` | REQ-015 |
| `invitation_events.id` / `invitation_id` / `group_id` / `actor_user_id` / `event` / `at` | not exposed (internal events) | TEXT PRIMARY KEY / NOT NULL / NOT NULL / nullable / NOT NULL / NOT NULL | `FLD-INV-EVENT-ID`, `FLD-INV-EVENT-INVITATION-ID`, `FLD-INV-EVENT-GROUP-ID`, `FLD-INV-EVENT-ACTOR-ID`, `FLD-INV-EVENT-EVENT`, `FLD-INV-EVENT-AT` | REQ-015, REQ-029 |
| `idx_invitation_events_invitation` (invitation_id, at) | — | INDEX | `CON-INVITATION-EVENTS-INVITATION-INDEX` | REQ-015 |

## No foreign keys

No FOREIGN KEY constraint is declared: D1/SQLite FK enforcement is not assumed (`CON-005`/`CAP-005`: D1 docs not pinned; the repo states "no foreign keys are assumed enforced; application code checks references"). Referential checks are application-level: membership/roster/invitation handlers check the group exists and read memberships; invitation accept checks the group and inserts membership in the same D1 batch; known orphan risk is limited to the documented accept-drift leftover user row (`OQ-agency-foundation-phase1-16`).

## Invariants not enforced by a DB constraint

| Invariant | Where enforced | Provenance |
|---|---|---|
| At least one active owner per Agency (INV-01) | conditional `UPDATE`/`DELETE` with a last-owner count guard inside a D1 batch; zero rows changed → 409; not a DB trigger | `DEC-003`, `CON-002` |
| Single-use / concurrency-safe accept (INV-09, INV-10) | conditional `UPDATE group_invitations ... WHERE status='pending' AND expires_at > ?` inside the acceptance batch; dependent inserts guarded by the accepted stamp | `DEC-002`, `DEC-009`, `CON-014` |
| Token/session secrecy (INV-08, INV-13) | hash-only storage; `invitationView` omits token/hash; events carry no token/code/hash | `FLD-INVITATION-TOKEN-HASH`, `FLD-SESSION-TOKEN-HASH` |
| No account-existence oracle (INV-15) | same create response for known/unknown phone; preview returns masked contacts only | `DEC-001`, `DEC-002` |
| Lazy expiry | `expireInvitations` moves pending rows with `expires_at <= now` to `expired` + event, called from token lookup and list/create/resend/revoke handlers (no scheduler) | `FLD-INVITATION-EXPIRES-AT`, `DEC-010` |

## Requirement trace

REQ-001–REQ-007 → `users`, `otp_starts`, `sessions`; REQ-008–REQ-015 → `groups`, `group_members`, `group_events`, `invitation_events`; REQ-016–REQ-025 → `group_invitations`, `invitation_events`, `users`, `group_members`, `sessions`; REQ-026–REQ-032 → no additional persistent objects (hosted page, error/request hygiene, secrets/logging, resources/bindings, tests, docs). Full mapping: plan §16 and §23.

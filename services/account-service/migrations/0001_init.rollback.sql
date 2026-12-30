-- AI OS account service - rollback for migration 0001_init (Agency Foundation Phase 1).
-- @prov ENT-USER, ENT-OTP-START, ENT-SESSION, ENT-GROUP, ENT-GROUP-MEMBER, ENT-GROUP-INVITATION, ENT-GROUP-EVENT, ENT-INVITATION-EVENT
--
-- SCOPE: applies ONLY to the new D1 database `aios-account-service`, which is created by this slice.
-- Rollback means: (1) stop routing traffic to the new Worker (no further deployment/redeploy while the
-- T-792 security hold is active), then (2) apply this file to the new D1 to drop every object the
-- forward migration created, and (3) decommission the new Worker/D1 through the owner-approved route.
-- It does NOT touch the existing `glaude-harness-signup` Worker or its D1, and it does not drop any
-- object created outside 0001_init.sql.
--
-- DATA LOSS: this rollback is destructive by design. All users, sessions, otp_starts throttle rows,
-- Agencies, memberships, invitations and audit events in the new database are dropped. There is no
-- backup/restore automation in the repository; take a D1 export first if any data must be kept.
-- The forward migration created no cross-database references, so dropping in reverse order is safe.
-- No statement in 0001_init.sql is modified by this amendment; the forward file stays intact.
--
-- Order: indexes first, then tables in reverse creation order (children before parents).

DROP INDEX IF EXISTS idx_invitation_events_invitation;
DROP INDEX IF EXISTS idx_group_events_group;
DROP INDEX IF EXISTS idx_group_invitations_expires;
DROP INDEX IF EXISTS idx_group_invitations_group;
DROP INDEX IF EXISTS idx_group_invitations_pending;
DROP INDEX IF EXISTS idx_group_members_user;
DROP INDEX IF EXISTS idx_sessions_user;
DROP INDEX IF EXISTS idx_otp_starts_phone;

DROP TABLE IF EXISTS invitation_events;
DROP TABLE IF EXISTS group_events;
DROP TABLE IF EXISTS group_invitations;
DROP TABLE IF EXISTS group_members;
DROP TABLE IF EXISTS groups;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS otp_starts;
DROP TABLE IF EXISTS users;

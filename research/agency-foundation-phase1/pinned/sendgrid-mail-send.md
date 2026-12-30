# Pinned doc stub — Twilio SendGrid v3 Mail Send

- **Status:** UNVERIFIED — the external documentation was **not fetched** in this session; this is a requirements stub, not a snapshot. No live email was sent.
- **URL:** https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send
- **Version / commit:** not recorded (`unversioned`); **retrievedAt:** not recorded.
- **Capability:** `CAP-003` (invitation email delivery: accepted-send semantics, from name/address, API key header).
- **Open question:** `OQ-agency-foundation-phase1-06`.
- **What the plan must see (to be verified):** the Mail Send request body (`personalizations`, `from {email, name}`, `content`), the `Authorization: Bearer` API-key header, and the `202 Accepted` response meaning (accepted by the provider, not a guarantee of inbox delivery).
- **What is repo-verified today:** the approved sender is `jason@glaudegode.com` with from name `Glaude Gode` (`settings/policy.json` `approvedSender`; the address is supplied by the `SENDGRID_APPROVED_SENDER` Secrets Store binding). Delivery failure leaves the invitation `pending` and returns `delivery: "failed"` plus the one-time `inviteUrl`; tests inject a fake sender (no network).
- **Probe:** fetch the Mail Send doc at a recorded version/date and quote the request/response fields; a live send requires explicit owner go-ahead and is out of scope for this session.

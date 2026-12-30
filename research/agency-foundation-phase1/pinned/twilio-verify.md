# Pinned doc stub — Twilio Verify API

- **Status:** UNVERIFIED — the external documentation was **not fetched** in this session; this is a requirements stub, not a snapshot. No live provider call was exercised.
- **URL:** https://www.twilio.com/docs/verify/api
- **Version / commit:** not recorded (`unversioned`); **retrievedAt:** not recorded.
- **Capability:** `CAP-002` (SMS OTP send/check semantics behind the existing signup Worker route).
- **Open question:** `OQ-agency-foundation-phase1-05`.
- **What the plan must see (to be verified):** the Verify service send/check payloads (channel `sms`, destination E.164, code), the verification result fields (`status`/`valid`/`verified` equivalent as exposed by the signup Worker), code expiry and attempt limits.
- **What is repo-verified today:** the service calls the **existing `glaude-harness-signup` Worker routes** `POST /api/verify/start` `{channel:'sms', destination}` and `POST /api/verify/check` `{channel:'sms', destination, code}` (boundary recorded in `docs/ONBOARDING.md` lines 109-125; adapter `createDefaultVerifier` in `services/account-service/src/index.js`). The service does not call Twilio directly and never generates, returns or stores the code. Tests inject a fake verifier; no real SMS was sent.
- **Probe:** fetch the Verify API doc at a recorded version/date and quote the request/response fields; a live send requires explicit owner go-ahead (`settings/policy.json` `jeremyInvitation.goAheadGiven` is `false`) and is out of scope for this session.

# Pinned docs index — agency-foundation-phase1

This directory holds the local pinned-doc entries that the manifest `apiDocs[]` external entries point at (`localPath` / `path`).

**Honest status:** external vendor and Cloudflare documentation was **not fetched** in this offline session. The five external stubs below therefore record **what the plan relies on and the probe** — they are **not** snapshots of the vendor pages, and their manifest entries are `UNVERIFIED`. No version, section or read date was invented. When fetched, replace the stub with a dated snapshot (or point `localPath` at the snapshot) and set `status: "VERIFIED"` + `retrievedAt`.

| Pinned file | Doc | Status | Capability | Open question |
|---|---|---|---|---|
| `pinned/cloudflare-workers.md` | Cloudflare Workers documentation — https://developers.cloudflare.com/workers/ | UNVERIFIED | `CAP-006` | `OQ-agency-foundation-phase1-02` |
| `pinned/cloudflare-d1.md` | Cloudflare D1 documentation — https://developers.cloudflare.com/d1/ | UNVERIFIED | `CAP-005` | `OQ-agency-foundation-phase1-03` |
| `pinned/cloudflare-api-d1.md` | Cloudflare API — D1 — https://developers.cloudflare.com/api/resources/d1/ | UNVERIFIED | `CAP-007` | `OQ-agency-foundation-phase1-04` |
| `pinned/twilio-verify.md` | Twilio Verify API — https://www.twilio.com/docs/verify/api | UNVERIFIED | `CAP-002` | `OQ-agency-foundation-phase1-05` |
| `pinned/sendgrid-mail-send.md` | Twilio SendGrid v3 Mail Send — https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send | UNVERIFIED | `CAP-003` | `OQ-agency-foundation-phase1-06` |

Local (repo-resident) docs are pinned directly by repo-relative path in the manifest `apiDocs[]` (`kind: "contract"` for `spec/account-service-api.json`, `spec/desktop-shell-api.json`, `spec/desktop-app-manifest.schema.json`; `kind: "external"` with a repo path for `docs/ONBOARDING.md`, `docs/DEVELOPER_API.md`, `docs/reference/ai-os-ui-shell/README.md`). See `research/agency-foundation-phase1/research.md` §Pinned API docs.

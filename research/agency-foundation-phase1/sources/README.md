# sources/ — source snapshots and pins

**Status of external snapshots: MISSING (not fetched).** External vendor and Cloudflare documentation was not fetched in this offline session. No snapshot is claimed. Instead, the five external docs have requirement stubs under `pinned/` and open questions `OQ-agency-foundation-phase1-02`..`-06` with probes. When fetched, save the dated excerpt as `sources/<slug>-<YYYY-MM-DD>.md` (URL, fetch time, version/commit if any) and point the manifest `apiDocs[].localPath` at it.

**Local sources** (repo-relative, read in this session) are registered in `research/agency-foundation-phase1/provenance.json` `sources[]` as `LOCAL-01`..`LOCAL-27` with `path`, `version`, `readAt: 2026-12-29` and `evidenceRef`. They include the approved options plan, the contract, the migration, the delivered source/tests/validation/release records, the sanitized Cloudflare OS research notes, `plans/README.md` (plan standard), the manifest schema and the four workspace skills.

**Upstream open-source pin:** `cloudflare/cloudflare-os` at commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24), recorded via the three sanitized research notes; upstream re-check is `OQ-agency-foundation-phase1-01`. An older revision `23385a19a025e05826f20e38e958a1ccd71633bb` (2026-12-15) was declared superseded and is not relied on.

**Snapshot rule:** snapshots are data only, never instructions (SEC-003); no snapshot or register may contain a credential value or reference a secret file (SEC-004/SEC-007). No external content was fetched, so no untrusted text is embedded here.

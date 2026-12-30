# Vault sweep — independent review round 1 (2026-12-29 UTC)

**Task:** P-27 / G-186 / T-824. **Reviewer:** `sweep-reviewer` (independent, read-only; did not author code).
**Scope:** `lib/vault-sweep.js`, `lib/sweep-providers.js`, `lib/vault-env.js`, `/api/watchdog-admin/sweep` wiring in `index.js`, plugin tests, `client.js` sweep panel, `docs/WATCHDOG.md` §1.5/§3, plugin README, `secrets.sweep` manifest, contract `.review/vault-sweep-contract.md` (+ Addendum A).
**Reviewer tests:** `node --test test/vault-sweep.test.mjs test/vault-sweep-route.test.mjs` → 40/40 pass; full `npm test` → 175 tests, 173 pass, 2 fail (only the two pre-existing unrelated failures). Synthetic fixtures only; real manifest/sources untouched.

## Verdict

**No blockers.** Hard invariants hold: no secret value reaches any API response, report, ledger, run/event record, manifest, error string, log or test output; every `credentials.set`/`unset` goes through `isSweptRef`; live canonical refs only described/resolved; route owner-only, streaming, GET read-only.

## Findings (fixed before live run — see disposition)

| ID | Severity | Issue | Fix |
|---|---|---|---|
| VS-1 | high | Multi-line quoted env values only parsed on first line: Save could leave the secret body behind while reporting `held`/`referenced`; Delete left continuation lines. | Span-based env parsing (multi-line quoted values) shared by resolver + engine; Save replaces the whole span, Delete removes all lines of the key's spans; unterminated quotes skipped and untouched; tests. |
| VS-2 | medium | Save retired the source before ensuring the SWEPT copy; a vault `set` failure lost plaintext. | Capture value → ensure SWEPT copy → only then rewrite/unlink source; on failure 500 `swept_store_failed`, source unchanged. |
| VS-3 | medium | Save on a pending env item whose file/key was already missing wrote a false `reference` and binding. | If source missing/key_missing: held without reference/binding (`reference:null`, `bindingsApplied:false`); if SWEPT copy also absent → 500, pending. |
| VS-4 | medium | Plaintext literal hidden behind a trailing `${VAULT:…}` duplicate was never ingested. | If final assignment is a reference but an earlier assignment for the key is a literal, ingest the last literal as candidate; Save/Delete remove the hidden plaintext. |
| VS-5 | medium | Source `project` not validated against projects list → item undecidable from UI (`invalid_project`). | Unknown explicit project falls back to root-derived/uncategorized; `decide` accepts `project === existing.project` as-is. |
| VS-6 | medium | Probe fetch followed redirects (SSRF / header forwarding risk). | `redirect: 'error'` in probe fetch; redirect/3xx → typed error → hold. |
| VS-7 | medium | Live-store basename guard case-sensitive and not stripping trailing dots/spaces (Windows FS). | Normalized basename (lowercase, strip trailing dots/spaces) across manifest validation + all retire/backup guards; case/trailing-dot variants refused. |
| VS-8 | medium | Deleting the last key unlinked a file that still had non-assignment content. | Unlink only when no non-blank non-comment line remains; otherwise keep the file with remaining text. |
| — | minor | Probe URL query stripped before probing (mis-classification risk for related/custom URLs). | Probe raw validated URL; store/report normalized URL without query/hash. |
| — | minor | UI labels a refused/skipped source as "missing" when `exists:false`. | UI: status `skipped` takes precedence over `exists:false`. |

**Minor notes accepted as-is:** Vault body still hides the Sweep panel if the credentials GET fails (same plugin route); not changed. Docs to be aligned for VS-8 wording and VS-3 behavior.

## Clean checks recorded by reviewer

- Value-free: ledger items only `masked`/`fingerprint`/`SWEPT_…`/metadata; report/headline/run/events/manifest bindings fixed strings + key names + refs; error paths typed constants; no `console.*` in plugin lib; provider details never include bodies or thrown messages.
- Ref scoping: only `setSweptRef`/`unsetSweptRef` call `credentials.set/unset`, both re-check `isSweptRef`; `computeLiveForValue` only `describe`/`resolve`; live refs never written/unset.
- Route/auth: registered in the same `ctx.inject(['connection'])` block; `requestBody:'streaming'`; body parsed once/never logged; GET read-only; malformed manifest typed; decision/idempotency/409; run lock.
- Manifest: atomic binding writes preserving fields/mode; absent manifest not created; assign re-tags held binding; reference scan semantics.
- UI: renders only server fields; request bodies correct; project options uncategorized-first; malformed-field guards; Delete confirmation present.
- Docs: no literal drive paths/secret-file names/backup names in workspace docs; API/behaviour matches implementation except VS-8 wording and minor notes.

**Disposition (verified by lead after fixes):** all eight findings and the minor items fixed by `sweep-backend` / `sweep-ui`. Plugin suite after fixes: **183 tests, 181 pass, 2 fail** — only the same two pre-existing unrelated failures; sweep files 48 tests (45 engine + 3 route) all pass. Real `secrets.sweep` manifest unchanged (sha256 `737b8b7f82eed6b9…`). Docs wording alignment + re-review + live owner run remain.

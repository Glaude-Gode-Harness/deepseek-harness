# Verification ledger — schema and rules (round-2: owner authority, staleness, I0 roles, slices)

This folder is the **separate verification ledger** for the AI OS component register. The register
(`../register.json`) never self-asserts verification: `implementation_status` and the `verification`
summary are **merged from valid records here** by `build-register.mjs`, and `verify-register.mjs`
validates every record (fields, command/exit/output, artifact/evidence paths, SHA-256 digests,
staleness binding, owner-route authority, I0 roles) itself.

**At research stage this ledger has no records and there is no `slices.json`.** `--completion` exits 1
honestly with **106 missing items**: 69 claims + 6 flows + 20 intents + 10 owner decisions + 1 plan
slices. Do not create records until the real acceptance check has been run.

## Files

| Path | What it is |
|---|---|
| `verification/README.md` | This schema. |
| `verification/artifacts/<name>` | Actual produced artifacts (test logs/reports, runtime-probe output, DOM snapshot, token-audit manifest, screenshot before/after + region diff, code-inspection output). Required for `test`, `runtime-probe`, `dom-snapshot`, `token-audit`, `screenshot-diff`, `code-inspection`. |
| `verification/AC-<claim-id>.json` | One claim verification record: `AC-SH-01.json` … `AC-WD-06.json`. |
| `verification/AC-FLOW-<nn>.json` | One flow verification record (`AC-FLOW-01.json` … `AC-FLOW-06.json`). |
| `verification/AC-INT-<nn>.json` | One intent verification record (`AC-INT-01.json` … `AC-INT-20.json`). |
| `verification/OWNER-<claim-id>.json` | Store-bound owner decision record for the 8 flagged/sign-off claims (`SH-09`, `SH-11`, `OC-02`, `OC-09`, `OC-10`, `AP-04`, `AP-15`, `WD-05`). |
| `verification/OWNER-INT-14.json` | Store-bound owner decision for the owner-signoff intent INT-14 ("Manage permissions"). |
| `verification/OWNER-FLOW-05.json` | Store-bound owner decision for the owner-gated FLOW-05 Menu rework (I0 visual sign-off; `evidence_refs` must point at the before/after/region-diff artifacts). |

File names are enforced: a verification record must be named `verification/<check_id>.json`; an owner
record must be named `verification/OWNER-<subject_id>.json`. One file per claim/flow/intent/owner
decision; duplicates and unknown JSON files at the ledger root are rejected.

## Verification record schema — `aios.verification-record/1`

```json
{
  "schema": "aios.verification-record/1",
  "kind": "claim",
  "subject_id": "SH-01",
  "check_id": "AC-SH-01",
  "method": "dom-snapshot",
  "result": "pass",
  "at": "2026-12-31T12:34:56Z",
  "executor": { "identity": "worker-name", "role": "verifier" },
  "code_revision": {
    "git_head": "0325def342d472a7a8e54fa814d48a6bd566a13d",
    "worktree_diff_sha256": "<64 lowercase hex: recomputed worktree evidence fingerprint>"
  },
  "subject_sha256": "<64 lowercase hex: SHA-256 of the canonical claim/flow/intent definition>",
  "source_sha256": {
    "client.js": "<64 lowercase hex>",
    "index.js": "<64 lowercase hex>"
  },
  "command": "node scripts/checks/ac-sh-01.mjs --case open-chat-frame",
  "exit_code": 0,
  "output": "non-empty captured output / result summary",
  "artifacts": [
    { "path": "docs/audits/aios-component-claims-2026-12-31/verification/artifacts/AC-SH-01.dom.json", "sha256": "<64 lowercase hex>" }
  ],
  "evidence_refs": [
    { "path": "docs/audits/aios-component-claims-2026-12-31/verification/artifacts/AC-SH-01.dom.json", "sha256": "<64 lowercase hex>" }
  ]
}
```

Required by the validator (structural; `build-register.mjs` and the default verifier both run it):

- `schema` = `aios.verification-record/1`; `kind` ∈ `claim` | `flow` | `intent`; `subject_id` = the
  claim/flow/intent id; `check_id` **equals** the subject's acceptance `check_id`; `method`
  **equals** the subject's acceptance `method`; `result` = `"pass"`.
- `at`: ISO-8601 UTC instant ending in `Z` (e.g. `2026-12-31T12:34:56Z`). `at:"x"` is rejected.
- `executor`: `{ identity, role }`, both non-empty strings.
- **Staleness binding (R-03)** — the verifier recomputes and reports `STALE` on any mismatch:
  - `code_revision.git_head` must equal the repository HEAD (`readGitHead(REPO)`). A fake sha such as
    `"a"×40` is rejected; so is a record made at another commit. (A 40- or 64-hex value is required.)
  - `code_revision.worktree_diff_sha256` must equal the **current recomputed worktree evidence
    fingerprint**: SHA-256 over the sorted lines `"<relative path>\t<file SHA-256>"` for the evidence
    inputs (`client.js`, `index.js`, `dsh-ui-inventory.json`, the four `data-*.mjs` authoring files and
    `dsh-component-index.json`). It is a real recomputable fingerprint, not a format-only value
    (`"b"×64` is rejected). `register.json` is intentionally excluded (the builder rewrites its
    verification state); the subject definition is bound by `subject_sha256`.
  - `subject_sha256` must equal `subjectSha256(kind, subject)` — the SHA-256 of the canonical
    claim/flow/intent definition as emitted in `register.json` (claim: id/area/name/aios_symbols/
    aios_evidence/claim/dsh/decision/action/acceptance/evidence_label/owner_decision_required/
    structural_gap/absence; flow: id/name/status/target_status/owner_gate/purpose/nodes/steps/gaps/
    check; intent: id/intent/trigger/surface/status/target_status/components/slots/dsh/current/target/
    check). Editing claim prose/acceptance and rebuilding makes old records STALE.
  - `source_sha256["client.js"]` / `["index.js"]` must equal the current SHA-256 of those files
    (both are cited by the register). Changing `client.js` after verification makes records STALE.
- `command`: non-empty string; `exit_code`: exactly `0`; `output`: non-empty string.
- **Evidence refs (all records) and artifacts (all records; required set below):**
  - `evidence_refs`: non-empty array of `{ path, sha256 }`; `artifacts`: array of `{ path, sha256, role? }`.
  - Every `path` is repo-relative with forward slashes, strictly inside
    `docs/audits/aios-component-claims-2026-12-31/…`, no empty/`.`/`..` segments; absolute paths,
    drive letters, host files outside the repo and `http(s)://` URLs are rejected (a URL is not a
    fetched, hashed artifact).
  - The register/verifier/authoring artifacts cannot be their own evidence: `register.json`,
    `COMPONENT-REGISTER.md`, `dsh-component-index.json`, `verify-register.mjs`, `build-register.mjs`,
    `build-dsh-index.mjs`, `data-*.mjs`, `common.mjs`, `ledger.mjs`, `selftest-verifier.mjs`,
    `subject-inputs.mjs`, `README.md`, `FINDINGS-RESOLUTION.md`, `reviews/**`, and the placeholder
    `verification/artifacts/README.md` are rejected, as is anything under `verification/` outside
    `verification/artifacts/`.
  - The file must exist and its recomputed SHA-256 must equal `sha256`.
- `artifacts` is mandatory for `test`, `runtime-probe`, `dom-snapshot`, `token-audit`,
  `screenshot-diff`, `code-inspection` (an actual produced artifact with matched digest).
- **I0 roles for `screenshot-diff` (R-02, generalized):** every `screenshot-diff` record (claims OC-01,
  flow FLOW-05) must carry artifacts tagged with roles `before-screenshot`, `after-screenshot` and
  `region-diff` (region diff/report), each with a valid path/digest. A plain-text artifact without
  these roles fails. The owner record for an owner-gated flow must additionally point its
  `evidence_refs` at those same role-tagged artifacts with matching digests.

Helper: `node docs/audits/aios-component-claims-2026-12-31/subject-inputs.mjs <claim|flow|intent> <ID>`
prints the exact `subject_sha256`, `source_sha256` and `code_revision` values to copy into a real
record (recompute after the final build/commit at which the check is run). It is read-only.

## Owner decision record schema — `aios.owner-decision/1` and owner-route authority (R-01)

An agent cannot author owner approval. The **authority** for an owner decision is the owner-route
record in the Watchdog review-artifact store: the local store document
`C:/Users/jason/.dsh/storages/aios_review_artifacts.json` (`storage domain aios_review_artifacts`;
shape `{ unit, global: { version, revision, artifacts: [ … ] } }`). Override the path with
`--owner-store <path>` or `AIOS_REVIEW_ARTIFACT_STORE=<path>`. The verifier **does not authenticate a
human**; it validates that every `OWNER-<id>.json` is bound to an accepted owner-route decision in
that store, and it **fails closed** if the store cannot be read during `--completion` (and in default
mode whenever any owner record is present).

```json
{
  "schema": "aios.owner-decision/1",
  "kind": "owner-decision",
  "subject_type": "claim",
  "subject_id": "SH-09",
  "decided_by": "owner",
  "decision": "confirm",
  "artifact_id": "ra-xxxxxxxx-xxxxxxxx",
  "at": "2026-12-31T12:34:56Z",
  "evidence_refs": [
    { "path": "docs/audits/aios-component-claims-2026-12-31/verification/artifacts/OWNER-SH-09.md", "sha256": "<64 hex>" }
  ]
}
```

Required by the validator:

- `schema` = `aios.owner-decision/1`; `kind` = `owner-decision`; `subject_type` ∈ `claim` | `flow` |
  `intent`; `subject_id` = an existing claim/flow/intent id; file named `verification/OWNER-<subject_id>.json`.
- `decided_by` = `"owner"`; `decision` = the accepted **option id / choice** (non-empty string);
  `artifact_id` = a real Watchdog review-artifact id (`ra-…`); `at` = ISO-8601 UTC.
- `evidence_refs` optional in general; same ref rules as above. **Mandatory for owner-gated FLOW-05**
  (must point at the before-screenshot / after-screenshot / region-diff artifacts — see above).

Binding checked by the verifier against the store artifact `artifact_id` (all must hold):

1. the artifact exists in the store (an agent-authored `OWNER` file with an invented/absent
   `artifact_id` fails — this is what makes owner approval authentic beyond a self-written JSON);
2. `decisionRequested === true`;
3. `decision.status` ∈ `accepted` | `approved` (pending/declined/deferred is not an owner approval);
4. `decision.decidedBy === "owner"`;
5. `decision.choice === OWNER.decision` (the accepted option id matches);
6. `decision.decidedAt === OWNER.at` (same recorded instant);
7. the artifact `title`/`subject`/`summary` references the subject id as a token (e.g. `SH-09`,
   `FLOW-05`, `INT-14`), so an owner decision for an unrelated artifact cannot be replayed.

**How a real owner decision is recorded (owner route only):** the owner/lead records a review
artifact through the Watchdog `review_artifact` tool/owner route whose title names the subject id
(e.g. "Owner decision — SH-09 Footer: …"), with `options` (one recommended) and a `blocker`/source so
`decisionRequested` is true; the **owner** then accepts an option through the owner route
(`/api/aios-review-artifacts` owner decision, or the Watchdog Reviews card), which sets
`decision.status:"accepted"`, `choice`, `decidedBy:"owner"`, `decidedAt`. Only then may a
`verification/OWNER-<id>.json` mirror record be written with `artifact_id`, `decision` = the chosen
option id and `at` = `decidedAt`. Agents must not write the store or the owner decision; the verifier
never writes to the store.

## Owner records required at completion (10)

- 8 flagged/sign-off claims: `SH-09`, `SH-11`, `OC-02`, `OC-09`, `OC-10`, `AP-04`, `AP-15`, `WD-05`.
- the owner-signoff intent `INT-14` (`OWNER-INT-14.json`).
- the owner-gated flow `FLOW-05` (`OWNER-FLOW-05.json`, with I0 role-artifact `evidence_refs`).

## Completion rules (`verify-register.mjs --completion`)

Exit 0 only when all structural checks pass and:

1. **`slices.json` is present, valid and maps every claim** (R-05). `aios.slice-plan/1`:
   `{ "schema":"aios.slice-plan/1", "slices":[ { "id":"SLICE-01", "claims":["SH-01", …], "checks":["AC-SH-01", …] } ] }`.
   Unknown/unclaimed claim, claim in two slices, slice with no claim/check, non-claim check id, and
   (at completion) an unmapped claim are rejected. The research stage has **no** `slices.json`; the
   plan stage authors it. `--slices` validates a draft/partial file.
2. every claim has a valid `verification/AC-<claim>.json` (check_id/method matching its acceptance),
   not STALE, with artifacts/digests;
3. every flow has a valid `verification/AC-FLOW-<id>.json` with `check_id` = `flow.check.id`, not
   STALE, and a `target_status` that is `target` or `current-works`. A flow may declare
   `target_status: "gap"`/`"partial"` **only** with an explicit store-bound owner waiver
   `OWNER-<flow>.json` (R-07; the waiver record's subject id/title must reference the flow);
4. every intent has a valid `verification/AC-INT-<id>.json`, not STALE, and a `target_status` that
   is `target` or `current-works` (intents are not waivable);
5. the 8 flagged/sign-off claims, `INT-14` and `FLOW-05` have store-bound `OWNER-<id>.json` records
   (10 store-bound owner records, all bindings valid, store readable);
6. FLOW-05's `OWNER-FLOW-05.json` has `evidence_refs` pointing at its role-tagged
   before-screenshot / after-screenshot / region-diff artifacts, and every `screenshot-diff` record
   carries those roles;
7. the structural gate passes (asserted 43-component census, re-resolved anchors, DSH index
   re-derived from the pin across 84 client + 19 experimental packages, pinned 161-slot catalog +
   tightened attribution, absence assertions, fresh staleness binding).

The default run validates and reports any present records (including staleness and owner-store
binding) and fails on a corrupt/stale/unbound record, but does not require completion.

## Adding a real record (honest path)

1. Run the real acceptance check at a recorded code revision; save the actual output/artifact under
   `verification/artifacts/` (for `screenshot-diff`: before-screenshot, after-screenshot and
   region-diff artifacts with those roles).
2. Record the exact command, exit code (must be 0) and non-empty output; compute each file's SHA-256.
3. Run `node docs/audits/aios-component-claims-2026-12-31/subject-inputs.mjs <kind> <id>` **after the
   final build/commit** and copy `subject_sha256`, `source_sha256` and `code_revision` into the record.
4. For owner decisions: the owner accepts an option on a Watchdog review artifact whose title names
   the subject id; mirror `artifact_id`, `decision` (= choice) and `at` (= decidedAt) into
   `OWNER-<id>.json`.
5. Run `node docs/audits/aios-component-claims-2026-12-31/build-register.mjs` (builder validates the
   ledger structurally and refuses to write on an invalid record), then
   `verify-register.mjs --completion` (requires `slices.json` too).

`selftest-verifier.mjs` exercises the gate mechanics only on temporary copies outside the repo with
**synthetic** artifacts, a **synthetic** owner-route store fixture and synthetic slices; it never
writes records into this folder and must not be cited as real verification evidence or real owner
approval.

# Containers parity module (FlowGate + Containers combined bundle)

> Version: `dsh-flowgate@0.2.0-rc.1` · Pipeline: `aios.container-artifact-pipeline/1` **v1.1.0** · Artifact: `aios.container-artifact/1`
> Host: DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` · Related: [container artifact evolution decision](#) in the AI OS desktop repo, [dev-loop.md](dev-loop.md), [acceptance-gap-audit-2026-10-31.md](acceptance-gap-audit-2026-10-31.md)

## 1. What this is

A Container is an artifact that provides **parity at every FlowGate pipeline point**. FlowGate owns the
process definition (stages, gates, checks); the containers module owns the parity artifact:

- the pipeline table mapping each FlowGate step to its outcome / required evidence / validation and
  static check ids (`src/core/containers/pipeline.ts`);
- keyless interpretation of observed FlowGate state (`src/core/containers/observe.ts`);
- immutable, digest-chained `aios.container-artifact/1` revisions
  (`src/core/containers/artifact.ts`), appended to
  `$DSH_HOME/aios/container-artifacts.jsonl`;
- a host module (`src/host/containers/index.ts`) that observes FlowGate state transitions and
  writes a revision when the observed material changes.

This logic moved from the AI OS desktop repository (`lib/container-artifact.js`,
`settings/container-artifact-pipeline.json`) into the FlowGate clone so the pipeline, the gates and
the containers parity artifact are versioned, built, tested and pinned together. The desktop AI OS
bundle consumes FlowGate instead of owning this logic.

## 2. Pinned together (mutual dependencies at pinned states)

FlowGate and the containers component ship as **one bundle** and are pinned to each other:

| Direction | How it is pinned |
|---|---|
| FlowGate → Containers | `package.json` `dsh.containers` block pins `component: flowgate-containers`, `bundle: dsh-flowgate`, `pin: 0.2.0-rc.1`, artifact schema, pipeline schema/version and the host module/config names. The pipeline table is compiled into `lib/host.js`; every artifact revision records `pipeline { schema, version, digest }` (SHA-256 of the canonical pipeline definition). |
| Containers → FlowGate | Every artifact revision pins the observed FlowGate state: `flowgate.ledgerHeadSeq` / `ledgerHeadMac` (chain head reference), `projectHash`, `configHash`, `statusRef` / `statusHash` (the exact `status.json` bytes), observed gate states/checks, task/evidence/review summaries. `evidence[]` carries the same refs + SHA-256 values; `previousDigest` chains revisions. |
| Install / base | The combined tarball `dsh-flowgate-0.2.0-rc.1.tgz` is installed at a pinned file path + SHA-256 in the isolated Super Container base profile (`flowgate-dogfood` / `aios-base`); DSH itself is pinned to `0.4.0-rc.1`. No floating ranges are used for the bundle, the pipeline or DSH. |

The containers module is not a separate npm package in this slice: it is a pinned internal component
of the combined bundle (extracting it later is a package-boundary change, not a logic change).

## 3. Pipeline ↔ FlowGate gates

| Stage | Gate | Approval | Declared checks |
|---|---|---|---|
| `roadmap` | `GR` | human | `gr.projectClarify`, `gr.roadmapEntries`, `gr.roadmapMvp`, `gr.roadmapMvpCut`, `gr.roadmapDeps`, `gr.roadmapC0`, `gr.roadmapScale` |
| `S0` | `G0` | auto | `g0.changeDir`, `g0.title`, `g0.contract`, `g0.levels` |
| `S1` | `G1` | human | `g1.clarifyRounds`, `g1.sixElements`, `g1.scenarioCoverage`, `g1.vagueTerms`, `g1.openQuestions`, `g1.outOfScope`, `g1.factsCitations`, `g1.qaChanged`, `g1.specFormat`, `g1.coreSkills` |
| `S2` | `G2` | auto | `g2.contextSections`, `g2.contextCitations`, `g2.projectCommands`, `g2.baseline`, `g2.citationsFresh` |
| `S3` | `G3` | human | `g3.design`, `g3.risk`, `g3.rollbackPlan`, `g3.taskCards`, `g3.taskCount`, `g3.traceability`, `g3.verifyCommands`, `g3.executionPlan`, `g3.newFiles`, `g3.coreSkills`, `g3.cleanWorktree`, `g3.frozenArtifacts`, `g3.testNoneRisk` |
| `S4` | `G4` (+ `TG`) | auto | none declared statically (task gates are per task; observed task/evidence/review summaries are recorded) |
| `S5` | `G5` | auto | `g5.fullTests`, `g5.lintBuild`, `g5.scenarios`, `g5.runtime`, `g5.finalReview` |
| `S6` | `G6` | human | `g6.taskCompletion`, `g6.reviews`, `g6.risks`, `g6.scenarios`, `g6.manualEvidence`, `g6.tamper`, `g6.externalChanges`, `g6.g5Passed` |
| `archived` | — | — | no gate; revision closed |

Every declared check id is verified by a test to exist in FlowGate's `GATE_CHECKS` registry (52
checks). `gr.roadmapScale` was added in v1.1.0 (it existed in FlowGate checks but was missing from
the 1.0.0 map).

## 4. Observed gate satisfaction (never inferred)

For the selected change, the module reads the observed `status.json` from
`.flowgate/changes/<id>/status.json` (or `.flowgate/archive/<dir>/status.json`):

- `gate.status`: observed `gates[gate].state` (`passed` / `failed` / `rejected` / `awaiting` /
  `skipped`) once a record exists for the current step; otherwise the pipeline-point label
  (`uninitialized` / `not-reached` / `pending` / `in-progress`). Steps with no gate report `n/a`.
- `gate.validationEvidence[]`: one entry per declared check — `{ item, observed, passed, priority?,
  label?, details?, hint? }`; a declared check missing from the observed items is `observed:false,
  passed:null` and listed in `gate.observed.missingChecks`.
- `gate.observed`: `{ state, passedAt, approvedAt, approvedBy, approvalSatisfied, items[],
  extraChecks[], missingChecks[] }` — the full observed gate record (including checks not declared by
  the container pipeline).
- `gate.validated` is `true` **only when all of**:
  1. the observed gate state is `passed`;
  2. every declared check was observed with `passed: true` (vacuously true when the step declares no
     checks, e.g. `S4/G4`);
  3. for human gates (`GR`, `G1`, `G3`, `G6`), approval was observed (`approvedAt` or
     `approvedBy: owner|auto`) — e.g. a low-complexity G1 whose approval is merged into the G3 card
     stays `validated:false` until approved.

Before any gate record exists (fresh init / earlier stages), `validated` is `false` and
`validationEvidence`/`observed` are empty/null.

Task, evidence and review summaries are recorded from the same observed change:
`flowgate.tasks[]` (`id`, `status`, `tdd`, `evidenceIds`, `reviewIds`, `redObserved`),
`flowgate.evidenceCount` (distinct receipt ids from the change + tasks), `flowgate.reviewCount`, and
`flowgate.gates` (observed gate states for the change).

## 5. Artifact record shape

`aios.container-artifact/1` per line in `$DSH_HOME/aios/container-artifacts.jsonl`:

```jsonc
{
  "schema": "aios.container-artifact/1",
  "artifactId": "ctrart_<containerId>",
  "containerId": "cnt_…",
  "revision": 1,
  "recordedAt": "…UTC…",
  "stage": "S3",
  "stageLabel": "Design & Plan",
  "stageStatus": "active",
  "pipeline": { "schema": "aios.container-artifact-pipeline/1", "version": "1.1.0", "digest": "…" },
  "gate": { "id": "G3", "label": "Plan approval", "approval": "human", "alsoGates": [],
            "outcome": "…", "required": ["…"], "validation": ["…"], "checks": ["g3.design", "…"],
            "status": "in-progress", "validated": false, "validationEvidence": [], "observed": null },
  "flowgate": { "project": "…", "changeId": "C-001", "ledgerEntries": 42, "ledgerHeadSeq": 42,
                "ledgerHeadMac": "…", "changes": [ { "id": "C-001", "stage": "S3", "lifecycle": "active", "title": "…", "kind": "change", "gates": { "G0": "passed", "G1": "passed" } } ],
                "gates": { "G0": "passed", "G1": "passed" }, "tasks": [], "evidenceCount": 0,
                "reviewCount": 0, "statusRef": "changes/C-001/status.json", "statusHash": "…", "archived": false },
  "role": { "shape": "repo-container", "shapeNode": "aios:design:repo-container", "confidence": "observed", "note": "…" },
  "container": { /* observed aios.container/1 fields only */ },
  "recordGaps": ["…"],
  "evidence": [ { "ref": "aios_containers.json#containers/cnt_…", "sha256": "…" },
                { "ref": ".flowgate/state/ledger.jsonl#seq=42", "sha256": "<head MAC or null>" },
                { "ref": ".flowgate/project.md", "sha256": "…" },
                { "ref": ".flowgate/config.yaml", "sha256": "…" },
                { "ref": ".flowgate/changes/C-001/status.json", "sha256": "…" } ],
  "previousDigest": null,
  "digest": "…"
}
```

- `digest` = SHA-256 over `JSON.stringify(record without digest)`; `verifyArtifacts` checks schema,
  per-record digest, revision sequence (1,2,3…) per container and `previousDigest` linkage.
- `artifactFingerprint` (container snapshot + observed flowgate point + gate + pipeline + role +
  evidence) decides whether a state change produces a new revision; `recordedAt` is excluded.
- No credential or whole-file hash of non-container stores is read. The ledger key is never read;
  the ledger head MAC is recorded only as an opaque observed reference (not verified here —
  FlowGate's own ledger engine verifies it).

## 6. Host behaviour

- **Triggers**: `registerEngineReadyHook` + `registerStateListener`; a 40 ms debounce coalesces
  bursts. A final flush runs on unload if a change was pending.
- **Defaults**: store `$DSH_HOME/storages/aios_containers.json` (fallback `~/.dsh/storages/…` when
  `DSH_HOME` is unset); ledger `$DSH_HOME/aios/container-artifacts.jsonl`.
- **Targets**: all containers in the store, or `containerIds` (id/name) if configured.
- **`recordUninitialized`** (default `false`): a project without `.flowgate/config.yaml` is not
  recorded; after `/flow init`, the first record is written at the next observation.
- **Archived**: a change with `lifecycle: archived` (in `changes/` or `archive/`) is recorded with
  stage `archived` and no gate.
- **Dedupe**: unchanged fingerprint → no append.
- **Fail-closed**: if the existing ledger has malformed lines or fails chain verification, the
  module **stops appending** and reports why via `/flow doctor` (`runtime.noteFeature('containers', …)`).
- **Cross-process lock**: appends happen under `<ledger>.lock` (`O_EXCL`; 30 s stale threshold) so a
  dev and a dogfood host sharing a home cannot interleave writes. A held lock skips this state
  change; the next state change retries.
- **Degradation**: missing/unreadable store, lock, directory or append failure never fails the host
  or the gate; it is recorded as a doctor note. Module status is `ok`, or `skipped` when
  `containers.enabled=false`.

### Config

```yaml
- id: dsh-flowgate
  config:
    containers:
      enabled: true
      # storeFile: C:/path/to/storages/aios_containers.json
      # artifactLedger: C:/path/to/aios/container-artifacts.jsonl
      # containerIds: [cnt_…]
      debounceMs: 40
      recordUninitialized: false
```

## 7. Migration notes (from AI OS `lib/container-artifact.js`)

- Pipeline version `1.1.0`; GR now declares `gr.roadmapScale`. Pipeline digest is computed over the
  canonical JSON of the compiled definition (not the raw `settings/*.json` bytes); older records
  keep their own recorded digest and remain verifiable as records.
- New observed-state fields are additive: `gate.observed`, `gate.validationEvidence` entries,
  `flowgate.{gates,tasks,evidenceCount,reviewCount,statusRef,statusHash,archived}`, plus the
  `status.json` evidence ref. `gate.status` now reports the observed FlowGate gate state once one
  exists.
- Archived changes (lifecycle `archived` or under `archive/`) are recorded as stage `archived`.
- Pre-init records (`recordUninitialized`/manual) keep the previous `S0`/`G0`/`uninitialized` shape.
- Role classification, evidence refs for container/project/config/ledger unchanged.

## 8. Honest limits

- The containers **store/service/fork gate/deployment** (`lib/containers.js`,
  `lib/container-deployment.js`, `/api/aios-containers`) still lives in the AI OS desktop repo in
  this slice; this module observes the container store and records parity artifacts. It does not
  create, mutate or deploy containers.
- Product membership lists, Worker/Delegation/ExecutionEvent runtime records and
  release/export remain unimplemented (recorded in `recordGaps`).
- Strict schema validation is replaced by code-side validation + observation; malformed observed
  files are reported/ignored, never fabricated.
- Real-model S0→S6 / dispatch / review / PTC runs on 0.4.0-rc.1 were not executed; unit and
  fake-ctx tests cover the module (see the port report and [docs/compat/0.4.0-rc.1.md](../compat/0.4.0-rc.1.md)).
- The lock is best-effort (stale threshold 30 s); the ledger has no rotation/retention policy yet.

# Governance graph Phase 1 — peer-review corrections and proposed decision slate

- **Recorded:** 2026-12-30 (working date)
- **Status:** **PROPOSED — owner decision required. No implementation is authorized or committed by this record.** The uncommitted drafting of `lib/governance-graph.js` was removed before commit; only research and proposal records remain.
- **Authority:** owner direction of 2026-12-30 ("This is not a feature, this is the product. We must start with a governance database that has the ability to run the knowledge graph") plus peer review of the auditor-team synthesis (2026-12-30), which accepted the research result and required six tightenings before Phase 1.
- **Task:** P-22 / G-204 / T-871; follow-up build task T-872 (backlog pending these decisions).
- **Related:** [research synthesis](../audits/aios-governance-knowledge-graph-research-2026-12-30.md); [auditor reports](../audits/governance-graph/); [approved governance adoption](2026-12-30-approved-governance-adoption.md); [pin manifest](../audits/aios-governance-container-pins-2026-12-30.json).

## 1. Corrections adopted from peer review

| # | Review point | Correction in this proposal |
|---|---|---|
| 1 | **v1 scope omitted the actual enforcement evidence.** A docs/standards-only graph would not answer "does the container/guard enforce what the doc says?" | Add an **AIOS enforcement-evidence family** to v1 scope: `aios_containers` records (id, revision, repo/docs pins, bound MCP servers, policy, attached sessions); Host guard denials (`info.code` ruleId + `info.reason` unlock) — currently **not persisted**, so this is a first-class finding and requires an evidence-persistence change; `.review/review-ledger.jsonl` + `.review/gate-result-*.json`; `research/aios-plugin-distribution/baseline-tree-manifest.json`, `reference-baseline-manifest.json`, `external-dependencies.json`. |
| 2 | **D10 base split is a real blocker, not a footnote.** FlowGate is on DSH 0.2.1-rc.5; Shell/Container/guard are on 0.4.0-rc.1. | No implied end-to-end binding. **Recommendation for v1: label all FlowGate nodes/edges `status: source-only`** (static gate/artifact/ledger model; no change→session→receipt chain claimed). Porting/testing FlowGate on 0.4.0-rc.1 in `flowgate-dev` is the alternative owner choice, not assumed. |
| 3 | **HMAC key custody.** "Host key only in builder" makes the builder a key-bearing component. | Phase-1 builder does **not** read `~/.dsh/flowgate/ledger.key` and does not ingest `.flowgate/`. When live ingestion is added, choose: owner/approval-gated job with key in the owner vault; or verify chain head once and store verified head+seq per build; or owner-host-only builder. Record the chosen custody in D6. |
| 4 | **Crosswalk ownership and standards authority ranking.** Five overlapping standards families need a declared primary per concept; crosswalks must be ratified, not agent-authored. | Add the primary-source-per-concept table in §2. One registry owns vocabulary + ID namespaces; agents may **propose** `maps_to`; only the ratified amendment path commits crosswalks, each with owner + evidence + ratification ref. Crosswalk coverage is 0 until ratified. |
| 5 | **Governing-docs hygiene before parity runs.** The registry itself is broken. | Treat the broken registry as a **parity finding** and emit "source not clean" caveat; do not silently rewrite. Recommendation: fix G-3 dict-ref validation + dangling refs + untyped edges + alias drops first as their own registry-hygiene amendment, then run parity on a clean source. |
| 6 | **Boundary with RuleGraph Phase 1.** RuleGraph is `in_review` only (D1 graph tables, no code). | Governance graph = governance entities + evidence refs + parity; RuleGraph = runtime tool-call/process graph derived from the session log. Separate projections; governance graph may **reference** RuleGraph node IDs later, never merge or duplicate. Both are read models; neither is authority. |

Additional accepted constraints: no conformance claim (crosswalk ≠ conformance); `node:sqlite` is Release Candidate (pin Node version and add an engine proof like the ledger proof); AIOS design-only entities (Super Container, Governance Container, six-role, delegation, execution events) carry `status: DESIGN` and never read as observed facts; register the graph as repo tooling + read-only MCP/CLI (not inside Open Chat), declare files in `fileStructure`, and take the non-evidence change through commit + fresh review (review-ledger STALE rule will fire until then).

### 1.1 Owner direction — container-completed loop (2026-12-30)

The owner directed: *"for the Flowgate model, it looks like our container model essentially completes the loop so Flowgate is source only but with our containers it is end to end."* Recorded as **D10=A** in Watchdog artifact `UPD-2026-12-30-P22-03`: FlowGate remains the source-only process model; no FlowGate 0.4 port is required for this path. The Container model completes the runtime loop end to end (Governance Container → Super Container → repo Containers → Host Container → reusable Worker + task-scoped delegation → execution events/evidence → FlowGate source gate/task/receipt references → Super Container release). Full architecture, loop legs, and the gaps that must be closed before "end to end" is proven are recorded in [2026-12-30-container-completed-agent-loop.md](2026-12-30-container-completed-agent-loop.md) (D-CONTAINER-14..18). The owner also recorded **D11=A** in Watchdog: ratified registry-hygiene amendment first. D10 and D11 are therefore settled; the remaining open decisions are D1–D9.

## 2. Proposed standards authority ranking (primary source per concept)

| Concept | Primary (normative) | Supporting | Boundary |
|---|---|---|---|
| Actor, Authority, Action, Decision, Receipt, Invalidation; policy version/hash; correlation rules | **AGF AAP** kernel schemas + Spec 00/07/30 | AGAF PolicyDecision/GatewayActionEvent; TRACE gateway result/evidence | AGF six kernel objects are canonical node payloads; no "AGF conformant" claim (no published suite) |
| Capability Ticket, DEK issuance/redemption, WorkOrder automata, containment state, Action-Surface Registry | **AGAF v2.2 + DEK v1.13** | AGF Authority/Delegation; TRACE gateway mediation/containment levels | AGAF is spec-only; no implementation claim |
| Evidence record envelope, JCS canonicalization, hash chain, terminal seal, offline verifier, tripwire/control record | **TRACE** (IEEE Access + `calboreanu/TRACE`) | AGF signed evidence records; AGAF forensics ledger | TRACE is a research-grade skeleton, not production-hardened |
| Agent identity, delegation tokens/chains, trust zones, risk layers, revocation, audit query, conformance | **AGF AAP** specs 00–30 | AGAF epoch/lease; AIOS six-role direction | AGF Working Drafts; several schemas planned/not published |
| Structural principles / requirement tags | **Agile AI Foundation** v1.1 (`AAF-FAE-1.1-2026`) | — | Tags only; no entities/lifecycle/schemas/tests |
| Internal constitutional authority, amendment/ratification, supreme documents, internal policy/POL records | **AIOS Governing Documents** | — | Internal binding authority; implementations must conform and do not invent substitute runtime rules |
| Agent-loop process gates, task cards, artifacts, evidence receipts, review verdicts, ledger | **FlowGate** at pinned `0ac2d48…` | DSH tools/guard/approval/session log for enforcement seams | Source of truth for the loop; read-only projection; v1 source-only until D10 resolved |
| Runtime/tool execution, guards, approvals, sessions, persistence | **DSH** `b830ec95…` | — | Append-only session log is canonical but not tamper-evident; no governance DB/KG |
| Container/app/agent/worker implementation records | **AIOS surfaces** (native plugin / stores) | AGF/AGAF target model | Implementation material under approved governance; not a new governance authority |
| OAgents, KAG/KGIF, Quipu, kgg, TENIR-Gov, PhiGraph | **Not approved** — adjacent/reference only | — | OAgents pre-standardization draft (repos 404); KAG/KGIF separate preprint, not AGAF/DEK; Quipu/kgg/TENIR-Gov independent OSS; no dependency without D7 |

## 3. Proposed decisions D1–D11 (owner decision requested)

| ID | Question | Recommendation |
|---|---|---|
| **D1** | Vocabulary/ID/crosswalk ownership; which standard is normative per concept? | One registry owns vocabulary + namespaces (`std:`, `gov:`, `dsh:`, `flowgate:`, `aios:`); AIOS Governing Documents owns ratified vocabulary/crosswalks; AIOS Governance Container owns pins; product repo owns tooling/schema. Primary-source table above. Crosswalks are ratified amendments with owner + evidence + ratification ref; agents propose only. |
| **D2** | RDF/OWL/SHACL/SPARQL or bitemporal hard requirement? | **No for v1.** SQLite property graph + append-only fact tables / as-of snapshots (bitemporal-lite); recursive CTEs cover traversal. Revisit Quipu/Postgres+AGE only if SPARQL/OWL conformance becomes required. AGF Spec 07's PostgreSQL reference is its runtime guidance, not a conformance criterion for a derived projection. |
| **D3** | Local-first or shared server? | **Local-first v1**, single-writer builder, read-only MCP/CLI; no daemon/service; optional D1 mirror only after a D1-compat proof (node:sqlite ≠ D1 compatibility proof). |
| **D4** | D1 role: mirror or primary? | **Mirror only** after compatibility proof; not primary. |
| **D5** | v1 source scope | **Docs + AGF schemas/fixtures + TRACE envelope/schemas + AGAF capability-ticket model + FlowGate source gate/artifact/ledger model + AIOS enforcement evidence** (`aios_containers`, guard-denial findings, `.review/review-ledger.jsonl` + gate results, baseline/reference manifests, external-dependencies). DSH runtime session events in **v1.5**; RuleGraph IDs referenced, not merged. |
| **D6** | Evidence/ledger head anchoring and key custody | Store verified FlowGate chain head + seq per build; anchor build digest externally (git commit/signed tag). Builder is **not** key-bearing in v1; live HMAC verification runs only as an owner-gated job with the key in the owner vault (or verify head once and record it). No key/token in graph or logs. |
| **D7** | External OSS licence policy | No v1 dependency. Quipu/kgg (Apache-2.0) are phase-2 evaluation candidates; legal/supply-chain review before adoption. Neo4j GPLv3 / Memgraph BSL / PhiGraph unsettled not candidates. |
| **D8** | FlowGate schemaVersion/graph-ready events change? | **Pure projection for v1** — no FlowGate change. Any schemaVersion/event-field change is a separate approved change. |
| **D9** | Retention/privacy/backup | Evidence refs only (locator + sha256), no secret values or private bodies by default; local retention policy; DB snapshots secondary to deterministic rebuild; no tokens in graph/logs. |
| **D10** | Base-pin split: port FlowGate to 0.4 or label source-only? | **RECORDED — owner direction (A): FlowGate source-only; containers complete the loop end-to-end.** No FlowGate 0.4 port is required for this path. Runtime bindings come from the Container model (Host/Worker/delegation/execution events) referencing FlowGate process IDs, not from modifying FlowGate. See [container-completed loop](2026-12-30-container-completed-agent-loop.md). |
| **D11** | Governing-docs remediation route | **RECORDED — owner (A): ratified registry-hygiene amendment first** (G-3 dict-ref validation, dangling refs, untyped edges, missing docs/aliases), then clean parity runs. Graph emits broken-ref findings + "source not clean" caveat until fixed; it never rewrites the registry. |

## 4. Phase-1 build contract (if these decisions are approved)

- **Schema v0 required fields on every node/edge:** `sourceRef`, `commit` (or document digest), `retrievedAt`/pin, `status` in `VERIFIED | UNVERIFIED | PLANNED | DESIGN | source-only`, `evidence_ref`; edge kinds from a controlled vocabulary; unknown edge kind fails build.
- **Builder:** single writer; SQLite (`node:sqlite`) with property-graph tables + evidence refs + parity runs + builds; raw-byte hashing of sources; FlowGate **read-only** (v1 source-only static model, no `.flowgate` writes); no key material; fail closed on pin drift/count mismatch with prior DB retained; deterministic content digest.
- **Parity run v1 (first parity report is a query, not an audit):** coverage, orphan, conflict, broken-ref, unverified-claim — with counts and named items; gap records carry `kind: gap`; integrity failures fail the build.
- **Read-only interface:** CLI + MCP tools `get_node`, `neighbors`, `path`, `impact`, `find`, `parity_status`, `export`; scope-filtered (`global`, `container:<id>`, `repo:<id>`); agents/workers read-only; no authority granted.
- **RuleGraph boundary:** governance graph separate from RuleGraph runtime graph; optional `references_rulegraph` edge; no merge/duplication.
- **Packaging/governance:** repo tooling under `scripts/` + `lib/` + `test/` + `settings/`; declare files in `fileStructure`; non-evidence change → commit → fresh review; node version pinned + engine proof; no changes to Open Chat, profiles, pins or secrets in this slice.

## 5. What happens next

1. Owner records the remaining D1–D9 (D1/D2/D3/D5 still unblock Phase 1; D10 and D11 are recorded). If approved as recommended, the six corrections above are the build contract.
2. On approval: schema v0 → deterministic builder (with AIOS enforcement-evidence family plus container/worker/delegation/execution-event nodes marked DESIGN until implemented) → parity run → read-only CLI/MCP → commit + fresh completed-work review.
3. On D11: start the ratified governing-docs registry-hygiene amendment (G-3 dict-ref validation, dangling refs, untyped edges, aliases). The FlowGate 0.4 port candidate is **not** pursued under the recorded D10 direction unless the owner reopens it as a separate change.

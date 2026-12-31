# AIOS governance knowledge graph and governance database — research report

- **Recorded:** 2026-12-30 (working date)
- **Status:** **Research complete; findings and recommendation for owner decision. No feature implementation in this step.**
- **Task:** P-22 / G-204 / T-871; auditor team tasks `task-1`…`task-6`.
- **Owner direction:**
  > "The governing docs at gateway-global-ai/aios-governing-docs are going to need to be in parity with the governing standards and they were put together without any knowledge of them. What we need to do now is deploy a team of governance auditors to understand the structure of the governance and how it relates to DeepSeek Harness and its repo structure and flow gate. Parity is more important than anything so we must establish a knowledge graph across the governance that includes the harness agent loop (flowgate -> each gate + artifacts + structured data, validation), AIOS Kernel, AI OS Shell, the containers, apps, agents, and workers. This is not a feature, this is the product. We must start with a governance database that has the ability to run the knowledge graph. Is this something the flowgate or the governance organization support in their repos or open source projects. This is a research step we need to complete now."
- **Pinned bases:** AIOS Governing Docs `c09b2dff…`; AGF AAP `277bde71…`; TRACE `e3a70d0e…`; AGAF v2.2 DOI `10.5281/zenodo.19200231`; DSH `b830ec95…` (dsh-v0.2.1-rc.5); FlowGate `0ac2d48…`.

## Auditor reports (full evidence)

| # | Report | Scope |
|---|---|---|
| 01 | [governance-graph/01-governing-docs.md](governance-graph/01-governing-docs.md) | AIOS Governing Documents structure, registry, defects, parity gaps |
| 02 | [governance-graph/02-standards.md](governance-graph/02-standards.md) | AGAF v2.2/DEK, TRACE, AGF AAP, Agile AI Foundation; crosswalk; parity requirements |
| 03 | [governance-graph/03-dsh.md](governance-graph/03-dsh.md) | DeepSeek Harness structure, agent loop, guards/approval, storage, DSH↔FlowGate↔AIOS seams |
| 04 | [governance-graph/04-flowgate.md](governance-graph/04-flowgate.md) | FlowGate gates GR/G0–G6/TG, 52 gate checks, artifacts, ledger, validation, graph candidates |
| 05 | [governance-graph/05-aios-surfaces.md](governance-graph/05-aios-surfaces.md) | AIOS Kernel/Shell/containers/Super Container/apps/agents/workers; implemented vs design-only |
| 06 | [governance-graph/06-graph-database-support.md](governance-graph/06-graph-database-support.md) | Direct support verdict per source, OSS options, governance-DB architecture |

## 1. Executive verdict

1. **No — neither FlowGate nor the approved governance organizations ship a governance database or knowledge graph.** None of the pinned repos or public org repos contains a graph store, triple store, ontology store, or SPARQL/Cypher service. A governance database that runs the cross-governance knowledge graph is **new product work owned by this project**, not integration of an existing feature.
2. **What does exist is a strong source/provenance layer:** FlowGate's `.flowgate/` files + HMAC hash-chained ledger + frozen artifacts + evidence receipts; AIOS Governing Docs' `DOCUMENT_REGISTRY.json` (150 documents, 771 cross-references, read-only REST + MCP) and ratification lifecycle; AGF's six kernel JSON Schemas, fixtures and conformance scenario; TRACE's signed, hash-chained evidence chain + offline verifier; AGAF's control-plane specification; Agile AI Foundation's six structural principles.
3. **Adjacent open-source projects go further** — **Quipu** (governed bitemporal RDF/SPARQL knowledge-graph store, SHACL write validation, ed25519 signed writes, MCP) is the closest off-the-shelf "governed KG store"; **kgg** is a deterministic write gate for agent-managed graphs (SQLite/Neo4j adapters); TENIR-Gov, KAG and PhiGraph are adjacent precedents. None is an approved governance-org project; several are young; Quipu's documented installer is Linux/macOS only (Windows UNKNOWN). They are **not** proposed as v1 dependencies.
4. **Recommended v1:** a **derived, rebuildable, read-mostly governance graph DB** on **SQLite** (property-graph tables + recursive CTEs via `node:sqlite`, which runs under DSH's Node 22.19+/24+ runtime and matches DSH's existing SQLite storage/FTS usage). Systems of record remain the pinned source repos/specs + FlowGate's ledger/frozen artifacts. The DB is a projection with provenance; it never becomes a second authority. **Phase 2** re-evaluate Quipu or PostgreSQL + Apache AGE if RDF/OWL/SHACL/SPARQL, bitemporal as-of queries, or a shared multi-user server become hard requirements.
5. **Parity is currently not established, and the governing docs have concrete parity gaps.** The governing docs contain zero references to AGAF/TRACE/AGF/Agile AI (verified; the verified fact is no reference and no mapping). The registry has quality defects (571 of 771 cross-references untyped; G-3 broken-reference validation skips dict-form refs, making it inert for the registry; 24 machine-ID dangling refs; no clause IDs; `POL-*` policies are prose). The biggest concept gaps vs the adopted standards: capability tickets/DEK-issued scoped authority, tamper-evident evidence chain/signing, delegation tokens/chains/revocation, machine identity/trust zones/risk layers, and conformance/bounded-claim records.
6. **The graph must span eight source families:** approved standards (AGAF, TRACE, AGF AAP, Agile AI); AIOS Governing Documents; AIOS Kernel/Shell design; FlowGate gates/artifacts/ledger; DSH runtime/agent loop; Containers (incl. Super Container and Governance Container); Apps; Agents/Workers. Today several of those are **design-only** and must be tagged as such, never loaded as observed facts.
7. **Base-pin split blocks end-to-end runtime parity:** FlowGate runs on the pinned DSH 0.2.1-rc.5 base; the Container service/Shell/accounts are implemented only in the 0.4-targeted native plugin. End-to-end FlowGate→Container→App/Worker traces cannot be produced until that split is resolved or bridged.
8. **Recommended next step:** owner decisions on graph authority/ownership, semantic formalism, runtime topology, D1 role, v1 scope, evidence anchoring, OSS policy, FlowGate contract changes and retention (see §7), then a Phase-1 governance-graph MVP with deterministic builders, parity gates and read-only MCP/CLI access.

## 2. Direct answer: does FlowGate or the governance organization support a governance database / knowledge graph?

| Source | What exists (verified) | DB / knowledge graph? | Practical value for the graph |
|---|---|---|---|
| **FlowGate** `0ac2d48` | File-based process gate: `.flowgate/` Markdown/YAML/JSON + `state/ledger.jsonl` (append-only `{seq,at,type,data,prev,mac}`, hash chain + HMAC-SHA256, key outside repo), frozen artifact sha256s, evidence receipts, 52 gate checks, 96 declared ledger event types, metrics/report/dashboard. "Execution graph" is a task-batch topology view. | **NO.** No database, SQL or graph store; control-plane decision explicitly excludes a database; zero runtime deps. | Source of process truth for changes, gates, tasks, evidence, reviews and audit events. **Read-only out-of-band projection is feasible**; flow must never write `.flowgate/`, take leases or act as authority. |
| **AIOS Governing Documents** `gateway-global-ai` `c09b2dff` | `DOCUMENT_REGISTRY.json` generated from front matter (150 documents, 771 cross-references, 15 relation labels); integrity checks G-1/G-3/G-7; FastAPI REST + FastMCP MCP over files; ratification/amendment lifecycle; two JSON Schemas (`NodeContract`, `PolicyRecord`); agent registry (3 entries). | **NO DB/KG; PARTIAL source layer.** No DB/graph libraries in scripts; one-hop context expansion only; no traversal/query engine. | Authority chain + document/provenance layer; MCP read surface pattern. |
| **AGF AAP** `agent-governance-foundation/agf-standards` `277bde71` | 31 Working-Draft specs, 4 RFCs; 11 JSON Schemas (6 kernel objects: Actor, Authority, Action, Decision, Receipt, Invalidation), 141 fixtures, `check.py`, 1 prose conformance scenario. Spec 07 names PostgreSQL for querying + optional immutable ledger; Spec 00 §5 requires the accountability graph to be machine-traversable from stored records. | **NO graph DB; PARTIAL spec/schema only.** No reference runtime in the pinned repo or org list. | Canonical node contracts and correlation/revocation/approval semantics. |
| **TRACE** `calboreanu/TRACE` `e3a70d0e` | Research-grade Python skeleton: approved-bundle validation, gateway mediation, hash-chained ECDSA-signed JSONL evidence + `CHAIN_SEALED`, offline verifier, tripwires/watcher, containment; 5 JSON Schemas; 23 test modules (static count, not executed). | **NO DB/KG.** | Evidence envelope, chain-seal and offline-verifier pattern. Not production-hardened. |
| **AGAF v2.2 + DEK v1.13** DOI `10.5281/zenodo.19200231` | PDF specification only; control-plane architecture, capability tickets/DEK, WorkOrder automata, containment cascade, event-sourced forensics ledger, Action-Surface Registry YAML, bounded claims. | **NO** code, schemas or DB. | Control-trace vocabulary and parity requirements. |
| **Agile AI Foundation** (`agileai.foundation`, `AAF-FAE-1.1-2026`) | Six structural principles (Intent & Outcome Alignment; Human Judgment & Accountability; Adaptive Execution; Continuous Learning & Feedback; Governance by Design; Systemic Integration). | **NO** repo, schema or DB. | Requirement tags only. |
| **DSH** `b830ec95` | Cordis plugin tree, 343 packages/52 groups/5 apps; append-only SessionEvent JSONL v4; tools/guard/approval/sandbox/permission seams; storage domains JSON/SQLite; optional SQLite FTS5 session query; generated catalogs (module graph, capability seams, event catalog, persistence catalog). | **NO governance DB/KG.** External default-off MCP memory server is not a governance store. | Runtime node catalog and event/guard seams; durable session log anchors. |
| **AIOS surfaces** (workspace native plugin, 0.4 only) | Containers (`aios.container/1`), 6 single-doc DSH JSON stores, local profiles/groups, connections, in-memory app registry, two tool guards; RuleGraph Phase 1 is `in_review` only (D1 `graph_nodes`/`graph_edges`, no code, excludes containers/apps/workers). | **NO graph/DB.** | Container/app/agent/worker node catalog; most governance entities (Super Container, six-role, delegation, execution events) are design-only. |

### 2.1 Adjacent open-source leads (not approved-org property; verified from official pages)

| Project | Licence | What it is | Fit / caveat |
|---|---|---|---|
| **Quipu** `intigraph/quipu`, arXiv `2608.16813` | Apache-2.0 | Governed **bitemporal** knowledge-graph store: RDF + SPARQL 1.1, SHACL validation on write, OWL/rule reasoner, ed25519-signed writes, provenance/episodes, named graphs/trust labels, MCP/REST/CLI/Python/Rust/WASM, offline, render files from graph. | Closest off-the-shelf "governed KG store"; phase-2 option if RDF/OWL/SHACL/bitemporal becomes mandatory. v1 not chosen: young/nightly project, Linux/macOS installer (Windows desktop gap), Rust binary, second store vs derived projection. |
| **kgg** `kkrlstrm/knowledge-graph-governance` | Apache-2.0 | Deterministic write gate for agent-managed graphs: remember / supersede / hold / reject, provenance, hash-chained audit, contradiction ledger; SQLite + Neo4j adapters. | Best **pattern donor** for admission gating; not a graph DB; Python service. |
| **TENIR-Gov** (Zenodo 24408212, v5.7.6) | Apache-2.0 | Governance middleware; deterministic policy engine; Neo4j 5.x policy store; Merkle epoch audit ledger; FastAPI/Python; single-host pilot. | Evidence of Neo4j policy-store pattern; too heavy/overlapping for v1. |
| **KAG / KGIF** (Zenodo 21315673, v1.0.1, 2026-07-11) | Paper CC-BY-4.0 | Author-reported FastAPI gate over a Neo4j knowledge foundation + append-only DynamoDB "Knowledge Governance Immutable Framework" ledger (KGIF = Knowledge Governance Immutable Framework). | Preprint/self-report; not AGAF/approved; no code/data verified; AGAF–KGIF linkage **not confirmed**. |
| **PhiGraph**, OAgents, Graphiti/Cognee/TrustGraph | Various / unsettled | Claim/evidence ledger; pre-standardization agent profile (OAgents); LLM-extracted agent-memory/GraphRAG frameworks. | Not v1: licence unsettled/404/LLM extraction not governance truth. |

**Peer-review correction:** the KAG/KGIF item is a separate adjacent work, **not** part of AGAF/DEK; the pinned AGAF/DEK PDFs contain no KGIF/Neo4j/DynamoDB reference. OAgents is a community pre-standardization draft (not an approved standard; repos 404, UNVERIFIED) and is excluded from the parity baseline.

## 3. Governing-docs parity findings

### 3.1 Current state of AIOS Governing Documents (verified)

- 150 registry entries, 140 parseable; 47 ratified, 80 draft, 11 approved motions, 1 proposed, 1 open, 10 unregistered. Three-document supremacy (Constitution / MPOA / Manifesto); AMD-2026-005 ratification path (pre-validation → triangulated review → ratification).
- Registry: 771 cross-references, only 200 typed across 15 labels; **571 (74%) untyped**; only 124/150 documents have out-edges. Richer structured evidence (amendment_history 195 entries, affected_documents, reviewers, 26 review-packet YAML sets, 68 manifests, 2 JSON Schemas, 3-agent YAML registry) is **dropped from the registry**.
- Validation is thin: CI runs G-1 duplicate-ID, G-3 broken-refs, G-7 registry drift, parse checks only. **G-3 is inert for dict-form refs** (`scripts/conflict_detector.py:96-99` skips all 771 registry edges); live scan found **24 machine-ID dangling refs** plus alias/path/section/null targets; missing AIOS-OPS-004..007, AIOS-SPEC-012 collision, dropped `registry_id` aliases, YAML parse failure hiding one standard.
- Policy IDs (`POL-*`, 40 distinct) and SHALL/MUST clauses are **prose only**; `NodeContract`/`PolicyRecord` are schemas with **no instances** wired to the runtime.
- **Zero references to AGAF/TRACE/AGF/Agile AI**; no mapping/conformance. Verified fact: no reference and no mapping (do not assert "predate AGAF v2.2" without standards-side dates).

### 3.2 Parity gap summary against approved standards (all findings evidence-linked in 01/02)

| Required by adopted standards | Governing docs today | Gap / action |
|---|---|---|
| **Capability Ticket / DEK-issued short-lived scoped capability** (AGAF; AGF Authority/Delegation) | No Capability Ticket; `NodeContract` bounds allowed_actions/skills/budget; `PolicyRecord` has effect + CEL conditions + fail_closed; no ticket records or enforcement kernel. | Add ticket issuance/expiry/scope/epoch/WorkOrder records; map Container grants/delegations to one `Authority` supertype; verify at dispatch (no bearer decisions). |
| **Decision / Receipt / Invalidation separation; accountability graph machine-traversable** (AGF Spec 00 §5; AGAF PolicyDecision/GatewayActionEvent; TRACE result/evidence) | No Decision/Receipt/Invalidation objects; review packets are YAML/Markdown; approvals are prose/motions. | Adopt AGF six kernel objects as canonical node contracts; enforce five correlation rules as required edges; make "recover from Decision" and "Decisions affected by Invalidation" queryable. |
| **Tamper-evident evidence chain + offline verifier** (TRACE; AGAF forensics ledger; AGF signed evidence) | Append-only YAML packets; hashes only on execution plans/prompts/source; no hash chain, signatures, terminal seal or offline verifier; ratification approvals not signed/hash-bound. | Adopt TRACE evidence envelope + JCS + closed event-type enum + chain seal + offline verifier; anchor ledger/DB head externally. |
| **Delegation tokens/chains, branch-cut revocation** (AGF; AGAF epoch/lease) | "delegation" appears twice; revocation is prose; AMD-2026-016 non-human principals is draft v0.3.0. | Ratify non-human principal/delegation path; model Delegation, revocation, expiry; align with Container machine identities/workers. |
| **Agent identity registry, keys, trust zones, risk layers** (AGF; AGAF profiles; AGF risk) | 3-record repo-scoped `agent_registry.yaml`; risk_level tags on NodeContract; "trust zone" only data-locality wording; no keys/identity verification. | Build identity registry with keys/lifecycle/owner; risk/trust zones; do not claim AGF conformance (no published suite). |
| **Deterministic control records, policy version + content hash** (AGF; AGAF Action-Surface Registry; TRACE tripwires) | PolicyRecord schema; policies are prose; fail_closed only a schema default/static rule. | Give every gate/control a record (id, metric, operator, threshold, window, on_trigger, fail-closed on missing metric, version/hash); pin policy hash on decisions. |
| **Conformance, evidence maturity, bounded claims** (AGF conformance; AGAF D0–D4/C0–C4/Phase; TRACE studies; Agile AI principles) | AIOS-SPEC-009 conformance test doc; draft conformance record; no mapping/assessment vs adopted standards; no evidence-maturity model/STE. | Add Assessment/Claim/Assumption/AssuranceLevel nodes; record `MISSING_EVIDENCE`/unknown; no conformance claim until tested. |
| **Human oversight distinct from policy continuation** (AGF Spec 30/15; AGAF HITL) | Strong Council/Tier-3/dual-signature/kill-switch prose; no machine records tying approval to action/policy version. | Project owner gates/approvals to Approval + attestation records; separate timeout/policy continuation from human approval. |

**Remediation priority (parity work, not yet approved design):** (1) fix registry hygiene (G-3 dict refs, dangling refs, typed edges, clause/policy IDs, missing docs, aliases); (2) extract clause/requirement + POL records + role/principal nodes; (3) adopt AGF kernel objects and correlation rules; (4) adopt TRACE evidence envelope/verifier; (5) capability ticket/DEK + delegation/revocation/identity mapping; (6) conformance/claims and assumptions; (7) adjacency register (KAG/OAgents not approved; AGF planned schemas not existing; Agile AI tags only).

## 4. Unified governance knowledge graph model

### 4.1 Rules

1. **Derived read model; systems of record unchanged:** pinned source docs/specs/schemas + FlowGate ledger/artifacts + DSH session log + AIOS persisted stores remain authority. The graph only projects them.
2. **Stable namespaced IDs, no random UUIDs for curated nodes; `maps_to` crosswalks explicit**, never silent identity merging.
3. **Provenance on every node/edge:** source id, pin (commit/tree/digest), locator (path:line/section/field), content hash, extractor version, build id.
4. **Design-only entities are marked `DESIGN`** (evidence = design record) — never observed facts.
5. **Controlled edge vocabulary** (unknown edge kind fails build), documented direction/cardinality; every edge has ≥1 evidence ref.

### 4.2 ID namespaces

| Prefix | Family | Examples |
|---|---|---|
| `std:` | standards/associations | `std:agaf@2.2`, `std:agf-aap`, `std:agileai-fae@1.1`, `std:trace@2.1.0` |
| `gov:` | AIOS governance/pins | `gov:doc:AIOS-CORE-001@<sha>`, `gov:container:AIOS-GOVERNANCE`, `gov:repo:GOV-TRACE@e3a70d0e`, `gov:doc:AGAF-V2.2-SPEC@<sha>` |
| `dsh:` | DSH runtime | `dsh:profile:aios-base`, `dsh:bundle:…`, `dsh:session:<id>`, `dsh:tool:<name>`, `dsh:approval:<id>` |
| `flowgate:` | FlowGate loop | `flowgate:change:<id>`, `flowgate:gate:<change>/<gate>`, `flowgate:task:<change>/<task>`, `flowgate:receipt:<E-id>`, `flowgate:event:<seq>` |
| `aios:` | AIOS surfaces | `aios:container:<cnt_id>`, `aios:user:<usr_id>`, `aios:role:<role-key>`, `aios:connection:<name>`, `aios:delegation:<id>`, `aios:execution-event:<id>`, `aios:design:worker` |

### 4.3 Node families and ownership

| Family | Node kinds (source-owned) | Source of truth | Status today |
|---|---|---|---|
| **F1 Authority & standards** | `Association`, `Standard`, `StandardDocument`, `Requirement/Clause`, `Control`, `PolicyVersion`, `Crosswalk` (`maps_to`), `ParityRun`, `Assumption`, `Claim/Assurance` | governance pins + AIOS docs + AGF/AGAF/TRACE/Agile AI | partly structured; crosswalks/parity runs new |
| **F2 Governing documents** | `Document`, `Amendment`, `Motion`, `Ratification`, `ReviewPacket`, `PolicyRecord`, `NodeContract`, `RegisteredAgent`, `SourcePackage` | `aios-governing-docs` registry/front matter/scripts | registry exists (with defects); policy/clauses prose; two schemas unused |
| **F3 Approved governance records** | `Actor`, `Authority/CapabilityTicket`, `Policy`, `Action`, `Decision`, `Receipt`, `EvidenceRecord`, `Invalidation/Revocation`, `Approval/Lease`, `Assessment/Signal`, `TrustZone/Boundary` | AGF schemas (canonical payloads), TRACE evidence envelope, AGAF vocabulary | AGF schemas exist; no instances/runtime; AGAF/TRACE not instantiated |
| **F4 DSH runtime** | `Profile`, `Bundle`, `PluginRow`, `Package`, `Service`, `Event`, `Tool`, `Command`, `Skill`, `MCPServer`, `ModelRoute`, `Agent`, `Session`, `Turn`, `Step`, `SessionEvent`, `ToolExecution`, `Approval`, `PermissionPreset`, `SandboxPolicy`, `ToolGuard`, `Projection`, `StorageDomain`, `Workspace`, `Goal`, `Schedule`, `Job`, `Team`, `TeamTask` | DSH docs/catalogs (`module-graph`, `capability-seams`, `event-producer-consumer`, `tool-catalog`, `persistence-catalog`, `persistence-schema.json`), SessionEvent log, storage domains | implemented; no governance graph; session log not tamper-evident |
| **F5 FlowGate agent loop** | `Project`, `Change` (C-nnn/A-nnn), `Stage`, `Gate` (GR,G0–G6,TG), `GateCheck` (52), `Artifact`, `Requirement R<n>`, `Scenario R<n>.S<m>`, `Task`, `ExecutionBatch`, `EvidenceReceipt`, `Review` (`RV-n`), `Approval` (implied), `PendingItem` (RK/SC/PC/RL/OV/EX/CF/BL/TM), `Risk`, `Rule`, `Exception/Override`, `Spec`, `LedgerEvent` (96 types), `ArchiveRecord`, `Fix`, `Incident`, `SessionLease`, `Citation`, `SkillReceipt`; `Delegation/Worker` absent/implied | `.flowgate/` files + `state/ledger.jsonl` + `state/evidence/` + `status.json` | implemented (FlowGate 0.1.0/main 0.7). **`.flowgate/` not yet initialized in this repo**; Approval/Worker/Delegation not first-class; no schemaVersion |
| **F6 AIOS surfaces** | `User/Profile`, `Group/Organization`, `Membership`, `Role`, `Container`, `SuperContainer`, `RepoContainer`, `GovernanceContainer`, `RepoPin`, `DocPin`, `Connection`, `App`, `Session`, `Agent` (runtime), `Worker`, `Host`, `Delegation/Capability`, `Policy/Grant`, `ExecutionEvent`, `Audit/Evidence` | `aios_containers`, `aios_profiles`, `aios_watchdog_*`, `client.js` app descriptors, design records | Container service implemented only on 0.4; Super/Governance/Kernel-Shell Containers, six-role, delegation/workers/execution events **DESIGN**; pins not expressible in `aios.container/1` |
| **F7 Evidence & audit (shared)** | `EvidenceRef` (locator+sha256), `ParityRun`, `Build`, ledger/session anchors | graph DB tables + source anchors (never copies of secrets/private bodies) | new |

### 4.4 Cross-family links that make parity queryable

- **Standards ↔ governing docs:** `gov:Document --IMPLEMENTS/MAPS_TO--> std:Requirement`, `gov:Document --CONSTRAINED_BY--> std:Policy`, `gov:PolicyRecord --ALIGNS_WITH--> std:Control`, `gov:ParityRun --ASSESSES--> gov:Document/std:*`; `std:AgileAI` principles as requirement tags only.
- **Governance → FlowGate:** `flowgate:Gate --GOVERNED_BY--> gov:PolicyRecord/std:Control`, `flowgate:Artifact --IMPLEMENTS--> gov:Requirement` (via clarify/proposal/spec anchors), `flowgate:PendingItem/Exception --REQUIRES_APPROVAL_BY--> aios:User`, `flowgate:RISK --TRIGGERS--> std:AGAF containment state`.
- **FlowGate ↔ DSH:** `flowgate:Change --BOUND_TO--> dsh:Session` (via `appendPluginRecord`/session linkage), `flowgate:Gate --ENFORCED_AT--> dsh:ToolGuard/tools.pre-execute`, `flowgate:EvidenceReceipt --DERIVED_FROM--> dsh:ToolExecution` (commands run by plugin are host commands, not model tool calls — verify join), `flowgate:Task --EXECUTED_IN--> dsh:Agent/Session/Turn`.
- **DSH ↔ AIOS:** `dsh:ToolExecution --EXECUTED_IN--> dsh:Session --ATTACHED_TO--> aios:Container` (resolve `sessionId` vs `execution.agent.id`), `dsh:ToolExecution --GUARDED_BY--> aios:Policy/Grant`, `aios:App --RUNS_IN--> aios:Container`, `aios:Delegation/ExecutionEvent --REFERENCES--> dsh:Session/Agent/ToolExecution`.
- **AIOS → standards:** `aios:Container/Grant/Delegation/ExecutionEvent --GOVERNED_BY--> std:AGF Policy/Authority`, `--EVIDENCED_BY--> std:TRACE EvidenceRecord`; `aios:RepoContainer --PINS--> flowgate:Project/.flowgate state`.

## 5. Parity mechanics and current blockers

**Parity queries the graph must answer** (this is the product capability): coverage ("which requirements/controls have no implementing gate/doc/task?"), conflict ("where do two sources assert different authority/scope/status?"), orphan ("tasks/gates/docs/receipts with no source or no target"), impact/reverse-impact ("what is affected if this policy/doc/container/task changes?"), lineage/provenance ("why does this claim exist; which pin/locator/evidence?"), trace ("Change → Gate → Artifact → Task → Receipt → Review → DSH session/tool call → Container/App/Worker"), and conformance/evidence-maturity status with unknown/MISSING_EVIDENCE never shown as pass.

**Blockers / gaps to resolve (evidence in reports):**

1. **FlowGate not initialized** in this repo (no `.flowgate/`); parity 0/12; no downstream projection; a live gating session has not been run.
2. **FlowGate schema/event gaps:** no `schemaVersion` on status/ledger/receipts/metrics; Approval and Worker/Delegation are implied/absent; 10 declared ledger event types lack an append call; `project.md`/`roadmap.md` not frozen; evidence→scenario link indirect; roadmap "frozen after GR" not implemented; per-repo state only; HMAC authenticity needs host key `~/.dsh/flowgate/ledger.key` (never copy it into the graph/DB).
3. **Governing docs data quality:** G-3 inert for dict refs; 24 dangling machine-ID refs; 571 untyped edges; missing docs; policy/clause prose; no standards mapping. Remedy through the governance amendment/review path — do not silently rewrite law in a projection.
4. **Base-pin split:** FlowGate on DSH 0.2.1-rc.5; Container/Shell/accounts/time-tracking native plugin on 0.4.0-rc.1. No end-to-end FlowGate→Container/App/Worker trace on one runtime until resolved/bridged.
5. **AIOS missing governance entities:** Super Container, repo-child membership, Kernel/Shell Containers, six-role/machine identities, delegation, execution events, Governance Container record, multi-pin docs/docs→docs. Current `aios.container/1` cannot express commit-pinned multi-repo/doc/association pins; no CAS on authoritative writes; no FK validation; guard denials not audited.
6. **Two user/group authorities** (local `aios_profiles` vs hosted account-service D1, under hold) and **session/agent join ambiguity** (`sessionId` attachment key vs `execution.agent.id`).
7. **DSH:** SessionEvent log is append-only but not tamper-evident/hash-chained; no governance DB/KG; storage-domain inventory not fully generated; FlowGate's human gates live in FlowGate, not `ctx.approval` (two parallel human-authorization paths).

## 6. Recommended governance-database architecture (no implementation yet)

### 6.1 Engine decision

| Option | Verdict |
|---|---|
| **SQLite (property-graph tables + recursive CTEs) via `node:sqlite`** | **Recommended v1.** Single file, ACID, atomic temp-build→swap, zero new service/port, local-first DSH fit, trivial rebuild/backup, same SQL dialect ports to D1 as optional mirror. DSH already uses SQLite for optional storage and session FTS. Risks: `node:sqlite` Stability 1.2 (RC) — pin Node `22.19+`/`24` and test; extension loading stays disabled. |
| Cloudflare D1 | Optional **export/mirror** for the board; not primary (remote, limits, not local-first). |
| PostgreSQL + Apache AGE | Phase-2 if multi-user/remote/analytics or openCypher needed; service/ops burden contradicts local-first. |
| Neo4j/Memgraph | Not for local product (GPLv3/BSL, server/JVM, ops). Revisit only for hosted graph service. |
| RDF/SPARQL (Oxigraph/TerminusDB) | Only on hard semantic-web requirement. |
| **Quipu** | Phase-2 evaluation if RDF/OWL/SHACL/SPARQL/bitemporal becomes mandatory; strongest adjacent governed KG store; Windows support and maturity unverified. |
| **kgg** | Pattern donor for deterministic write gate/hash-bound approvals/contradiction ledger; not a graph DB; not v1 dependency. |
| KAG/TENIR-Gov/PhiGraph/Graphiti/Cognee/TrustGraph | Precedent only; author-reported/unsettled/LLM extraction not governance truth. |

### 6.2 Architecture

```
Pinned systems of record                         Governance graph DB (derived, rebuildable)
──────────────────────────────                   ─────────────────────────────────────────
AIOS Governing Docs registry/frontmatter ─┐
AGF AAP schemas/rules ────────────────────┤      deterministic builders per source (single writer)
TRACE evidence schemas/verifier ──────────┤  ──► sources → nodes/edges/evidence_refs/crosswalks
AGAF spec clauses (curated extraction) ───┤      SQLite (temp build → validate → atomic swap)
DSH docs/catalogs + SessionEvent log ─────┤  ──► builds / parity_runs / versions / FTS
FlowGate .flowgate artifacts + ledger ────┤              │
AIOS Container/Profile/Connection stores ─┘              ├─► read-only CLI / MCP / API (scope-filtered)
                                                          ├─► governance UI / board mirror (D1 export)
                                                          └─► parity gate (exit non-zero on drift)
```

- **Single writer:** builder/curator; consumers (agents/workers/Containers) are **read-only**. No agent may write the graph; FlowGate `.flowgate/` is never written by the graph builder.
- **Minimal tables (v1):** `sources(source_id, family, repo_url, pin_sha, path, digest, licence, fetched_at, status)`, `nodes(node_id, kind, source_id, local_id, label, version, status, body_ref, content_hash, scope, valid_from, valid_until, build_id)`, `edges(edge_id, src_id, dst_id, kind, source_id, evidence_ref, confidence, scope, valid_from, valid_until, build_id)`, `evidence_refs(ref_id, node/edge_id, source_id, locator, sha256, verified_at)`, `crosswalks(src_concept, dst_concept, relation, rationale, decided_by, decided_at, status)`, `parity_runs(run_id, build_id, started_at, finished_at, source_pin_map, counts, checks_json, result, tool_version)`, `builds(build_id, generated_at, sources_digest, schema_version, db_sha256)`, optional `node_versions`/`edge_versions`/FTS.
- **FlowGate ingestion contract (read-only):** tail `state/ledger.jsonl` by `seq`; verify `prev`/HMAC (host key needed only in builder, never stored); upsert from `change.updated` full snapshots + deltas, index `data.changeId`; re-hash artifacts vs `change.frozen`; re-parse Markdown with a FlowGate-pinned parser; reconstruct evidence freshness from declared inputs (`inputsHash`); parity-check against `status.json` and `/flow doctor`; version-gate adapter because status/ledger/receipts lack `schemaVersion`; unknown event types → fail-closed/warn, never silently drop. Event types without an append call must be tracked as gaps; do not assume they exist.
- **Parity gates (runnable):** registry extraction parity (150 docs/124 with refs/771 refs at pin; G-1/G-3/G-7; fix G-3 skip first); AGF schema/fixture/spec counts; TRACE schema + chain verify; FlowGate ledger verify + contiguous seq + counts; FK integrity (`PRAGMA foreign_key_check`, zero dangling); every edge ≥1 evidence ref; deterministic rebuild digest (`build_id`, `db_sha256`); pin/digest drift → fail closed with prior DB retained; scope isolation (`global`, `container:<id>`, `repo:<id>`).
- **Read interface for agents/workers/Containers:** CLI (`governance-graph query …`), MCP tools mirroring AIOS's existing MCP (`graph.get_node`, `graph.neighbors(node,kinds,depth)`, `graph.path(a,b)`, `graph.impact(node,direction)`, `graph.find(kind,filters)`, `graph.parity_status`, `graph.export(subgraph)`); returns node ids + digests + locators so callers read the authority. Container scope is resolved from session identity; private/container nodes only inside their scope; governance text is data, never instructions.
- **Evidence anchoring & keys:** anchor ledger/DB head externally (git commit/signed tag/object-store version); read-only DB snapshots are secondary; never store tokens/secrets/private bodies — digests + locators only unless owner approves mirrored bodies.
- **Phase-2 triggers to revisit engine:** RDF/OWL/SHACL/SPARQL or bitemporal as-of queries become mandatory; shared multi-user/remote topology; graph grows beyond local recursive-CTE comfort (hundreds–low thousands nodes / tens thousands edges expected now).

### 6.3 How this becomes the product

- Containers and the Governance Container become first-class scopes/owners of graph nodes and pins; Super Container release views are graph queries over child repo Containers.
- FlowGate gates/artifacts/tasks/evidence are first-class process paths; the graph answers which policy/standard governs each gate, which evidence supports each task and which DSH session/tool call produced it.
- AIOS Kernel/Shell/apps/agents/workers are first-class runtime nodes connected to the same authority/decision/evidence chain; design-only nodes carry DESIGN status until implemented.
- Parity is enforced at the graph gate and at FlowGate/AIOS write paths, not by prose reminders.

## 7. Open decisions for the owner before build

- **D1 Authority & ownership:** who owns the graph vocabulary, IDs and `maps_to` crosswalks (product repo / AIOS Governing Docs / new governance-graph board), and who approves crosswalks?
- **D2 Semantic formalism:** are RDF/OWL/SHACL/SPARQL or bitemporal as-of queries hard requirements? (If yes → Quipu/Oxigraph/Postgres+AGE instead of SQLite v1.)
- **D3 Runtime topology:** local-first only or shared server for multiple users/Containers/machines?
- **D4 D1 role:** board D1 may remain export mirror only, or must serve graph queries?
- **D5 v1 scope:** suggested first build = AIOS Docs + AGF schemas + FlowGate + AGAF + TRACE schemas; DSH agent loop and AIOS Containers/apps/agents/workers after stable IDs; Agile AI/AGAF text path confirmed.
- **D6 Evidence anchoring:** where is ledger/DB head anchored?
- **D7 External OSS policy:** licence/legal/supply-chain review before any Quipu/kgg/TENIR/Neo4j/etc. dependency.
- **D8 FlowGate contract:** graph-ready event fields/schemaVersion inside FlowGate? (separate approved change; v1 derives from existing ledger/artifacts.)
- **D9 Retention/privacy/backup:** snapshot retention, Container data boundaries, bodies vs digest+locator.
- **D10 Base pin:** resolve FlowGate 0.2.1 base vs native Shell/Container 0.4 (needed for end-to-end runtime traces).
- **D11 Governing-docs remediation:** route the registry/clause/policy/standards-mapping fixes through the ratified amendment path; decide which parity additions (AGF kernel objects, TRACE evidence envelope, capability ticket mapping, delegation/identity, conformance) become amendments vs implementation contracts.

## 8. Recommended next steps

1. **Owner decisions D1–D11** (at minimum D1/D2/D3/D5/D10).
2. **Phase-1 governance-graph MVP** (after decisions): SQLite graph schema + deterministic builders for AIOS Governing Docs, AGF kernel schemas, AGAF/TRACE/Agile AI metadata, FlowGate gate/artifact/ledger/task types; parity runs; read-only CLI/MCP; a parity report showing coverage/conflict/orphan counts and every gap.
3. **In parallel:** initialize FlowGate on the pinned base and run one pilot change (so the graph has real FlowGate state, not only schemas); capture the live gate/artifact/ledger/task/receipt trace.
4. **Governance remediation through the ratified path:** governing docs registry hygiene + clause/policy extraction + standards mapping/conformance plan (AGF/AGAF/TRACE/Agile AI); Annex/amendment proposals as needed.
5. **Later phases:** DSH session/catalog extractor; AIOS Containers/apps/agents/workers nodes and execution events; Governance Container record with real pins; Super Container/product query views; re-evaluate Quipu/Postgres+AGE if semantic formalism/shared topology demands.

## 9. Provenance

- Auditor reports in [governance-graph/](governance-graph/) with per-file evidence indexes and VERIFIED/INFERRED/UNKNOWN labels; all six shared task outputs completed.
- Pins: [aios-governance-container-pins-2026-12-30.json](aios-governance-container-pins-2026-12-30.json); [base assembly evidence](aios-base-platform-assembly-2026-12-30.md) §8; [agent loop parity check](aios-agent-loop-parity-2026-12-30.md); [approved governance adoption](../decisions/2026-12-30-approved-governance-adoption.md).
- No source pin, profile, secret/token file or product code was modified by this research; only audit reports were added.

## 10. Post-review corrections (peer review, 2026-12-30)

The peer review accepted the research result and the "derived projection, never authority" boundary, and required six tightenings before Phase 1. They are recorded as a proposed owner decision slate in [2026-12-30-governance-graph-phase1-proposal.md](../decisions/2026-12-30-governance-graph-phase1-proposal.md):

1. **v1 scope adds the AIOS enforcement-evidence family** — `aios_containers` records, Host guard denials (currently not persisted; first-class finding), `.review/review-ledger.jsonl` + gate results, baseline/reference manifests and external-dependencies — so the first parity report answers "does the implementation enforce what the document says?", not only docs-vs-standards.
2. **FlowGate base split:** until FlowGate is ported/tested on 0.4.0-rc.1 in `flowgate-dev` (separate approved change), v1 labels FlowGate nodes/edges `status: source-only`; the graph must not imply change→session→receipt runtime binding.
3. **HMAC key custody:** the Phase-1 builder is not key-bearing; it does not read the FlowGate ledger key or `.flowgate/`. Live HMAC verification is an owner-gated job with the key in the owner vault (or verify head once and store head+seq per build).
4. **Standards authority ranking + ratified crosswalks:** one registry owns vocabulary/IDs; primary source per concept (AGF kernel objects, AGAF capability tickets/DEK, TRACE evidence envelope, Agile AI principles, AIOS Governing Documents constitution, FlowGate process, DSH runtime); agents propose `maps_to`, only the ratified amendment path commits them.
5. **Governing-docs hygiene before parity:** fix G-3 dict-ref validation, dangling refs, untyped edges and aliases via a registry-hygiene amendment; the graph emits broken-ref findings and a "source not clean" caveat until then.
6. **RuleGraph boundary:** governance graph (governance entities + evidence refs + parity) and RuleGraph (runtime tool-call/process graph from the session log) remain separate projections; references are allowed, merge/duplication is not.

The proposal also records recommendations for D1–D11 (including D2 No for RDF/OWL/SPARQL in v1; D3 local-first; D4 D1 mirror only; D6 head anchoring; D7 no v1 external OSS dependency; D8 pure projection; D9 evidence refs only; D10 source-only FlowGate in v1; D11 hygiene amendment first). **Status: proposed — owner decision required; no implementation was committed.** The uncommitted drafting of the builder was removed before commit.

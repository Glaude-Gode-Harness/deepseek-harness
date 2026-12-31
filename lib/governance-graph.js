/**
 * Governance knowledge graph — derived, rebuildable read model (Phase 1).
 *
 * Approved decisions D1-D11 (Watchdog UPD-2026-12-30-P22-03):
 *  - derived, rebuildable, read-mostly SQLite property-graph projection; never authority
 *  - enforcement-evidence-inclusive v1 scope; FlowGate source-only; container-loop nodes DESIGN
 *  - single-writer builder; no key handling; read-only consumers; no secrets/private bodies
 *  - crosswalks empty until ratified; governing-docs defects reported, never rewritten
 *
 * Systems of record remain the pinned source repositories/documents, FlowGate's
 * ledger/artifacts, DSH session log and AIOS stores. This module only projects them.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { verifyArtifacts } from './container-artifact.js'

export const GRAPH_SCHEMA_VERSION = 'aios.governance-graph/1'
export const GRAPH_TOOL_VERSION = '0.1.0'
const MODULE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_SETTINGS = 'settings/governance-graph.json'
const STATUSES = ['VERIFIED', 'UNVERIFIED', 'PLANNED', 'DESIGN', 'source-only']

const sha256 = (value) => createHash('sha256').update(value).digest('hex')
const md5 = (value) => createHash('md5').update(value).digest('hex')
const sortJson = (value) => Array.isArray(value) ? value.map(sortJson) : (value && typeof value === 'object') ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, sortJson(value[k])])) : value
const stableJson = (value) => JSON.stringify(sortJson(value))
const short = (value, n = 12) => String(value).slice(0, n)
const nowIso = () => new Date().toISOString()
const posix = (p) => p.split(path.sep).join('/')
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const readText = (file) => fs.readFileSync(file, 'utf8')
const asArray = (value) => (Array.isArray(value) ? value : [])

function walkFiles(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walkFiles(full, predicate, out)
    else if (predicate(full)) out.push(full)
  }
  return out
}

function firstHeading(text, fallback) {
  const match = String(text || '').match(/^\s*#\s+(.+?)\s*$/m)
  return match ? match[1].trim() : fallback
}

function gitHead(dir) {
  return execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
}

function nodeVersionOk() {
  const [major, minor] = process.versions.node.split('.').map(Number)
  return major > 24 || (major === 24) || (major === 22 && minor >= 19)
}

export function openGraph(dbPath) {
  return new DatabaseSync(dbPath, { readOnly: true })
}

function closeQuietly(db) {
  try { db.close() } catch { /* ignore */ }
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

export function buildGovernanceGraph(options = {}) {
  const repoRoot = options.repoRoot || MODULE_ROOT
  const settingsPath = options.settingsPath || path.join(repoRoot, DEFAULT_SETTINGS)
  const settings = readJson(settingsPath)
  const pinsPath = options.pinsPath || path.join(repoRoot, settings.pins || 'docs/audits/aios-governance-container-pins-2026-12-30.json')
  const pins = readJson(pinsPath)
  const sourcesRoot = options.sourcesRoot || process.env.AIOS_GOVERNANCE_SOURCES
  if (!sourcesRoot) throw new Error('sourcesRoot is required (pass --sources <pinned-refs-dir> or set AIOS_GOVERNANCE_SOURCES)')
  const flowgateRoot = options.flowgateRoot || process.env.AIOS_FLOWGATE_SOURCE || null
  const flowgateStateDir = options.flowgateStateDir || process.env.AIOS_FLOWGATE_STATE || path.join(repoRoot, settings.flowgateState || '.flowgate')
  let storagesRoot = options.storagesRoot || process.env.AIOS_DSH_STORAGES || null
  if (!storagesRoot && process.env.DSH_HOME) storagesRoot = path.join(process.env.DSH_HOME, 'storages')
  const containerArtifactsFile = options.containerArtifactsFile || process.env.AIOS_CONTAINER_ARTIFACTS || (storagesRoot ? path.join(path.dirname(storagesRoot), settings.containerArtifacts || 'aios/container-artifacts.jsonl') : null)
  const dbPath = options.dbPath
  if (!dbPath) throw new Error('dbPath is required')
  const verifyPins = options.verifyPins !== false
  const startedAt = nowIso()

  const errors = []
  const gaps = []
  const extraChecks = []
  const nodes = new Map()
  const edges = new Map()
  const refs = new Map()
  const sources = new Map()
  const counts = {}

  if (!nodeVersionOk()) errors.push(`Node ${process.versions.node} is below the pinned >=22.19.0 engine requirement for node:sqlite`)

  const addSource = (row) => {
    if (!sources.has(row.source_id)) sources.set(row.source_id, { family: 'unknown', repo_url: null, pin: null, tree: null, path: null, digest: null, license: null, fetched_at: startedAt, status: 'pinned', ...row })
  }
  const addNode = (node) => {
    if (!node.node_id) throw new Error('node without node_id')
    if (nodes.has(node.node_id)) { errors.push(`duplicate node_id ${node.node_id}`); return }
    const status = node.status || 'VERIFIED'
    if (!STATUSES.includes(status)) errors.push(`node ${node.node_id} has invalid status ${status}`)
    nodes.set(node.node_id, {
      kind: 'Node', source_id: 'GOV-PIN-MANIFEST', local_id: node.node_id, label: node.node_id,
      version: null, status, body_ref: null, content_hash: null, scope: 'global', evidence_ref: null, attrs: null, ...node,
    })
  }
  const addEdge = (edge) => {
    const edgeId = edge.edge_id || `e:${sha256(`${edge.src_id}|${edge.kind}|${edge.dst_id}|${edge.evidence_ref || ''}`).slice(0, 24)}`
    if (edges.has(edgeId)) return
    if (!nodes.has(edge.src_id) || !nodes.has(edge.dst_id)) { errors.push(`edge endpoints missing: ${edge.src_id} -> ${edge.dst_id}`); return }
    edges.set(edgeId, { edge_id: edgeId, kind: 'references', source_id: nodes.get(edge.src_id).source_id, evidence_ref: edge.evidence_ref || 'unknown', confidence: 'verified', scope: 'global', ...edge })
  }
  const addRef = (entityId, entityType, sourceId, locator, digest) => {
    const refId = `ev:${sha256(`${entityId}|${locator}`).slice(0, 24)}`
    if (!refs.has(refId)) refs.set(refId, { ref_id: refId, entity_id: entityId, entity_type: entityType, source_id: sourceId, locator, sha256: digest || null, verified_at: startedAt })
  }
  const gap = (id, detail) => { gaps.push({ id, kind: 'gap', status: 'gap', detail }) }

  // --- sources, standards, associations, pins ------------------------------
  const pinsSourceDigest = sha256(readText(pinsPath))
  addSource({ source_id: 'GOV-PIN-MANIFEST', family: 'pin-manifest', path: posix(path.relative(repoRoot, pinsPath)), digest: pinsSourceDigest, status: 'pinned' })
  const repoById = new Map(asArray(pins.repos).map((r) => [r.id, r]))
  const assocById = new Map(asArray(pins.associations).map((a) => [a.id, a]))
  const repoDirs = {
    'GOV-AIOS-GOVERNING-DOCS': path.join(sourcesRoot, 'governance', 'aios-governing-docs'),
    'GOV-AGF-STANDARDS': path.join(sourcesRoot, 'governance', 'agf-standards'),
    'GOV-TRACE': path.join(sourcesRoot, 'governance', 'trace'),
  }
  const familyByRepo = {
    'GOV-AIOS-GOVERNING-DOCS': 'governing-documents',
    'GOV-AGF-STANDARDS': 'standards-specification',
    'GOV-TRACE': 'standards-evidence-schema',
    'GOV-INTERNAL-AI-OS-GOVERNANCE': 'related-governance',
  }
  for (const [id, dir] of Object.entries(repoDirs)) {
    const pin = repoById.get(id)
    if (!pin) { errors.push(`pin manifest missing repo ${id}`); continue }
    addSource({ source_id: id, family: familyByRepo[id] || 'governance-source', repo_url: pin.repo, pin: pin.commit, tree: pin.tree, path: posix(path.relative(sourcesRoot, dir)), status: 'pinned' })
    if (!fs.existsSync(dir)) { errors.push(`pinned source directory missing for ${id}: ${dir}`); continue }
    if (verifyPins) {
      let head
      try { head = gitHead(dir) } catch (error) { errors.push(`cannot read git HEAD for ${id}: ${error.message}`); continue }
      if (head !== pin.commit) errors.push(`pin drift ${id}: expected ${pin.commit}, found ${head}`)
    }
  }
  for (const assocId of ['ASSOC-AGAF', 'ASSOC-AGILE-AI-FOUNDATION']) if (!assocById.has(assocId)) errors.push(`pin manifest missing association ${assocId}`)
  addSource({ source_id: 'GOV-AGAF', family: 'standard-document', pin: '10.5281/zenodo.19200231', path: 'governance/agaf', status: 'pinned' })
  addSource({ source_id: 'GOV-AGILE-AI', family: 'standard-web', pin: 'AAF-FAE-1.1-2026', path: 'https://agileai.foundation/standards/current/', status: 'pinned' })
  addSource({ source_id: 'GOV-INTERNAL-AI-OS-GOVERNANCE', family: 'related-governance-repo', repo_url: repoById.get('GOV-INTERNAL-AI-OS-GOVERNANCE')?.repo || null, pin: repoById.get('GOV-INTERNAL-AI-OS-GOVERNANCE')?.commit || null, status: 'pinned' })
  addSource({ source_id: 'AIOS-ENFORCEMENT', family: 'enforcement-evidence', path: 'workspace/.review; research/aios-plugin-distribution; DSH storages (aios_containers)', status: 'working-tree' })
  addSource({ source_id: 'AIOS-DECISIONS', family: 'owner-decisions', path: 'docs/decisions', status: 'working-tree' })

  if (flowgateRoot) {
    const fgPin = pins.relatedSourcePins?.flowgate
    if (!fgPin) errors.push('pin manifest missing relatedSourcePins.flowgate')
    else {
      addSource({ source_id: 'FLOWGATE', family: 'flowgate-source', repo_url: fgPin.repo, pin: fgPin.commit, path: posix(path.relative(sourcesRoot, flowgateRoot)), status: 'pinned' })
      if (!fs.existsSync(flowgateRoot)) errors.push(`FlowGate source directory missing: ${flowgateRoot}`)
      else if (verifyPins) {
        let head
        try { head = gitHead(flowgateRoot) } catch (error) { errors.push(`cannot read FlowGate git HEAD: ${error.message}`) }
        if (head && head !== fgPin.commit) errors.push(`pin drift FLOWGATE: expected ${fgPin.commit}, found ${head}`)
      }
    }
  }

  const standardDefs = [
    { id: `std:aios-governing-docs@${short(repoById.get('GOV-AIOS-GOVERNING-DOCS')?.commit || 'unknown')}`, label: 'AIOS Governing Documents', source: 'GOV-AIOS-GOVERNING-DOCS', assoc: 'ASSOC-AIOS-GOVERNING-DOCS', repoId: 'GOV-AIOS-GOVERNING-DOCS', pin: repoById.get('GOV-AIOS-GOVERNING-DOCS')?.commit, primaryFor: ['constitution', 'amendment_ratification', 'internal_policy', 'ratified_vocabulary_and_crosswalks'] },
    { id: `std:agf-aap@${short(repoById.get('GOV-AGF-STANDARDS')?.commit || 'unknown')}`, label: 'Agent Governance Foundation — Agent Authorization Protocol (AAP)', source: 'GOV-AGF-STANDARDS', assoc: 'ASSOC-AGENT-GOVERNANCE-FOUNDATION', repoId: 'GOV-AGF-STANDARDS', pin: repoById.get('GOV-AGF-STANDARDS')?.commit, primaryFor: ['Actor', 'Authority', 'Action', 'Decision', 'Receipt', 'Invalidation', 'PolicyVersion', 'correlation_rules'] },
    { id: `std:trace@${short(repoById.get('GOV-TRACE')?.commit || 'unknown')}`, label: 'TRACE — runtime governance, containment and evidence', source: 'GOV-TRACE', assoc: 'ASSOC-TRACE', repoId: 'GOV-TRACE', pin: repoById.get('GOV-TRACE')?.commit, primaryFor: ['EvidenceRecord', 'evidence_envelope', 'chain_seal', 'offline_verifier', 'tripwire_control'] },
    { id: 'std:agaf@2.2', label: 'AGAF v2.2 — Governance-as-Substrate Control Plane', source: 'GOV-AGAF', assoc: 'ASSOC-AGAF', repoId: null, pin: '10.5281/zenodo.19200231', primaryFor: ['CapabilityTicket', 'DeterministicEnforcementKernel', 'WorkOrder', 'ContainmentState', 'ActionSurfaceRegistry'] },
    { id: 'std:agileai-fae@1.1', label: 'Agile AI Foundation — Agile AI Functional Elements v1.1', source: 'GOV-AGILE-AI', assoc: 'ASSOC-AGILE-AI-FOUNDATION', repoId: null, pin: 'AAF-FAE-1.1-2026', primaryFor: ['principles'] },
  ]
  if (flowgateRoot && pins.relatedSourcePins?.flowgate) standardDefs.push({ id: `std:flowgate@${short(pins.relatedSourcePins.flowgate.commit)}`, label: 'FlowGate — hard-constraint development process gate (source-only)', source: 'FLOWGATE', assoc: null, repoId: null, pin: pins.relatedSourcePins.flowgate.commit, primaryFor: ['process_gates', 'task_cards', 'artifacts', 'evidence_receipts', 'process_ledger'] })
  const standardIdByAssoc = new Map(standardDefs.filter((s) => s.assoc).map((s) => [s.assoc, s.id]))
  const standardIdBySource = new Map(standardDefs.map((s) => [s.source, s.id]))
  const standardByRepoId = new Map(standardDefs.filter((s) => s.repoId).map((s) => [s.repoId, s.id]))
  for (const s of standardDefs) {
    addNode({ node_id: s.id, kind: 'Standard', source_id: s.source, local_id: s.id, label: s.label, version: s.pin || null, status: 'VERIFIED', evidence_ref: 'docs/audits/aios-governance-container-pins-2026-12-30.json', attrs: { primaryFor: s.primaryFor || [] } })
    addRef(s.id, 'node', s.source, `docs/audits/aios-governance-container-pins-2026-12-30.json#${s.id}`, null)
  }

  const containerId = 'gov:container:AIOS-GOVERNANCE'
  addNode({ node_id: containerId, kind: 'GovernanceContainer', source_id: 'GOV-PIN-MANIFEST', local_id: 'AIOS-GOVERNANCE', label: 'AIOS Governance', status: 'DESIGN', evidence_ref: 'docs/audits/aios-governance-container-pins-2026-12-30.json#container', attrs: { note: 'Manifest-declared; live aios.container/1 record not yet expressible', declaredStatus: 'declared-not-written' } })
  addRef(containerId, 'node', 'GOV-PIN-MANIFEST', 'docs/audits/aios-governance-container-pins-2026-12-30.json#container', null)
  for (const assoc of asArray(pins.associations)) {
    const assocNode = `gov:association:${assoc.id}`
    addNode({ node_id: assocNode, kind: 'Association', source_id: 'GOV-PIN-MANIFEST', local_id: assoc.id, label: assoc.name, status: 'VERIFIED', evidence_ref: `docs/audits/aios-governance-container-pins-2026-12-30.json#associations/${assoc.id}`, attrs: { url: assoc.url || null, kind: assoc.kind || null } })
    addEdge({ src_id: containerId, dst_id: assocNode, kind: 'HAS_ASSOCIATION', source_id: 'GOV-PIN-MANIFEST', evidence_ref: `docs/audits/aios-governance-container-pins-2026-12-30.json#associations/${assoc.id}` })
    const std = standardIdByAssoc.get(assoc.id)
    if (std) addEdge({ src_id: assocNode, dst_id: std, kind: 'REPRESENTS', source_id: 'GOV-PIN-MANIFEST', evidence_ref: `docs/audits/aios-governance-container-pins-2026-12-30.json#associations/${assoc.id}` })
  }
  for (const repo of asArray(pins.repos)) {
    const repoNode = `gov:repo:${repo.id}@${repo.commit}`
    addNode({ node_id: repoNode, kind: 'RepoPin', source_id: 'GOV-PIN-MANIFEST', local_id: `${repo.id}@${repo.commit}`, label: `${repo.id} @ ${short(repo.commit)}`, version: repo.commit, status: 'VERIFIED', evidence_ref: `docs/audits/aios-governance-container-pins-2026-12-30.json#repos/${repo.id}`, attrs: { repo: repo.repo, commit: repo.commit, tree: repo.tree || null, license: repo.license || null, role: repo.role || null } })
    addEdge({ src_id: containerId, dst_id: repoNode, kind: 'PINS_REPO', source_id: 'GOV-PIN-MANIFEST', evidence_ref: `docs/audits/aios-governance-container-pins-2026-12-30.json#repos/${repo.id}` })
    const std = standardByRepoId.get(repo.id)
    if (std) addEdge({ src_id: std, dst_id: repoNode, kind: 'SOURCE_REPO', source_id: 'GOV-PIN-MANIFEST', evidence_ref: `docs/audits/aios-governance-container-pins-2026-12-30.json#repos/${repo.id}` })
  }
  for (const docPin of asArray(pins.docsPins)) {
    const docNode = `gov:docpin:${docPin.id}@${short(docPin.sha256, 12)}`
    addNode({ node_id: docNode, kind: 'DocPin', source_id: 'GOV-PIN-MANIFEST', local_id: docPin.id, label: `${docPin.id} (${docPin.path || docPin.id})`, version: docPin.sha256 || null, status: 'VERIFIED', content_hash: docPin.sha256 || null, evidence_ref: `docs/audits/aios-governance-container-pins-2026-12-30.json#docsPins/${docPin.id}`, attrs: { path: docPin.path || null, bytes: docPin.bytes || null, source: docPin.source || null } })
    addEdge({ src_id: containerId, dst_id: docNode, kind: 'PINS_DOC', source_id: 'GOV-PIN-MANIFEST', evidence_ref: `docs/audits/aios-governance-container-pins-2026-12-30.json#docsPins/${docPin.id}` })
    const std = docPin.id?.startsWith('AGAF-') ? 'std:agaf@2.2' : docPin.id?.startsWith('GOV-GOVERNING-DOCS-') ? standardIdBySource.get('GOV-AIOS-GOVERNING-DOCS') : null
    if (std) addEdge({ src_id: docNode, dst_id: std, kind: 'SOURCE_DOC', source_id: 'GOV-PIN-MANIFEST', evidence_ref: `docs/audits/aios-governance-container-pins-2026-12-30.json#docsPins/${docPin.id}` })
  }

  // --- workspace + design-only container loop nodes ------------------------
  const workspaceId = 'aios:workspace:ai-os-desktop-2027'
  addNode({ node_id: workspaceId, kind: 'Workspace', source_id: 'AIOS-ENFORCEMENT', local_id: 'ai-os-desktop-2027', label: 'AI OS Desktop workspace (ai-os-desktop-2027)', status: 'VERIFIED', evidence_ref: 'package.json', attrs: { repo: 'ai-os-desktop-2027' } })
  addEdge({ src_id: containerId, dst_id: workspaceId, kind: 'GOVERNS', source_id: 'AIOS-ENFORCEMENT', evidence_ref: 'docs/decisions/2026-12-30-approved-governance-adoption.md' })
  const designDefs = [
    ['super-container', 'SuperContainer', 'Super Container — shipped product bundle', 'docs/decisions/2026-12-30-super-container-product-bundle.md'],
    ['host-container', 'HostContainer', 'Host Container — trusted runtime hosting reusable Workers', 'docs/decisions/2026-12-30-container-role-matrix-adopted.md'],
    ['worker', 'Worker', 'Reusable Worker identity (task-scoped delegation)', 'docs/decisions/2026-12-30-container-role-matrix-adopted.md'],
    ['delegation', 'Delegation', 'Task-scoped delegation / capability (targets, expiry, budget, revocation)', 'docs/decisions/2026-12-30-container-role-matrix-adopted.md'],
    ['execution-event', 'ExecutionEvent', 'Execution event ledger (authorizing human, Host, Agent, Worker, Container, task, target, policy revision, outcome, reason, usage)', 'docs/decisions/2026-12-30-container-role-matrix-adopted.md'],
    ['kernel-container', 'KernelContainer', 'AIOS Kernel Container (Super-Admin owned)', 'docs/decisions/2026-12-30-container-first-class.md'],
    ['shell-container', 'ShellContainer', 'AI OS Shell Container (Super-Admin owned)', 'docs/decisions/2026-12-30-container-first-class.md'],
    ['repo-container', 'RepoContainer', 'Repository / child Container — pinned repo, docs, connections, artifacts', 'docs/decisions/2026-12-30-container-completed-agent-loop.md'],
    ['product-release', 'ProductRelease', 'Super Container product release — member Containers at pinned revisions', 'docs/decisions/2026-12-30-container-completed-agent-loop.md'],
    ['evidence-receipt', 'EvidenceReceipt', 'Execution evidence + receipts bound by FlowGate change/task/receipt IDs', 'docs/decisions/2026-12-30-container-completed-agent-loop.md'],
  ]
  for (const [slug, kind, label, evidence] of designDefs) {
    const id = `aios:design:${slug}`
    addNode({ node_id: id, kind, source_id: 'AIOS-DECISIONS', local_id: slug, label, status: 'DESIGN', evidence_ref: evidence })
    addEdge({ src_id: workspaceId, dst_id: id, kind: 'HAS_DESIGN', source_id: 'AIOS-DECISIONS', evidence_ref: evidence })
  }

  // --- AIOS governing documents --------------------------------------------
  const govDir = path.join(sourcesRoot, 'governance', 'aios-governing-docs')
  const govRegistryPath = path.join(govDir, 'DOCUMENT_REGISTRY.json')
  if (fs.existsSync(govRegistryPath)) {
    const docs = asArray(readJson(govRegistryPath))
    const stdId = standardIdBySource.get('GOV-AIOS-GOVERNING-DOCS')
    const idToNode = new Map()
    const docIdentity = (doc) => {
      const rawId = typeof doc.document_id === 'string' ? doc.document_id.trim() : ''
      const placeholder = !rawId || rawId === '—' || rawId === '-' || rawId === 'TBD'
      const documentId = placeholder ? `unregistered-${sha256(`${doc.title || ''}|${doc._path || ''}|${doc.category || ''}`).slice(0, 8)}` : rawId
      const rawVersion = typeof doc.version === 'string' ? doc.version.trim() : ''
      const version = rawVersion && rawVersion !== '—' && rawVersion !== '-' ? rawVersion : 'unversioned'
      return { documentId, version, nodeId: `gov:doc:${documentId}@${version}`, placeholder }
    }
    for (const doc of docs) {
      const { documentId, version, nodeId, placeholder } = docIdentity(doc)
      if (!placeholder) idToNode.set(documentId, nodeId)
      else idToNode.set(nodeId, nodeId)
      const status = doc.status === 'ratified' ? 'VERIFIED' : 'UNVERIFIED'
      addNode({ node_id: nodeId, kind: 'Document', source_id: 'GOV-AIOS-GOVERNING-DOCS', local_id: documentId, label: doc.title || documentId, version, status, body_ref: doc._path || null, evidence_ref: `governance/aios-governing-docs/DOCUMENT_REGISTRY.json#${documentId}`, attrs: { document_id: documentId, registryDocumentId: doc.document_id || null, category: doc.category || null, path: doc._path || null, registryStatus: doc.status || 'unknown', note: placeholder ? 'Registry entry has no usable document_id; synthetic local id derived from title/path (registry hygiene finding).' : undefined } })
      addEdge({ src_id: nodeId, dst_id: stdId, kind: 'BELONGS_TO_STANDARD', source_id: 'GOV-AIOS-GOVERNING-DOCS', evidence_ref: `governance/aios-governing-docs/DOCUMENT_REGISTRY.json#${documentId}` })
    }
    let crossReferences = 0; let typed = 0; let untyped = 0; let resolved = 0; let unresolved = 0; let untypedResolved = 0; let withOutgoing = 0
    const unresolvedRefs = []
    for (const doc of docs) {
      const { documentId, nodeId: srcNode } = docIdentity(doc)
      const list = asArray(doc.cross_references)
      if (list.length > 0) withOutgoing++
      for (let index = 0; index < list.length; index++) {
        const ref = list[index] || {}
        crossReferences++
        const relationship = typeof ref.relationship === 'string' && ref.relationship.trim() ? ref.relationship.trim() : null
        if (relationship) typed++; else untyped++
        const targetId = ref.doc_id || ref.document_id || ref.target_id || null
        const targetNode = targetId ? idToNode.get(targetId) : null
        const locator = `governance/aios-governing-docs/DOCUMENT_REGISTRY.json#${documentId}/cross_references/${index}`
        if (targetNode) {
          resolved++
          if (!relationship) untypedResolved++
          addEdge({ src_id: srcNode, dst_id: targetNode, kind: relationship || 'untyped_reference', source_id: 'GOV-AIOS-GOVERNING-DOCS', evidence_ref: locator })
        } else {
          unresolved++
          unresolvedRefs.push({ from: documentId, target: targetId || ref.path || null, relationship })
        }
      }
    }
    counts.aiosGoverningDocs = { documents: docs.length, crossReferences, typedCrossReferences: typed, untypedCrossReferences: untyped, resolvedCrossReferences: resolved, unresolvedCrossReferences: unresolved, documentsWithOutgoingReferences: withOutgoing }
    gap('aiosdocs.untyped-crossrefs', `${untyped} of ${crossReferences} cross-references have no relationship label; ${untypedResolved} resolved untyped references are projected as untyped_reference edges and the remaining ${untyped - untypedResolved} are unresolved (see aiosdocs.unresolved-crossrefs).`)
    gap('aiosdocs.unresolved-crossrefs', `${unresolved} of ${crossReferences} cross-references have no resolvable document_id target (sample: ${unresolvedRefs.slice(0, 3).map((r) => `${r.from}->${r.target ?? 'n/a'}`).join('; ')}).`)
    gap('aiosdocs.upstream-g3-inert', 'Upstream G-3 broken-reference validation skips dict-form refs; this graph resolves document_id targets directly and reports unresolved refs. The source registry was not modified.')
    gap('aiosdocs.source-not-clean', 'SOURCE NOT CLEAN: the pinned governing-docs registry has unresolved refs, untyped edges and alias drops; D11=A requires a ratified registry-hygiene amendment first (T-873). Parity results carry this caveat until fixed.')
    gap('aiosdocs.standards-mapping', 'No governing document is mapped to AGAF/TRACE/AGF/Agile AI concepts; ratified crosswalk coverage is 0 (D1: agents may propose, only ratified amendments commit).')
  } else errors.push(`AIOS Governing Documents registry missing: ${govRegistryPath}`)

  // --- AGF AAP -------------------------------------------------------------
  const agfDir = path.join(sourcesRoot, 'governance', 'agf-standards')
  if (fs.existsSync(agfDir)) {
    const stdId = standardIdBySource.get('GOV-AGF-STANDARDS')
    const specDir = path.join(agfDir, 'specs')
    const specFiles = fs.existsSync(specDir) ? fs.readdirSync(specDir).filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md').sort() : []
    for (const file of specFiles) {
      const full = path.join(specDir, file)
      const text = readText(full)
      const localId = file.replace(/\.md$/, '')
      const nodeId = `std:agf:spec:${localId}`
      addNode({ node_id: nodeId, kind: 'Spec', source_id: 'GOV-AGF-STANDARDS', local_id: localId, label: firstHeading(text, localId), status: 'UNVERIFIED', body_ref: `specs/${file}`, content_hash: sha256(text), evidence_ref: `governance/agf-standards/specs/${file}`, attrs: { path: `specs/${file}`, note: 'Working Draft; not a ratified standard and no conformance claim' } })
      addEdge({ src_id: nodeId, dst_id: stdId, kind: 'BELONGS_TO_STANDARD', source_id: 'GOV-AGF-STANDARDS', evidence_ref: `governance/agf-standards/specs/${file}` })
    }
    const schemaDir = path.join(agfDir, 'schemas')
    const allSchemaJson = walkFiles(schemaDir, (f) => f.endsWith('.json'))
    const schemaFiles = allSchemaJson.filter((f) => !posix(path.relative(agfDir, f)).includes('/fixtures/') && !posix(path.relative(agfDir, f)).startsWith('fixtures/'))
    const fixtureFiles = allSchemaJson.filter((f) => !schemaFiles.includes(f))
    const schemaNodes = new Map()
    for (const full of schemaFiles) {
      const rel = posix(path.relative(agfDir, full))
      const localId = rel.replace(/^schemas\//, '').replace(/\.schema\.json$/, '').replace(/\//g, ':')
      const kernel = rel.startsWith('schemas/kernel/')
      const nodeId = `std:agf:schema:${localId}`
      schemaNodes.set(rel, nodeId)
      const text = readText(full)
      addNode({ node_id: nodeId, kind: kernel ? 'KernelObject' : 'Schema', source_id: 'GOV-AGF-STANDARDS', local_id: localId, label: localId, status: 'UNVERIFIED', body_ref: rel, content_hash: sha256(text), evidence_ref: `governance/agf-standards/${rel}`, attrs: { path: rel, kernel, note: 'Working Draft schema' } })
      addEdge({ src_id: nodeId, dst_id: stdId, kind: 'BELONGS_TO_STANDARD', source_id: 'GOV-AGF-STANDARDS', evidence_ref: `governance/agf-standards/${rel}` })
    }
    for (const full of schemaFiles) {
      const rel = posix(path.relative(agfDir, full))
      const src = schemaNodes.get(rel)
      let parsed
      try { parsed = readJson(full) } catch { continue }
      const found = []
      const walkRefs = (value) => {
        if (!value || typeof value !== 'object') return
        if (typeof value.$ref === 'string') found.push(value.$ref)
        for (const v of Object.values(value)) walkRefs(v)
      }
      walkRefs(parsed)
      for (const ref of found) {
        if (!ref.endsWith('.json')) continue
        const targetRel = posix(path.normalize(path.join(path.dirname(rel), ref)))
        const dst = schemaNodes.get(targetRel)
        if (dst) addEdge({ src_id: src, dst_id: dst, kind: 'REFERENCES_SCHEMA', source_id: 'GOV-AGF-STANDARDS', evidence_ref: `governance/agf-standards/${rel}#$ref=${ref}` })
      }
    }
    for (const full of fixtureFiles) {
      const rel = posix(path.relative(agfDir, full))
      const nodeId = `std:agf:fixture:${sha256(rel).slice(0, 16)}`
      addNode({ node_id: nodeId, kind: 'Fixture', source_id: 'GOV-AGF-STANDARDS', local_id: rel.replace(/^schemas\//, ''), label: rel, status: 'UNVERIFIED', body_ref: rel, content_hash: sha256(readText(full)), evidence_ref: `governance/agf-standards/${rel}`, attrs: { path: rel } })
      addEdge({ src_id: nodeId, dst_id: stdId, kind: 'BELONGS_TO_STANDARD', source_id: 'GOV-AGF-STANDARDS', evidence_ref: `governance/agf-standards/${rel}` })
    }
    counts.agf = { specs: specFiles.length, schemas: schemaFiles.length, kernelSchemas: schemaFiles.filter((f) => posix(path.relative(agfDir, f)).startsWith('schemas/kernel/')).length, fixtures: fixtureFiles.length }
  } else errors.push(`AGF standards directory missing: ${agfDir}`)

  // --- TRACE ---------------------------------------------------------------
  const traceDir = path.join(sourcesRoot, 'governance', 'trace')
  if (fs.existsSync(traceDir)) {
    const stdId = standardIdBySource.get('GOV-TRACE')
    const schemaRoot = path.join(traceDir, 'src', 'trace_runtime', 'schemas')
    const traceSchemas = walkFiles(schemaRoot, (f) => f.endsWith('.json'))
    for (const full of traceSchemas) {
      const rel = posix(path.relative(traceDir, full))
      const localId = rel.replace(/^src\/trace_runtime\/schemas\//, '').replace(/\.schema\.json$/, '').replace(/\//g, ':')
      const text = readText(full)
      const nodeId = `std:trace:schema:${localId}`
      addNode({ node_id: nodeId, kind: 'Schema', source_id: 'GOV-TRACE', local_id: localId, label: localId, status: 'VERIFIED', body_ref: rel, content_hash: sha256(text), evidence_ref: `governance/trace/${rel}`, attrs: { path: rel, note: 'TRACE research-grade reference implementation schema; not production-hardened' } })
      addEdge({ src_id: nodeId, dst_id: stdId, kind: 'BELONGS_TO_STANDARD', source_id: 'GOV-TRACE', evidence_ref: `governance/trace/${rel}` })
    }
    counts.trace = { schemas: traceSchemas.length }
  } else errors.push(`TRACE directory missing: ${traceDir}`)

  // --- AGAF model concepts + document verification -------------------------
  const agafStdId = 'std:agaf@2.2'
  const agafConcepts = [
    ['capability-ticket', 'CapabilityTicket', 'Short-lived, scoped Capability Ticket issued by the DEK'],
    ['dek', 'DeterministicEnforcementKernel', 'Deterministic Enforcement Kernel (DEK)'],
    ['workorder', 'WorkOrder', 'WorkOrder action automaton'],
    ['containment-state', 'ContainmentState', 'Containment cascade state'],
    ['safety-telemetry-exchange', 'SafetyTelemetryExchange', 'Safety Telemetry Exchange (STE) layer'],
  ]
  for (const [slug, kind, label] of agafConcepts) {
    const nodeId = `std:agaf:model:${slug}`
    addNode({ node_id: nodeId, kind, source_id: 'GOV-AGAF', local_id: slug, label, status: 'UNVERIFIED', evidence_ref: 'docs/audits/governance-graph/02-standards.md#2-1-agaf-v22--dek-appendix', attrs: { note: 'Spec-only concept curated from the AGAF v2.2 + DEK appendix audit; no implementation or schema in the pinned source' } })
    addEdge({ src_id: nodeId, dst_id: agafStdId, kind: 'BELONGS_TO_STANDARD', source_id: 'GOV-AGAF', evidence_ref: 'docs/audits/governance-graph/02-standards.md' })
  }
  const agafPins = asArray(pins.docsPins).filter((d) => d.id?.startsWith('AGAF-'))
  if (verifyPins && agafPins.length > 0) {
    for (const doc of agafPins) {
      const file = path.basename(doc.path || doc.id)
      const local = path.join(sourcesRoot, 'governance', 'agaf', file)
      if (!fs.existsSync(local)) { errors.push(`AGAF pinned document missing: ${file}`); continue }
      const digest = sha256(fs.readFileSync(local))
      if (doc.sha256 && digest !== doc.sha256) errors.push(`AGAF document digest mismatch ${file}: expected ${doc.sha256}, found ${digest}`)
    }
  }

  // --- FlowGate static model (source-only) ---------------------------------
  let flowgateHead = null
  if (flowgateRoot && fs.existsSync(flowgateRoot)) {
    const fgStdId = standardIdBySource.get('FLOWGATE')
    const stagesFile = path.join(flowgateRoot, 'src', 'core', 'state', 'stages.ts')
    const checksFile = path.join(flowgateRoot, 'src', 'core', 'artifacts', 'checks.ts')
    const typesFile = path.join(flowgateRoot, 'src', 'core', 'types.ts')
    const stagesText = fs.existsSync(stagesFile) ? readText(stagesFile) : ''
    const stages = []
    const blockMatch = stagesText.match(/export const STAGE_LABELS[^=]*=\s*\{([\s\S]*?)\n\}/)
    if (blockMatch) for (const line of blockMatch[1].split(/\r?\n/)) { const m = line.match(/^\s*(\w+):\s*'([^']+)'/); if (m) stages.push({ key: m[1], label: m[2] }) }
    const stageGate = { roadmap: ['GR'], S0: ['G0'], S1: ['G1'], S2: ['G2'], S3: ['G3'], S4: ['G4', 'TG'], S5: ['G5'], S6: ['G6'] }
    const gateDefs = [
      { id: 'GR', label: 'Project roadmap approval', approval: 'human' }, { id: 'G0', label: 'Kickoff', approval: 'auto' },
      { id: 'G1', label: 'Requirements sign-off', approval: 'human' }, { id: 'G2', label: 'Context', approval: 'auto' },
      { id: 'G3', label: 'Plan approval', approval: 'human' }, { id: 'G4', label: 'Execution completion', approval: 'auto' },
      { id: 'TG', label: 'Task gate', approval: 'auto' }, { id: 'G5', label: 'Verification', approval: 'auto' }, { id: 'G6', label: 'Delivery approval', approval: 'human' },
    ]
    for (const gate of gateDefs) {
      const nodeId = `flowgate:gate:${gate.id}`
      addNode({ node_id: nodeId, kind: 'Gate', source_id: 'FLOWGATE', local_id: gate.id, label: `${gate.id} — ${gate.label}`, status: 'source-only', evidence_ref: 'governance/flowgate/README.en.md', attrs: { approval: gate.approval } })
      addEdge({ src_id: nodeId, dst_id: fgStdId, kind: 'BELONGS_TO_STANDARD', source_id: 'FLOWGATE', evidence_ref: 'governance/flowgate/README.en.md' })
    }
    for (const stage of stages) {
      const nodeId = `flowgate:stage:${stage.key}`
      addNode({ node_id: nodeId, kind: 'Stage', source_id: 'FLOWGATE', local_id: stage.key, label: stage.label, status: 'source-only', body_ref: 'src/core/state/stages.ts', evidence_ref: 'governance/flowgate/src/core/state/stages.ts', attrs: { order: stages.findIndex((s) => s.key === stage.key) } })
      addEdge({ src_id: nodeId, dst_id: fgStdId, kind: 'BELONGS_TO_STANDARD', source_id: 'FLOWGATE', evidence_ref: 'governance/flowgate/src/core/state/stages.ts' })
      for (const gateId of stageGate[stage.key] || []) addEdge({ src_id: nodeId, dst_id: `flowgate:gate:${gateId}`, kind: 'CLOSED_BY', source_id: 'FLOWGATE', evidence_ref: 'governance/flowgate/src/core/state/stages.ts' })
    }
    const checksText = fs.existsSync(checksFile) ? readText(checksFile) : ''
    const checkRe = /\{\s*id:\s*'([^']+)',\s*label:\s*'([^']*)',\s*gates:\s*\[([^\]]*)\],\s*priority:\s*'([^']+)'/g
    const checks = []
    let cm
    while ((cm = checkRe.exec(checksText))) checks.push({ id: cm[1], label: cm[2], gates: [...cm[3].matchAll(/'([^']+)'/g)].map((x) => x[1]), priority: cm[4] })
    for (const check of checks) {
      const nodeId = `flowgate:gatecheck:${check.id}`
      addNode({ node_id: nodeId, kind: 'GateCheck', source_id: 'FLOWGATE', local_id: check.id, label: check.label, status: 'source-only', body_ref: 'src/core/artifacts/checks.ts', evidence_ref: `governance/flowgate/src/core/artifacts/checks.ts#${check.id}`, attrs: { gates: check.gates, priority: check.priority } })
      for (const gateId of check.gates) addEdge({ src_id: `flowgate:gate:${gateId}`, dst_id: nodeId, kind: 'HAS_CHECK', source_id: 'FLOWGATE', evidence_ref: `governance/flowgate/src/core/artifacts/checks.ts#${check.id}` })
    }
    const typesText = fs.existsSync(typesFile) ? readText(typesFile) : ''
    const eventTypes = []
    const declStart = typesText.indexOf('export type LedgerEventType =')
    if (declStart >= 0) {
      const declEnd = typesText.indexOf('export interface LedgerEvent {', declStart)
      const decl = typesText.slice(declStart, declEnd > declStart ? declEnd : undefined)
      for (const m of decl.matchAll(/^\s*\|\s*'([^']+)'/gm)) eventTypes.push(m[1])
    }
    for (const type of eventTypes) {
      const nodeId = `flowgate:eventtype:${type}`
      addNode({ node_id: nodeId, kind: 'LedgerEventType', source_id: 'FLOWGATE', local_id: type, label: type, status: 'source-only', body_ref: 'src/core/types.ts', evidence_ref: `governance/flowgate/src/core/types.ts#LedgerEventType/${type}` })
      addEdge({ src_id: nodeId, dst_id: fgStdId, kind: 'BELONGS_TO_STANDARD', source_id: 'FLOWGATE', evidence_ref: 'governance/flowgate/src/core/types.ts#LedgerEventType' })
    }
    const artifactDefs = [
      ...['clarify', 'proposal', 'spec', 'context', 'design', 'risk', 'tasks', 'analysis', 'execution-plan', 'status', 'handoff', 'evidence', 'review', 'report'].map((a) => ({ name: a, group: 'change' })),
      ...['project', 'project-clarify', 'roadmap'].map((a) => ({ name: a, group: 'project' })),
      ...['ledger', 'sessions', 'flags', 'repair', 'evidence-index'].map((a) => ({ name: a, group: 'state' })),
    ]
    const stageArtifacts = { S1: ['clarify', 'proposal', 'spec'], S2: ['context'], S3: ['design', 'risk', 'tasks', 'execution-plan'], S5: ['evidence', 'review'], S6: ['handoff', 'report'], roadmap: ['project-clarify', 'roadmap'] }
    for (const art of artifactDefs) {
      const nodeId = `flowgate:artifact:${art.name}`
      addNode({ node_id: nodeId, kind: 'Artifact', source_id: 'FLOWGATE', local_id: art.name, label: art.name, status: 'source-only', evidence_ref: 'governance/flowgate/src/core/store/layout.ts', attrs: { group: art.group } })
      addEdge({ src_id: nodeId, dst_id: fgStdId, kind: 'BELONGS_TO_STANDARD', source_id: 'FLOWGATE', evidence_ref: 'governance/flowgate/src/core/store/layout.ts' })
    }
    for (const [stageKey, arts] of Object.entries(stageArtifacts)) for (const art of arts) if (nodes.has(`flowgate:stage:${stageKey}`) && nodes.has(`flowgate:artifact:${art}`)) addEdge({ src_id: `flowgate:stage:${stageKey}`, dst_id: `flowgate:artifact:${art}`, kind: 'PRODUCES', source_id: 'FLOWGATE', evidence_ref: 'governance/flowgate/src/core/store/layout.ts' })
    counts.flowgate = { stages: stages.length, gates: gateDefs.length, gateChecks: checks.length, eventTypes: eventTypes.length, artifacts: artifactDefs.length }
    gap('flowgate.runtime-binding', 'FlowGate static nodes/edges remain status source-only; live .flowgate state is observed separately. Runtime binding requires Container/Worker/Delegation/ExecutionEvent records referencing FlowGate IDs; no such execution events exist yet, so no end-to-end binding is claimed.')
    gap('flowgate.schema-versioning', 'FlowGate status.json/ledger/receipts have no schemaVersion; live .flowgate state is ingested read-only as observed, unverified records, and a version-gated adapter plus owner-gated HMAC verification are still required before any trusted/authenticated ingestion (D6/D8).')
  } else {
    gap('flowgate.source', 'FlowGate source root was not supplied; FlowGate static model is absent from this build.')
  }

  // --- FlowGate live state (read-only, keyless) ----------------------------
  let flowgateLive = null
  {
    const liveConfigPath = path.join(flowgateStateDir, 'config.yaml')
    if (fs.existsSync(liveConfigPath)) {
      const liveRootRel = posix(path.relative(repoRoot, flowgateStateDir)) || '.flowgate'
      addSource({ source_id: 'FLOWGATE-LIVE', family: 'flowgate-live-state', path: liveRootRel, status: 'working-tree' })
      const live = { initialized: true, ledgerEntries: 0, ledgerHeadSeq: 0, ledgerHeadMac: null, hmacVerified: false, chainPrevOk: null, changes: 0 }
      flowgateLive = live
      const projectFile = path.join(flowgateStateDir, 'project.md')
      const projectText = fs.existsSync(projectFile) ? readText(projectFile) : ''
      const projectRel = `${liveRootRel}/project.md`
      const projectTitle = (projectText.split(/\r?\n/).find((l) => l.startsWith('# ')) || '# FlowGate project').replace(/^#\s*/, '').trim()
      const commands = {}
      for (const m of projectText.matchAll(/^\|\s*(test|integration|lint|build|typecheck|run|health)\s*\|\s*([^|]+?)\s*\|/gm)) commands[m[1]] = m[2]
      const stack = []
      const stackBlock = projectText.match(/^##\s+技术栈\s*\r?\n([\s\S]*?)(?=^##\s|\Z)/m)
      if (stackBlock) for (const l of stackBlock[1].split(/\r?\n/)) { const t = l.replace(/^-\s*/, '').trim(); if (t) stack.push(t) }
      const projectId = 'flowgate:live:project'
      addNode({ node_id: projectId, kind: 'FlowGateProject', source_id: 'FLOWGATE-LIVE', local_id: 'project', label: projectTitle, status: 'VERIFIED', body_ref: projectRel, content_hash: projectText ? sha256(projectText) : null, evidence_ref: projectRel, attrs: { initialized: true, stack, commands, note: 'Observed project.md generated by FlowGate /flow init; observed record, not a conformance claim.' } })
      addEdge({ src_id: workspaceId, dst_id: projectId, kind: 'HAS_FLOWGATE_PROJECT', source_id: 'FLOWGATE-LIVE', evidence_ref: projectRel })
      const configText = readText(liveConfigPath)
      const configRel = `${liveRootRel}/config.yaml`
      const configId = 'flowgate:live:config'
      addNode({ node_id: configId, kind: 'FlowGateConfig', source_id: 'FLOWGATE-LIVE', local_id: 'config', label: 'FlowGate config.yaml', status: 'VERIFIED', body_ref: configRel, content_hash: sha256(configText), evidence_ref: configRel, attrs: { note: 'Observed FlowGate config; content hash recorded; config contents are not copied into the graph.' } })
      addEdge({ src_id: projectId, dst_id: configId, kind: 'CONFIGURED_BY', source_id: 'FLOWGATE-LIVE', evidence_ref: configRel })
      const ledgerFile = path.join(flowgateStateDir, 'state', 'ledger.jsonl')
      if (fs.existsSync(ledgerFile)) {
        const ledgerRel = `${liveRootRel}/state/ledger.jsonl`
        const lines = readText(ledgerFile).split(/\r?\n/).filter((l) => l.trim())
        const ledgerId = 'flowgate:live:ledger'
        let parsedEntries = 0
        let prevEvent = null
        let chainOk = true
        let headSeq = 0
        let headMac = null
        let index = 0
        addNode({ node_id: ledgerId, kind: 'FlowGateLedger', source_id: 'FLOWGATE-LIVE', local_id: 'ledger', label: 'FlowGate live ledger', status: 'UNVERIFIED', body_ref: ledgerRel, evidence_ref: ledgerRel, attrs: { entries: 0, hmacVerified: false, note: 'Observed read-only. The builder is keyless: entry MACs and chain head are recorded but not verified (owner-gated HMAC verification, D6).' } })
        for (const line of lines) {
          index++
          let ev
          try { ev = JSON.parse(line) } catch { gap('flowgate.live-ledger-malformed', `FlowGate ledger line ${index} is not valid JSON; entry skipped.`); chainOk = false; continue }
          if (!ev || typeof ev !== 'object') { gap('flowgate.live-ledger-malformed', `FlowGate ledger line ${index} is not an object; entry skipped.`); chainOk = false; continue }
          parsedEntries++
          const seq = Number.isFinite(Number(ev.seq)) ? Number(ev.seq) : index
          // FlowGate's prev hash is sha256(stableJson(previous event incl. mac)), not the previous mac itself.
          if (prevEvent === null) {
            if (ev.prev !== 'genesis') chainOk = false
          } else {
            const expectedPrev = `sha256:${sha256(stableJson({ seq: prevEvent.seq, at: prevEvent.at, type: prevEvent.type, data: prevEvent.data ?? {}, prev: prevEvent.prev, mac: prevEvent.mac ?? '' }))}`
            if (ev.prev !== expectedPrev) chainOk = false
          }
          prevEvent = ev
          headSeq = seq
          headMac = typeof ev.mac === 'string' ? ev.mac : null
          const entryId = `flowgate:live:ledger:${seq}`
          const data = ev.data && typeof ev.data === 'object' ? ev.data : {}
          const safe = {}
          if (ev.type === 'flow.init') {
            if (typeof data.stack === 'string') safe.stack = data.stack
            if (data.commands && typeof data.commands === 'object') safe.commands = data.commands
            if (typeof data.root === 'string') safe.rootProject = path.basename(data.root)
          } else safe.dataKeys = Object.keys(data)
          addNode({ node_id: entryId, kind: 'FlowGateLedgerEntry', source_id: 'FLOWGATE-LIVE', local_id: String(seq), label: `${ev.type || 'event'} (seq ${seq})`, version: typeof ev.at === 'string' ? ev.at : null, status: 'UNVERIFIED', body_ref: ledgerRel, evidence_ref: `${ledgerRel}#seq=${seq}`, attrs: { seq, type: ev.type || null, at: ev.at || null, prev: ev.prev || null, mac: ev.mac || null, macVerified: false, ...safe } })
          addEdge({ src_id: ledgerId, dst_id: entryId, kind: 'HAS_EVENT', source_id: 'FLOWGATE-LIVE', evidence_ref: `${ledgerRel}#seq=${seq}` })
          if (ev.type && nodes.has(`flowgate:eventtype:${ev.type}`)) addEdge({ src_id: entryId, dst_id: `flowgate:eventtype:${ev.type}`, kind: 'USES_EVENT_TYPE', source_id: 'FLOWGATE-LIVE', evidence_ref: `${ledgerRel}#seq=${seq}` })
          if (ev.type === 'flow.init') addEdge({ src_id: entryId, dst_id: projectId, kind: 'INITIALIZED_PROJECT', source_id: 'FLOWGATE-LIVE', evidence_ref: `${ledgerRel}#seq=${seq}` })
        }
        const ledgerNode = nodes.get(ledgerId)
        if (ledgerNode) {
          ledgerNode.label = `FlowGate live ledger (${parsedEntries} entries)`
          ledgerNode.attrs = { entries: parsedEntries, headSeq, headMac, hmacVerified: false, chainPrevOk: chainOk, note: 'Observed read-only. The builder is keyless: entry MACs and chain head are recorded but not verified (owner-gated HMAC verification, D6).' }
        }
        addEdge({ src_id: projectId, dst_id: ledgerId, kind: 'HAS_LEDGER', source_id: 'FLOWGATE-LIVE', evidence_ref: ledgerRel })
        live.ledgerEntries = parsedEntries
        live.ledgerHeadSeq = headSeq
        live.ledgerHeadMac = headMac
        live.chainPrevOk = chainOk
        if (headMac) flowgateHead = `seq:${headSeq}:unverified`
        if (parsedEntries === 0) gap('flowgate.live-ledger-empty', 'FlowGate .flowgate/state/ledger.jsonl exists but contains no parseable entries.')
        else {
          gap('flowgate.hmac-unverified', `FlowGate live ledger has ${parsedEntries} entry/entries (head seq ${headSeq}); the builder is keyless and did not verify HMAC or chain authentication (owner-gated, D6). Live entries are observed records, not authenticated evidence.`)
          if (!chainOk) gap('flowgate.live-ledger-chain-break', 'FlowGate live ledger prev-hash linkage is not contiguous from genesis; entries are observed but the chain is not intact.')
        }
      } else gap('flowgate.live-ledger-missing', 'FlowGate is initialized (.flowgate/config.yaml present) but .flowgate/state/ledger.jsonl is absent; no live ledger entries loaded.')
      const changesDir = path.join(flowgateStateDir, 'changes')
      if (fs.existsSync(changesDir)) {
        for (const entry of fs.readdirSync(changesDir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.')).sort((a, b) => a.name.localeCompare(b.name))) {
          const changeId = entry.name
          live.changes++
          const changeRel = `${liveRootRel}/changes/${changeId}`
          const statusFile = path.join(changesDir, changeId, 'status.json')
          let st = {}
          if (fs.existsSync(statusFile)) { try { st = readJson(statusFile) } catch { gap('flowgate.live-change-unreadable', `FlowGate change ${changeId} status.json could not be parsed.`) } }
          const changeNode = `flowgate:live:change:${changeId}`
          addNode({ node_id: changeNode, kind: 'FlowGateChange', source_id: 'FLOWGATE-LIVE', local_id: changeId, label: `${changeId}${st.title ? ' — ' + st.title : ''}`, version: st.lifecycle || null, status: 'UNVERIFIED', evidence_ref: `${changeRel}/status.json`, attrs: { changeId, lifecycle: st.lifecycle || null, stage: st.stage || null, route: st.route || null, title: st.title || null, note: 'Observed change record; no execution binding.' } })
          addEdge({ src_id: projectId, dst_id: changeNode, kind: 'HAS_CHANGE', source_id: 'FLOWGATE-LIVE', evidence_ref: `${changeRel}/status.json` })
        }
      }
      counts.flowgateLive = { initialized: true, ledgerEntries: live.ledgerEntries, changes: live.changes, hmacVerified: false }
      extraChecks.push({ id: 'flowgate.live-state', kind: 'integrity', status: 'pass', detail: `FlowGate initialized in place at ${liveRootRel}: project.md and config.yaml observed; ledger ${live.ledgerEntries} entry/entries${live.ledgerHeadSeq ? ` (head seq ${live.ledgerHeadSeq})` : ''}; changes ${live.changes}; HMAC not verified (builder keyless).` })
    } else {
      gap('flowgate.live-state', 'FlowGate is not initialized in this repo (.flowgate/config.yaml absent); only the static source model is in the graph. No live changes, tasks or evidence receipts are loaded.')
    }
  }

  // --- AIOS enforcement evidence -------------------------------------------
  const workspaceHead = (() => { try { return gitHead(repoRoot) } catch { return null } })()
  addSource({ source_id: 'AIOS-ENFORCEMENT', family: 'enforcement-evidence', path: '.review; research/aios-plugin-distribution; DSH storages (aios_containers)', pin: workspaceHead, status: 'working-tree' })

  // review ledger
  const reviewDir = path.join(repoRoot, '.review')
  const ledgerPath = path.join(reviewDir, 'review-ledger.jsonl')
  const gateRecordByFile = new Map()
  let reviewCount = 0
  let gateResultCount = 0
  if (fs.existsSync(ledgerPath)) {
    const lines = readText(ledgerPath).split(/\r?\n/).filter((l) => l.trim())
    for (const line of lines) {
      let ev
      try { ev = JSON.parse(line) } catch { errors.push('review-ledger line is not valid JSON'); continue }
      reviewCount++
      const nodeId = `aios:review:${ev.seq}`
      const label = `Review ledger #${ev.seq}: ${ev.reviewType || 'review'} ${ev.decision || '?'} ${ev.targetRevision || ''}`.trim()
      addNode({ node_id: nodeId, kind: 'ReviewRun', source_id: 'AIOS-ENFORCEMENT', local_id: String(ev.seq), label, status: 'VERIFIED', evidence_ref: `.review/review-ledger.jsonl#${ev.seq}`, attrs: { seq: ev.seq, event: ev.event || null, planId: ev.planId || null, reviewType: ev.reviewType || null, decision: ev.decision || null, targetRevision: ev.targetRevision || null, baseRevision: ev.baseRevision || null, recordPath: ev.recordPath || null, recordSha256: ev.recordSha256 || null, counts: ev.counts || null } })
      addEdge({ src_id: workspaceId, dst_id: nodeId, kind: 'HAS_REVIEW', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `.review/review-ledger.jsonl#${ev.seq}` })
      if (ev.recordPath) gateRecordByFile.set(path.basename(ev.recordPath), nodeId)
    }
  } else gap('aios.review-ledger', '.review/review-ledger.jsonl is absent; no review-run evidence loaded.')
  if (fs.existsSync(reviewDir)) {
    for (const file of fs.readdirSync(reviewDir).filter((f) => /^gate-result-.*\.json$/.test(f)).sort()) {
      let g
      try { g = readJson(path.join(reviewDir, file)) } catch { errors.push(`gate result is not valid JSON: ${file}`); continue }
      gateResultCount++
      const nodeId = `aios:gate-result:${file.replace(/\.json$/, '')}`
      const targetRev = g.target && g.target.revision ? g.target.revision : ''
      addNode({ node_id: nodeId, kind: 'GateResult', source_id: 'AIOS-ENFORCEMENT', local_id: file, label: `${g.review_type || 'review'} ${g.decision || '?'} ${targetRev}`.trim(), status: 'VERIFIED', evidence_ref: `.review/${file}`, attrs: { reviewType: g.review_type || null, decision: g.decision || null, targetRevision: targetRev, base: g.target?.base || null, plan: g.target?.plan || null, checkCount: Array.isArray(g.checks) ? g.checks.length : 0 } })
      addEdge({ src_id: workspaceId, dst_id: nodeId, kind: 'HAS_GATE_RESULT', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `.review/${file}` })
      const reviewNode = gateRecordByFile.get(file)
      if (reviewNode) addEdge({ src_id: reviewNode, dst_id: nodeId, kind: 'USES_RECORD', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `.review/review-ledger.jsonl#${reviewNode.split(':').pop()}` })
      if (g.reviewer && typeof g.reviewer === 'string') {
        const reviewerId = `aios:reviewer:${g.reviewer}`
        if (!nodes.has(reviewerId)) {
          addNode({ node_id: reviewerId, kind: 'Reviewer', source_id: 'AIOS-ENFORCEMENT', local_id: g.reviewer, label: g.reviewer, status: 'VERIFIED', evidence_ref: `.review/${file}` })
          addEdge({ src_id: workspaceId, dst_id: reviewerId, kind: 'HAS_REVIEWER', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `.review/${file}` })
        }
        addEdge({ src_id: nodeId, dst_id: reviewerId, kind: 'REVIEWED_BY', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `.review/${file}` })
      }
    }
  }
  counts.aiosEnforcement = { reviewLedgerEntries: reviewCount, gateResultFiles: gateResultCount }

  // baseline / reference / external dependency evidence
  const researchDir = path.join(repoRoot, 'research', 'aios-plugin-distribution')
  const baselineDefs = [
    ['baseline-tree', 'baseline-tree-manifest.json', 'Baseline tree manifest'],
    ['reference-baseline', 'reference-baseline-manifest.json', 'Reference baseline manifest (external reference pins)'],
    ['external-dependencies', 'external-dependencies.json', 'External dependency register'],
  ]
  let externalCount = 0
  let referencePinCount = 0
  for (const [slug, file, label] of baselineDefs) {
    const full = path.join(researchDir, file)
    if (!fs.existsSync(full)) { gap(`aios.baseline.${slug}`, `${file} is absent; baseline evidence not loaded.`); continue }
    let data
    try { data = readJson(full) } catch { errors.push(`invalid JSON: research/aios-plugin-distribution/${file}`); continue }
    const content = readText(full)
    const nodeId = `aios:baseline:${slug}`
    const attrs = { file: `research/aios-plugin-distribution/${file}`, schema: data.schema ?? null }
    if (slug === 'baseline-tree') { attrs.kind = data.kind || null; attrs.fileCount = data.fileCount ?? null; attrs.gitHead = data.gitHead || null }
    if (slug === 'reference-baseline') { attrs.referenceCount = Array.isArray(data.references) ? data.references.length : null }
    if (slug === 'external-dependencies') { attrs.dependencyCount = Array.isArray(data.dependencies) ? data.dependencies.length : null; attrs.referencePinCount = Array.isArray(data.referencePins) ? data.referencePins.length : null }
    addNode({ node_id: nodeId, kind: 'Baseline', source_id: 'AIOS-ENFORCEMENT', local_id: slug, label, status: 'VERIFIED', content_hash: sha256(content), evidence_ref: `research/aios-plugin-distribution/${file}`, attrs })
    addEdge({ src_id: workspaceId, dst_id: nodeId, kind: 'HAS_BASELINE', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `research/aios-plugin-distribution/${file}` })
    if (slug === 'external-dependencies') {
      for (const dep of asArray(data.dependencies)) {
        externalCount++
        const depId = `aios:external:${dep.registerId}`
        addNode({ node_id: depId, kind: 'ExternalDependency', source_id: 'AIOS-ENFORCEMENT', local_id: dep.registerId, label: `${dep.registerId}: ${dep.title || dep.registerId}`, status: 'VERIFIED', evidence_ref: `research/aios-plugin-distribution/external-dependencies.json#dependencies/${dep.registerId}`, attrs: { registerId: dep.registerId, status: dep.status || null, sourceRef: dep.sourceRef || null, versionPin: dep.versionPin || null, aliases: dep.aliases || [] } })
        addEdge({ src_id: nodeId, dst_id: depId, kind: 'LISTS_EXTERNAL_DEPENDENCY', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `research/aios-plugin-distribution/external-dependencies.json#dependencies/${dep.registerId}` })
        if (dep.registerId === 'EXT-FLOWGATE' && standardIdBySource.get('FLOWGATE')) addEdge({ src_id: depId, dst_id: standardIdBySource.get('FLOWGATE'), kind: 'POINTS_TO_STANDARD', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `research/aios-plugin-distribution/external-dependencies.json#dependencies/${dep.registerId}` })
      }
      for (const pin of asArray(data.referencePins)) {
        referencePinCount++
        const pinId = `aios:reference-pin:${pin.registerId}`
        addNode({ node_id: pinId, kind: 'ReferencePin', source_id: 'AIOS-ENFORCEMENT', local_id: pin.registerId, label: `${pin.registerId}: ${pin.sourceRepo || ''}`, status: 'VERIFIED', evidence_ref: `research/aios-plugin-distribution/external-dependencies.json#referencePins/${pin.registerId}`, attrs: { registerId: pin.registerId, sourceRepo: pin.sourceRepo || null, commitSha: pin.commitSha || null, status: pin.status || null } })
        addEdge({ src_id: nodeId, dst_id: pinId, kind: 'LISTS_REFERENCE_PIN', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `research/aios-plugin-distribution/external-dependencies.json#referencePins/${pin.registerId}` })
      }
    }
  }

  // containers store (aios_containers)
  let containerCount = 0
  const containersFile = storagesRoot ? path.join(storagesRoot, 'aios_containers.json') : null
  if (containersFile && fs.existsSync(containersFile)) {
    let store
    try { store = readJson(containersFile) } catch { errors.push(`invalid aios_containers store JSON: ${containersFile}`); store = null }
    const containers = store?.global?.containers && typeof store.global.containers === 'object' ? store.global.containers : {}
    for (const container of Object.values(containers)) {
      containerCount++
      const nodeId = `aios:container:${container.id}`
      const connections = asArray(container.resources?.connections)
      const sessions = asArray(container.attachments?.sessions)
      addNode({ node_id: nodeId, kind: 'Container', source_id: 'AIOS-ENFORCEMENT', local_id: container.id, label: container.name || container.id, version: String(container.revision ?? ''), status: 'VERIFIED', evidence_ref: `aios_containers.json#containers/${container.id}`, attrs: { revision: container.revision ?? null, recordStatus: container.status || null, mode: container.mode || null, owner: container.owner || null, repo: container.resources?.repo || null, docs: container.resources?.docs ?? null, connections, policy: container.policy || null, sessionCount: sessions.length, note: 'Observed aios.container/1 record; not a conformance claim' } })
      addEdge({ src_id: workspaceId, dst_id: nodeId, kind: 'HAS_CONTAINER', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `aios_containers.json#containers/${container.id}` })
      if (container.owner) {
        const userId = `aios:user:${container.owner}`
        if (!nodes.has(userId)) {
          addNode({ node_id: userId, kind: 'User', source_id: 'AIOS-ENFORCEMENT', local_id: container.owner, label: container.owner, status: 'VERIFIED', evidence_ref: `aios_containers.json#containers/${container.id}` })
          addEdge({ src_id: workspaceId, dst_id: userId, kind: 'HAS_USER', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `aios_containers.json#containers/${container.id}` })
        }
        addEdge({ src_id: userId, dst_id: nodeId, kind: 'OWNS', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `aios_containers.json#containers/${container.id}` })
      }
      for (const name of connections) {
        const connId = `aios:connection:${name}`
        if (!nodes.has(connId)) {
          addNode({ node_id: connId, kind: 'Connection', source_id: 'AIOS-ENFORCEMENT', local_id: name, label: name, status: 'VERIFIED', evidence_ref: `aios_containers.json#containers/${container.id}/resources/connections` })
          addEdge({ src_id: workspaceId, dst_id: connId, kind: 'HAS_CONNECTION', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `aios_containers.json#containers/${container.id}/resources/connections` })
        }
        addEdge({ src_id: nodeId, dst_id: connId, kind: 'BINDS_CONNECTION', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `aios_containers.json#containers/${container.id}/resources/connections` })
      }
      for (const attachment of sessions) {
        if (!attachment.sessionId) continue
        const sessId = `dsh:session:${attachment.sessionId}`
        if (!nodes.has(sessId)) {
          addNode({ node_id: sessId, kind: 'Session', source_id: 'AIOS-ENFORCEMENT', local_id: attachment.sessionId, label: attachment.sessionId, status: 'VERIFIED', evidence_ref: `aios_containers.json#containers/${container.id}/attachments/sessions` })
          addEdge({ src_id: workspaceId, dst_id: sessId, kind: 'HAS_SESSION', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `aios_containers.json#containers/${container.id}/attachments/sessions` })
        }
        addEdge({ src_id: sessId, dst_id: nodeId, kind: 'ATTACHED_TO', source_id: 'AIOS-ENFORCEMENT', evidence_ref: `aios_containers.json#containers/${container.id}/attachments/sessions` })
      }
      if (!container.resources?.docs) gap('aios.container.docs-unpinned', `Container ${container.id} (${container.name || 'unnamed'}) has resources.docs = null; no governance/DSH/FlowGate docs are pinned in this live record.`)
    }
    counts.aiosEnforcement.containers = containerCount
  } else {
    gap('aios.containers-store', 'aios_containers store was not supplied/found; container records not loaded (pass --storages or AIOS_DSH_STORAGES).')
  }

  // --- container-completed loop shape across the FlowGate pipeline (DESIGN) --
  {
    const loopEvidence = 'docs/decisions/2026-12-30-container-completed-agent-loop.md#2-completed-loop'
    const legsEvidence = 'docs/decisions/2026-12-30-container-completed-agent-loop.md#3-loop-legs-flowgate-source-vs-container-runtime'
    let designEdgeCount = 0
    const addDesignEdge = (src, kind, dst, evidence) => {
      if (!nodes.has(src) || !nodes.has(dst)) return
      const edgeId = `e:${sha256(`${src}|${kind}|${dst}|${evidence || loopEvidence}`).slice(0, 24)}`
      if (edges.has(edgeId)) return
      addEdge({ src_id: src, kind, dst_id: dst, source_id: 'AIOS-DECISIONS', evidence_ref: evidence || loopEvidence, confidence: 'design' })
      designEdgeCount++
    }
    const GC = 'gov:container:AIOS-GOVERNANCE'
    const SC = 'aios:design:super-container'
    const HC = 'aios:design:host-container'
    const RC = 'aios:design:repo-container'
    const W = 'aios:design:worker'
    const DEL = 'aios:design:delegation'
    const EX = 'aios:design:execution-event'
    const EV = 'aios:design:evidence-receipt'
    const REL = 'aios:design:product-release'
    const liveProject = 'flowgate:live:project'
    // Loop topology (D-CONTAINER-15..18): pins -> bundle -> member repo container -> worker -> delegation -> execution event -> evidence -> release.
    addDesignEdge(GC, 'DESIGN_GOVERNS_PRODUCT', SC)
    addDesignEdge(SC, 'DESIGN_HAS_MEMBER', RC)
    addDesignEdge(HC, 'DESIGN_HOSTS_WORKER', W)
    addDesignEdge(RC, 'DESIGN_HOSTS_WORKER', W)
    addDesignEdge(W, 'DESIGN_DEPLOYED_INTO', RC)
    addDesignEdge(W, 'DESIGN_ACTS_UNDER', DEL, legsEvidence)
    addDesignEdge(DEL, 'DESIGN_SCOPED_TO', RC, legsEvidence)
    addDesignEdge(DEL, 'DESIGN_AUTHORIZES', EX, legsEvidence)
    addDesignEdge(W, 'DESIGN_PRODUCES', EX, legsEvidence)
    addDesignEdge(EX, 'DESIGN_OCCURS_IN', RC, legsEvidence)
    addDesignEdge(EX, 'DESIGN_EMITS', EV)
    addDesignEdge(SC, 'DESIGN_RELEASES', REL)
    addDesignEdge(REL, 'DESIGN_PINS_MEMBER', RC)
    // FlowGate process contract and IDs are referenced by the container loop; never runtime-bound until execution events exist.
    addDesignEdge(GC, 'DESIGN_PINS_PROCESS_CONTRACT', liveProject, legsEvidence)
    addDesignEdge(liveProject, 'DESIGN_PROCESS_CONTRACT_FOR', HC, legsEvidence)
    addDesignEdge(EV, 'DESIGN_BOUND_TO', liveProject, legsEvidence)
    addDesignEdge(EV, 'DESIGN_USES_ARTIFACT', 'flowgate:artifact:evidence', legsEvidence)
    // Each FlowGate stage and gate is a container workflow step (D-CONTAINER-15/16); stage execution/evidence/release map to loop roles.
    const stageNodes = [...nodes.values()].filter((n) => n.kind === 'Stage' && n.source_id === 'FLOWGATE').map((n) => n.node_id)
    const gateNodes = [...nodes.values()].filter((n) => n.kind === 'Gate' && n.source_id === 'FLOWGATE').map((n) => n.node_id)
    for (const nodeId of stageNodes) addDesignEdge(nodeId, 'DESIGN_WORKFLOW_IN', HC, legsEvidence)
    for (const nodeId of gateNodes) addDesignEdge(nodeId, 'DESIGN_WORKFLOW_STEP_IN', HC, legsEvidence)
    addDesignEdge('flowgate:stage:S4', 'DESIGN_EXECUTED_BY', W, legsEvidence)
    addDesignEdge('flowgate:stage:S5', 'DESIGN_EVIDENCED_BY', EV, legsEvidence)
    addDesignEdge('flowgate:stage:S6', 'DESIGN_RELEASED_BY', REL, legsEvidence)
    // Observed live Container is a candidate repo-container role; record can't yet express kind/parent/members.
    for (const n of [...nodes.values()].filter((x) => x.kind === 'Container' && x.source_id === 'AIOS-ENFORCEMENT')) addDesignEdge(n.node_id, 'DESIGN_PLAYS_ROLE', RC, 'docs/decisions/2026-12-30-container-completed-agent-loop.md#4-what-must-be-true-before-end-to-end-is-proven')
    counts.containerLoop = { designNodes: [SC, HC, RC, W, DEL, EX, EV, REL, GC].filter((id) => nodes.has(id)).length, designEdges: designEdgeCount, workflowStages: stageNodes.length, workflowGates: gateNodes.length, liveContainers: [...nodes.values()].filter((x) => x.kind === 'Container' && x.source_id === 'AIOS-ENFORCEMENT').length, runtimeBindings: 0 }
    extraChecks.push({ id: 'containers.loop-shape', kind: 'integrity', status: 'pass', detail: `Container loop DESIGN shape: ${designEdgeCount} DESIGN-labelled edge(s) across ${stageNodes.length} FlowGate stages and ${gateNodes.length} gates; ${counts.containerLoop.liveContainers} live Container record(s); runtime bindings 0 (ExecutionEvent/Worker/Delegation DESIGN-only).` })
    gap('container.loop.design-only', 'Container topology across the FlowGate pipeline is DESIGN-only (DESIGN_* edges, confidence design). Observed runtime evidence currently covers only the Container baseline artifact revision(s) (container record + FlowGate init/stage); no observed container kind/parent/members, Worker/Delegation record or ExecutionEvent exists yet to bind a FlowGate change/task/receipt ID to a Container; end-to-end container binding is not claimed.')
  }

  // --- container artifact revisions (observed runtime evidence) --------------
  let containerArtifactCount = 0
  if (containerArtifactsFile && fs.existsSync(containerArtifactsFile)) {
    const records = []
    let malformed = 0
    for (const line of readText(containerArtifactsFile).split(/\r?\n/).filter((l) => l.trim())) {
      try { records.push(JSON.parse(line)) } catch { malformed++; gap('aios.container-artifacts-malformed', `Container artifact ledger has ${malformed} malformed line(s); those revisions were skipped.`) }
    }
    const verification = verifyArtifacts(records)
    if (!verification.ok) {
      errors.push(`container artifact history failed verification: ${verification.problems.slice(0, 4).join(' | ')}`)
    } else {
      const previousByContainer = new Map()
      let latest = null
      for (const art of records) {
        containerArtifactCount++
        const revId = `aios:container-artifact:${art.containerId}:r${art.revision}`
        const evRef = `container-artifacts.jsonl#${art.containerId}/r${art.revision}`
        addNode({ node_id: revId, kind: 'ContainerArtifactRevision', source_id: 'AIOS-ENFORCEMENT', local_id: `${art.containerId}@r${art.revision}`, label: `Container artifact ${art.containerId} r${art.revision} — ${art.role?.shape || 'unshaped'} @ ${art.stage || 'unknown'} (${art.stageStatus || 'unknown'})`, version: String(art.revision), status: 'VERIFIED', body_ref: evRef, content_hash: art.digest || null, evidence_ref: evRef, attrs: { artifactId: art.artifactId, containerId: art.containerId, revision: art.revision, recordedAt: art.recordedAt, stage: art.stage, stageLabel: art.stageLabel || null, stageStatus: art.stageStatus, pipeline: art.pipeline || null, gate: art.gate || null, flowgate: art.flowgate || null, role: art.role || null, containerName: art.container?.name || null, containerRevision: art.container?.revision ?? null, containerStatus: art.container?.status || null, evidence: art.evidence || [], previousDigest: art.previousDigest || null, digest: art.digest || null, recordGaps: art.recordGaps || [], note: 'Immutable container artifact revision recorded from observed container + FlowGate state; loop role is a candidate; not a conformance claim.' } })
        const ctrId = `aios:container:${art.containerId}`
        if (nodes.has(ctrId)) addEdge({ src_id: ctrId, dst_id: revId, kind: 'HAS_ARTIFACT_REVISION', source_id: 'AIOS-ENFORCEMENT', evidence_ref: evRef })
        const prevRevId = previousByContainer.get(art.containerId)
        if (prevRevId) addEdge({ src_id: revId, dst_id: prevRevId, kind: 'EVOLVED_FROM', source_id: 'AIOS-ENFORCEMENT', evidence_ref: evRef })
        if (art.stage && nodes.has(`flowgate:stage:${art.stage}`)) addEdge({ src_id: revId, dst_id: `flowgate:stage:${art.stage}`, kind: 'RECORDED_AT_STAGE', source_id: 'AIOS-ENFORCEMENT', evidence_ref: evRef })
        if (art.gate?.id && nodes.has(`flowgate:gate:${art.gate.id}`)) addEdge({ src_id: revId, dst_id: `flowgate:gate:${art.gate.id}`, kind: 'DESIGN_EVALUATED_AT_GATE', source_id: 'AIOS-ENFORCEMENT', evidence_ref: evRef, confidence: 'design' })
        if (nodes.has('flowgate:live:project')) addEdge({ src_id: revId, dst_id: 'flowgate:live:project', kind: 'IN_PIPELINE_PROJECT', source_id: 'AIOS-ENFORCEMENT', evidence_ref: evRef })
        if (art.role?.shapeNode && nodes.has(art.role.shapeNode)) addEdge({ src_id: revId, dst_id: art.role.shapeNode, kind: 'DESIGN_MAPS_TO_ROLE', source_id: 'AIOS-ENFORCEMENT', evidence_ref: evRef, confidence: 'design' })
        previousByContainer.set(art.containerId, revId)
        latest = art
      }
      counts.containerArtifacts = { revisions: containerArtifactCount, containers: previousByContainer.size, latestStage: latest?.stage || null, latestGate: latest?.gate?.id || null, latestGateStatus: latest?.gate?.status || null, chainsVerified: true }
      extraChecks.push({ id: 'containers.artifact-revisions', kind: 'integrity', status: 'pass', detail: `${containerArtifactCount} immutable container artifact revision(s) across ${previousByContainer.size} container(s); digest chain verified; latest ${latest ? `${latest.containerId} r${latest.revision} at ${latest.stage} (${latest.gate?.id || 'no gate'}: ${latest.gate?.status || 'n/a'})` : 'none'}.` })
    }
  } else {
    gap('aios.container-artifacts', 'No container artifact history was found; the container shape has no recorded artifact revisions (record one with scripts/container-artifact.mjs).')
  }

  // guard-denial + execution-event evidence gaps (current implementation does not persist them)
  gap('aios.guard-denials-unpersisted', 'Host/Container guard denials (info.code ruleId + info.reason unlock) are returned but NOT persisted; container changes/denials are not audited. This is a first-class evidence gap; the graph has no guard-denial events. D5 requires evidence-persistence work.')
  gap('aios.execution-events-absent', 'No ExecutionEvent ledger exists; Worker/Host/Agent identities, task-scoped delegation/capability and execution events are DESIGN-only. End-to-end FlowGate→Container→Worker→evidence binding cannot be claimed until these records exist.')
  gap('aios.runtime-split', 'Container service is implemented only in the 0.4-targeted native plugin; the pinned 0.2.1 FlowGate host has no Container service. Under D10 the completed loop runs on the Container stack with FlowGate referenced as source, not executed; a single-runtime end-to-end trace is not yet proven.')
  gap('aios.identity-authorities', 'Two user/group authorities exist (local aios_profiles vs hosted account-service D1, under hold); member/session joins are not FK-validated and sessionId vs execution.agent.id must be resolved before runtime-binding edges are trusted.')
  gap('dsh.agent-loop', 'DSH runtime/session extractor is deferred to v1.5 per D5; no DSH session events are ingested in v1.')
  gap('rulegraph.boundary', 'RuleGraph Phase 1 remains in_review and separate; the governance graph does not merge or duplicate runtime tool-call graph nodes; RuleGraph IDs may be referenced later.')
  gap('standards.crosswalk', 'Crosswalks table is empty: no ratified maps_to mapping exists yet (D1: agents propose, only the ratified amendment path commits).')

  // --- expected counts parity ----------------------------------------------
  const exp = settings.expectedCounts || {}
  const compare = (label, actual, expected) => { if (expected !== undefined && actual !== expected) errors.push(`parity count mismatch ${label}: expected ${expected}, found ${actual}`) }
  if (counts.aiosGoverningDocs) for (const key of ['documents', 'crossReferences', 'typedCrossReferences', 'untypedCrossReferences', 'documentsWithOutgoingReferences']) compare(`aiosGoverningDocs.${key}`, counts.aiosGoverningDocs[key], exp.aiosGoverningDocs?.[key])
  if (counts.agf) for (const key of ['specs', 'schemas', 'kernelSchemas', 'fixtures']) compare(`agf.${key}`, counts.agf[key], exp.agf?.[key])
  if (counts.trace) for (const key of ['schemas']) compare(`trace.${key}`, counts.trace[key], exp.trace?.[key])
  if (counts.flowgate && exp.flowgate) for (const key of ['stages', 'gates', 'gateChecks', 'eventTypes', 'artifacts']) compare(`flowgate.${key}`, counts.flowgate[key], exp.flowgate?.[key])

  const checks = [
    { id: 'pins.source-heads', kind: 'integrity', status: errors.length === 0 ? 'pass' : 'fail', detail: errors.length === 0 ? 'All pinned source heads and AGAF document digests match the pin manifest; no FlowGate ledger key was read or used.' : `${errors.length} pin/source error(s): ${errors.slice(0, 6).join(' | ')}` },
    { id: 'counts.pinned-sources', kind: 'integrity', status: errors.some((e) => e.startsWith('parity count mismatch')) ? 'fail' : 'pass', detail: errors.some((e) => e.startsWith('parity count mismatch')) ? errors.filter((e) => e.startsWith('parity count mismatch')).join(' | ') : 'Expected counts match the pinned sources.' },
    ...extraChecks,
  ]
  if (errors.length > 0) return { ok: false, errors, checks, gaps, counts, dbPath, nodes: nodes.size, edges: edges.size }

  // --- deterministic content digest + write temp DB + validate + swap ------
  const buildContent = {
    nodes: [...nodes.values()].sort((a, b) => a.node_id.localeCompare(b.node_id)).map((n) => [n.node_id, n.kind, n.source_id, n.local_id, n.label, n.version, n.status, n.body_ref, n.content_hash, n.scope, n.evidence_ref, n.attrs ? JSON.stringify(n.attrs) : null]),
    edges: [...edges.values()].sort((a, b) => a.edge_id.localeCompare(b.edge_id)).map((e) => [e.edge_id, e.src_id, e.dst_id, e.kind, e.source_id, e.evidence_ref, e.confidence, e.scope]),
  }
  const contentDigest = sha256(JSON.stringify(buildContent))
  const pinMap = Object.fromEntries([...sources.values()].sort((a, b) => a.source_id.localeCompare(b.source_id)).map((s) => [s.source_id, s.pin || s.digest || null]))
  const sourcesDigest = sha256(JSON.stringify(pinMap))
  const buildId = `b_${sha256(`${sourcesDigest}|${contentDigest}`).slice(0, 16)}`
  const finishedAt = nowIso()

  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  const tmpPath = `${dbPath}.tmp-${process.pid}`
  if (fs.existsSync(tmpPath)) fs.rmSync(tmpPath, { force: true })
  const db = new DatabaseSync(tmpPath)
  let buildOk = false
  try {
    db.exec(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE sources (source_id TEXT PRIMARY KEY, family TEXT NOT NULL, repo_url TEXT, pin TEXT, tree TEXT, path TEXT, digest TEXT, license TEXT, fetched_at TEXT, status TEXT NOT NULL);
      CREATE TABLE nodes (node_id TEXT PRIMARY KEY, kind TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources(source_id), local_id TEXT NOT NULL, label TEXT NOT NULL, version TEXT, status TEXT NOT NULL, body_ref TEXT, content_hash TEXT, scope TEXT NOT NULL DEFAULT 'global', evidence_ref TEXT, attrs TEXT, build_id TEXT NOT NULL);
      CREATE TABLE edges (edge_id TEXT PRIMARY KEY, src_id TEXT NOT NULL REFERENCES nodes(node_id), dst_id TEXT NOT NULL REFERENCES nodes(node_id), kind TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources(source_id), evidence_ref TEXT NOT NULL, confidence TEXT NOT NULL DEFAULT 'verified', scope TEXT NOT NULL DEFAULT 'global', build_id TEXT NOT NULL);
      CREATE TABLE evidence_refs (ref_id TEXT PRIMARY KEY, entity_id TEXT NOT NULL, entity_type TEXT NOT NULL, source_id TEXT NOT NULL, locator TEXT NOT NULL, sha256 TEXT, verified_at TEXT NOT NULL);
      CREATE TABLE crosswalks (src_concept TEXT NOT NULL, dst_concept TEXT NOT NULL, relation TEXT NOT NULL, rationale TEXT, decided_by TEXT, decided_at TEXT, ratification_ref TEXT, status TEXT NOT NULL DEFAULT 'proposed', PRIMARY KEY (src_concept, dst_concept, relation));
      CREATE TABLE parity_runs (run_id TEXT PRIMARY KEY, build_id TEXT NOT NULL, started_at TEXT NOT NULL, finished_at TEXT NOT NULL, source_pin_map TEXT, counts TEXT, checks_json TEXT NOT NULL, result TEXT NOT NULL, tool_version TEXT NOT NULL);
      CREATE TABLE builds (build_id TEXT PRIMARY KEY, generated_at TEXT NOT NULL, sources_digest TEXT NOT NULL, schema_version TEXT NOT NULL, content_digest TEXT NOT NULL, node_count INTEGER NOT NULL, edge_count INTEGER NOT NULL, result TEXT NOT NULL, flowgate_head TEXT, hmac_verified INTEGER NOT NULL DEFAULT 0, node_version TEXT NOT NULL);
      CREATE INDEX idx_edges_src ON edges(src_id, kind);
      CREATE INDEX idx_edges_dst ON edges(dst_id, kind);
      CREATE INDEX idx_nodes_kind ON nodes(kind);
      CREATE VIEW v_orphan_nodes AS SELECT n.node_id, n.kind, n.label FROM nodes n WHERE NOT EXISTS (SELECT 1 FROM edges e WHERE e.src_id = n.node_id OR e.dst_id = n.node_id);
      CREATE VIEW v_untyped_references AS SELECT edge_id, src_id, dst_id, evidence_ref FROM edges WHERE kind = 'untyped_reference';
      CREATE VIEW v_design_nodes AS SELECT node_id, kind, label FROM nodes WHERE status = 'DESIGN';
    `)
    db.exec('BEGIN')
    const insSource = db.prepare('INSERT INTO sources (source_id, family, repo_url, pin, tree, path, digest, license, fetched_at, status) VALUES (?,?,?,?,?,?,?,?,?,?)')
    for (const s of sources.values()) insSource.run(s.source_id, s.family || 'unknown', s.repo_url || null, s.pin || null, s.tree || null, s.path || null, s.digest || null, s.license || null, s.fetched_at || startedAt, s.status || 'pinned')
    const insNode = db.prepare('INSERT INTO nodes (node_id, kind, source_id, local_id, label, version, status, body_ref, content_hash, scope, evidence_ref, attrs, build_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
    for (const n of nodes.values()) insNode.run(n.node_id, n.kind, n.source_id, n.local_id, n.label, n.version || null, n.status, n.body_ref || null, n.content_hash || null, n.scope || 'global', n.evidence_ref || null, n.attrs ? JSON.stringify(n.attrs) : null, buildId)
    const insEdge = db.prepare('INSERT INTO edges (edge_id, src_id, dst_id, kind, source_id, evidence_ref, confidence, scope, build_id) VALUES (?,?,?,?,?,?,?,?,?)')
    for (const e of edges.values()) insEdge.run(e.edge_id, e.src_id, e.dst_id, e.kind, e.source_id, e.evidence_ref, e.confidence || 'verified', e.scope || 'global', buildId)
    const insRef = db.prepare('INSERT INTO evidence_refs (ref_id, entity_id, entity_type, source_id, locator, sha256, verified_at) VALUES (?,?,?,?,?,?,?)')
    for (const r of refs.values()) insRef.run(r.ref_id, r.entity_id, r.entity_type, r.source_id, r.locator, r.sha256 || null, r.verified_at)
    // ensure every edge has an evidence_ref entry (edge refs are lightweight records; not mirrored bodies)
    for (const e of edges.values()) {
      const rid = `ev:${sha256(`edge|${e.edge_id}|${e.evidence_ref}`).slice(0, 24)}`
      insRef.run(rid, e.edge_id, 'edge', e.source_id, e.evidence_ref, null, startedAt)
    }
    db.exec('COMMIT')

    const fkProblems = db.prepare('PRAGMA foreign_key_check').all()
    const orphanRow = db.prepare('SELECT COUNT(*) AS c FROM v_orphan_nodes').get()
    const untagged = db.prepare("SELECT COUNT(*) AS c FROM edges WHERE evidence_ref IS NULL OR evidence_ref = '' OR evidence_ref = 'unknown'").get()
    const countRow = db.prepare('SELECT COUNT(*) AS c FROM nodes').get()
    checks.push({ id: 'graph.foreign-keys', kind: 'integrity', status: fkProblems.length === 0 ? 'pass' : 'fail', detail: fkProblems.length === 0 ? 'PRAGMA foreign_key_check returned no problems.' : `${fkProblems.length} foreign-key problem(s)` })
    checks.push({ id: 'graph.evidence-refs', kind: 'integrity', status: Number(untagged.c) === 0 ? 'pass' : 'fail', detail: Number(untagged.c) === 0 ? 'Every edge carries an evidence_ref.' : `${untagged.c} edge(s) have no evidence_ref` })
    checks.push({ id: 'graph.design-status', kind: 'integrity', status: 'pass', detail: `${db.prepare("SELECT COUNT(*) AS c FROM nodes WHERE status = 'DESIGN'").get().c} DESIGN node(s); ${db.prepare("SELECT COUNT(*) AS c FROM nodes WHERE status = 'source-only'").get().c} FlowGate static source-only node(s); ${db.prepare("SELECT COUNT(*) AS c FROM nodes WHERE source_id = 'FLOWGATE-LIVE'").get().c} FlowGate live observed node(s).` })
    checks.push({ id: 'graph.node-count', kind: 'integrity', status: Number(countRow.c) === nodes.size ? 'pass' : 'fail', detail: `${nodes.size} nodes inserted (${countRow.c} read back).` })
    if (fkProblems.length > 0 || Number(untagged.c) > 0 || Number(countRow.c) !== nodes.size) errors.push('post-insert integrity check failed')
    if (Number(orphanRow.c) > 0) gap('graph.orphans', `${orphanRow.c} node(s) have no edges (see v_orphan_nodes).`)
    for (const g of gaps) checks.push(g)
    const result = errors.length === 0 ? 'pass' : 'fail'
    db.prepare('INSERT INTO builds (build_id, generated_at, sources_digest, schema_version, content_digest, node_count, edge_count, result, flowgate_head, hmac_verified, node_version) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(buildId, finishedAt, sourcesDigest, GRAPH_SCHEMA_VERSION, contentDigest, nodes.size, edges.size, result, flowgateHead, 0, process.versions.node)
    db.prepare('INSERT INTO parity_runs (run_id, build_id, started_at, finished_at, source_pin_map, counts, checks_json, result, tool_version) VALUES (?,?,?,?,?,?,?,?,?)').run(`pr_${buildId}`, buildId, startedAt, finishedAt, JSON.stringify(pinMap), JSON.stringify(counts), JSON.stringify(checks), result, GRAPH_TOOL_VERSION)
    for (const [k, v] of Object.entries({ schema_version: GRAPH_SCHEMA_VERSION, tool_version: GRAPH_TOOL_VERSION, build_id: buildId, content_digest: contentDigest, sources_digest: sourcesDigest, built_at: finishedAt, flowgate_head: flowgateHead || '', hmac_verified: '0', node_version: process.versions.node })) db.prepare('INSERT INTO meta (key, value) VALUES (?,?)').run(k, v)
    buildOk = result === 'pass'
  } catch (error) {
    closeQuietly(db)
    try { fs.rmSync(tmpPath, { force: true }) } catch { /* ignore */ }
    throw error
  }
  closeQuietly(db)
  if (!buildOk) { try { fs.rmSync(tmpPath, { force: true }) } catch { /* ignore */ } return { ok: false, errors, checks, gaps, counts, dbPath, nodes: nodes.size, edges: edges.size } }
  const probe = openGraph(tmpPath)
  let probeOk = false
  try { const b = probe.prepare('SELECT result FROM builds WHERE build_id = ?').get(buildId); probeOk = Boolean(b && b.result === 'pass') } finally { closeQuietly(probe) }
  if (!probeOk) { try { fs.rmSync(tmpPath, { force: true }) } catch { /* ignore */ } throw new Error('graph build failed post-build validation') }
  const backup = `${dbPath}.bak`
  if (fs.existsSync(backup)) fs.rmSync(backup, { force: true })
  if (fs.existsSync(dbPath)) fs.renameSync(dbPath, backup)
  fs.renameSync(tmpPath, dbPath)
  if (fs.existsSync(backup)) fs.rmSync(backup, { force: true })
  return { ok: true, dbPath, buildId, contentDigest, nodeCount: nodes.size, edgeCount: edges.size, counts, checks, gaps, sources: [...sources.keys()] }
}

// ---------------------------------------------------------------------------
// Read-only queries
// ---------------------------------------------------------------------------

function readLatest(db) {
  const build = db.prepare('SELECT * FROM builds ORDER BY generated_at DESC LIMIT 1').get()
  if (!build) throw new Error('governance graph database has no builds')
  const parity = db.prepare('SELECT * FROM parity_runs WHERE build_id = ? ORDER BY finished_at DESC LIMIT 1').get(build.build_id)
  return { build, parity: parity ? { ...parity, source_pin_map: JSON.parse(parity.source_pin_map || '{}'), counts: JSON.parse(parity.counts || '{}'), checks: JSON.parse(parity.checks_json || '[]') } : null }
}

export function graphStatus(dbPath) {
  const db = openGraph(dbPath)
  try {
    const { build, parity } = readLatest(db)
    const byKind = db.prepare('SELECT kind, COUNT(*) AS c FROM nodes GROUP BY kind ORDER BY c DESC, kind').all()
    const edgeByKind = db.prepare('SELECT kind, COUNT(*) AS c FROM edges GROUP BY kind ORDER BY c DESC, kind').all()
    const standards = db.prepare("SELECT node_id, label, version, attrs FROM nodes WHERE kind = 'Standard' ORDER BY node_id").all().map((s) => ({ ...s, attrs: s.attrs ? JSON.parse(s.attrs) : null }))
    const statusCounts = db.prepare('SELECT status, COUNT(*) AS c FROM nodes GROUP BY status ORDER BY c DESC').all()
    return { db: dbPath, build, parity: parity ? { run_id: parity.run_id, result: parity.result, tool_version: parity.tool_version, checked_at: parity.finished_at, counts: parity.counts } : null, nodeCount: build.node_count, edgeCount: build.edge_count, nodesByKind: byKind, edgesByKind: edgeByKind, statusCounts, standards, gaps: parity ? parity.checks.filter((c) => c.kind === 'gap') : [] }
  } finally { closeQuietly(db) }
}

export function graphParity(dbPath) {
  const db = openGraph(dbPath)
  try { return readLatest(db) } finally { closeQuietly(db) }
}

export function graphGet(dbPath, nodeId) {
  const db = openGraph(dbPath)
  try {
    const node = db.prepare('SELECT * FROM nodes WHERE node_id = ?').get(nodeId)
    if (!node) return null
    const out = db.prepare('SELECT e.*, n.label AS dst_label, n.kind AS dst_kind FROM edges e JOIN nodes n ON n.node_id = e.dst_id WHERE e.src_id = ? ORDER BY e.kind, e.dst_id').all(nodeId)
    const inn = db.prepare('SELECT e.*, n.label AS src_label, n.kind AS src_kind FROM edges e JOIN nodes n ON n.node_id = e.src_id WHERE e.dst_id = ? ORDER BY e.kind, e.src_id').all(nodeId)
    return { node: { ...node, attrs: node.attrs ? JSON.parse(node.attrs) : null }, outgoing: out, incoming: inn }
  } finally { closeQuietly(db) }
}

export function graphFind(dbPath, { kind, q, status, limit = 50 } = {}) {
  const db = openGraph(dbPath)
  try {
    const clauses = []; const args = []
    if (kind) { clauses.push('kind = ?'); args.push(kind) }
    if (status) { clauses.push('status = ?'); args.push(status) }
    if (q) { clauses.push('(node_id LIKE ? OR label LIKE ? OR local_id LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`) }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
    return db.prepare(`SELECT node_id, kind, label, status, source_id, version FROM nodes ${where} ORDER BY kind, node_id LIMIT ?`).all(...args, Number(limit))
  } finally { closeQuietly(db) }
}

export function graphNeighbors(dbPath, nodeId, { depth = 1, direction = 'both' } = {}) {
  const db = openGraph(dbPath)
  try {
    if (!db.prepare('SELECT 1 AS x FROM nodes WHERE node_id = ?').get(nodeId)) return { root: null, nodes: [], edges: [] }
    const nodes = new Map([[nodeId, db.prepare('SELECT node_id, kind, label, status FROM nodes WHERE node_id = ?').get(nodeId)]])
    const edges = new Map()
    let frontier = [nodeId]
    const maxDepth = Math.max(0, Math.min(Number(depth) || 1, 5))
    for (let d = 0; d < maxDepth; d++) {
      const next = new Set()
      for (const current of frontier) {
        const out = direction === 'in' ? [] : db.prepare('SELECT * FROM edges WHERE src_id = ?').all(current)
        const inn = direction === 'out' ? [] : db.prepare('SELECT * FROM edges WHERE dst_id = ?').all(current)
        for (const e of [...out, ...inn]) {
          if (edges.has(e.edge_id)) continue
          edges.set(e.edge_id, e)
          const other = e.src_id === current ? e.dst_id : e.src_id
          if (!nodes.has(other)) {
            const n = db.prepare('SELECT node_id, kind, label, status FROM nodes WHERE node_id = ?').get(other)
            if (n) { nodes.set(other, n); next.add(other) }
          } else next.add(other)
        }
      }
      frontier = [...next]
      if (frontier.length === 0) break
    }
    return { root: nodeId, nodes: [...nodes.values()], edges: [...edges.values()] }
  } finally { closeQuietly(db) }
}

export function graphCoverage(dbPath) {
  const db = openGraph(dbPath)
  try {
    const standards = db.prepare("SELECT n.node_id, n.label, (SELECT COUNT(*) FROM edges e WHERE e.dst_id = n.node_id AND e.kind = 'BELONGS_TO_STANDARD') AS linked_nodes FROM nodes n WHERE n.kind = 'Standard' ORDER BY n.node_id").all()
    const crosswalkCount = db.prepare('SELECT COUNT(*) AS c FROM crosswalks').get().c
    const orphans = db.prepare('SELECT node_id, kind, label FROM v_orphan_nodes ORDER BY kind, node_id LIMIT 50').all()
    const design = db.prepare('SELECT kind, COUNT(*) AS c FROM v_design_nodes GROUP BY kind ORDER BY kind').all()
    const untyped = db.prepare('SELECT COUNT(*) AS c FROM v_untyped_references').get().c
    const gaps = readLatest(db).parity?.checks.filter((c) => c.kind === 'gap').map((c) => ({ id: c.id, detail: c.detail })) || []
    return { standards, crosswalkCount, untypedReferences: untyped, orphanCount: orphans.length, orphans, designNodes: design, gaps }
  } finally { closeQuietly(db) }
}

export function graphReadOnlySql(dbPath, sql) {
  const text = String(sql || '').trim()
  if (!/^(SELECT|WITH)\b/i.test(text)) throw new Error('Only read-only SELECT/WITH queries are allowed.')
  if (text.includes(';')) throw new Error('Exactly one read-only statement is allowed (no semicolons).')
  const db = openGraph(dbPath)
  try { return db.prepare(text).all() } finally { closeQuietly(db) }
}

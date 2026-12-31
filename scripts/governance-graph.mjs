#!/usr/bin/env node
/**
 * Governance graph CLI (Phase 1; derived, read-mostly SQLite projection).
 *
 *   node scripts/governance-graph.mjs build [--sources <pinned-refs>] [--flowgate <src>] [--flowgate-state <.flowgate dir>] [--container-artifacts <jsonl>] [--storages <dsh-storages>] [--db <path>]
 *   node scripts/governance-graph.mjs status [--db <path>]
 *   node scripts/governance-graph.mjs parity [--db <path>]
 *   node scripts/governance-graph.mjs get <node-id>
 *   node scripts/governance-graph.mjs neighbors <node-id> [--depth N] [--direction out|in|both]
 *   node scripts/governance-graph.mjs find [--kind K] [--q text] [--status S]
 *   node scripts/governance-graph.mjs coverage
 *   node scripts/governance-graph.mjs sql "<SELECT/WITH ...>"   (read-only; no semicolons)
 *
 * Environment defaults: AIOS_GOVERNANCE_SOURCES, AIOS_FLOWGATE_SOURCE, AIOS_FLOWGATE_STATE, AIOS_CONTAINER_ARTIFACTS, AIOS_DSH_STORAGES / DSH_HOME,
 * AIOS_GOVERNANCE_GRAPH_DB, and --settings/--pins overrides. The builder never reads a FlowGate ledger
 * key, never writes a source, and never stores secrets. Read-only commands open SQLite read-only.
 */
import path from 'node:path'
import os from 'node:os'
import { buildGovernanceGraph, graphCoverage, graphFind, graphGet, graphNeighbors, graphParity, graphReadOnlySql, graphStatus } from '../lib/governance-graph.js'

function parseArgs(argv) {
  const positional = []
  const flags = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = argv[i + 1]
      if (next !== undefined && !next.startsWith('--')) { flags[key] = next; i++ } else flags[key] = true
    } else positional.push(a)
  }
  return { positional, flags }
}

function defaultDbPath(flags) {
  return flags.db || process.env.AIOS_GOVERNANCE_GRAPH_DB || path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'aios', 'governance-graph.sqlite')
}

function printJson(value) { process.stdout.write(JSON.stringify(value, null, 2) + '\n') }

function usage() {
  process.stdout.write('Governance graph (read-mostly derived projection). Commands: build, status, parity, get, neighbors, find, coverage, sql. Run with --help for flags.\n')
}

function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2))
  const command = positional[0] || 'help'
  if (command === 'help' || flags.help) { usage(); return 0 }
  const dbPath = defaultDbPath(flags)
  if (command === 'build') {
    const result = buildGovernanceGraph({
      sourcesRoot: flags.sources || process.env.AIOS_GOVERNANCE_SOURCES,
      flowgateRoot: flags.flowgate || process.env.AIOS_FLOWGATE_SOURCE,
      flowgateStateDir: flags['flowgate-state'] || process.env.AIOS_FLOWGATE_STATE,
      containerArtifactsFile: flags['container-artifacts'] || process.env.AIOS_CONTAINER_ARTIFACTS,
      storagesRoot: flags.storages || process.env.AIOS_DSH_STORAGES,
      dbPath,
      settingsPath: flags.settings,
      pinsPath: flags.pins,
      verifyPins: flags['no-pin-check'] !== true,
    })
    if (flags.json) { printJson(result); return result.ok ? 0 : 1 }
    if (!result.ok) {
      process.stderr.write(`BUILD FAILED (fail-closed; prior DB retained if present)\n`)
      for (const e of result.errors) process.stderr.write(`  - ${e}\n`)
      return 1
    }
    process.stdout.write(`built ${result.buildId} -> ${result.dbPath}\n`)
    process.stdout.write(`  nodes=${result.nodeCount} edges=${result.edgeCount} content_digest=${result.contentDigest}\n`)
    process.stdout.write(`  counts=${JSON.stringify(result.counts)}\n`)
    process.stdout.write(`  integrity=${result.checks.filter((c) => c.kind === 'integrity' && c.status === 'pass').length}/${result.checks.filter((c) => c.kind === 'integrity').length} pass; gaps=${result.gaps.length}\n`)
    for (const g of result.gaps) process.stdout.write(`  gap  ${g.id}: ${g.detail}\n`)
    return 0
  }
  if (command === 'status') {
    const s = graphStatus(dbPath)
    if (flags.json) { printJson(s); return 0 }
    process.stdout.write(`graph ${s.db}\n  build=${s.build.build_id} result=${s.build.result} nodes=${s.nodeCount} edges=${s.edgeCount} built=${s.build.generated_at}\n`)
    process.stdout.write(`  flowgate_head=${s.build.flowgate_head || 'none'} hmac_verified=${s.build.hmac_verified} node=${s.build.node_version}\n`)
    process.stdout.write(`  statuses=${s.statusCounts.map((x) => `${x.status}:${x.c}`).join(' ')}\n`)
    process.stdout.write(`  nodes by kind: ${s.nodesByKind.map((x) => `${x.kind}:${x.c}`).join(' ')}\n`)
    process.stdout.write(`  standards:\n${s.standards.map((x) => `    - ${x.node_id} [${(x.attrs?.primaryFor || []).join(', ')}]`).join('\n')}\n`)
    process.stdout.write(`  gaps=${s.gaps.length}\n`)
    for (const g of s.gaps) process.stdout.write(`    gap ${g.id}: ${g.detail}\n`)
    return 0
  }
  if (command === 'parity') {
    const p = graphParity(dbPath)
    if (flags.json) { printJson(p); return 0 }
    process.stdout.write(`parity run=${p.parity?.run_id} build=${p.build.build_id} result=${p.build.result} content_digest=${p.build.content_digest}\n`)
    for (const c of p.parity?.checks || []) process.stdout.write(`  [${c.kind}/${c.status}] ${c.id}: ${c.detail}\n`)
    return p.build.result === 'pass' ? 0 : 1
  }
  if (command === 'get') {
    const id = positional[1]
    if (!id) throw new Error('get requires a node id')
    const n = graphGet(dbPath, id)
    if (!n) { process.stderr.write(`not found: ${id}\n`); return 1 }
    printJson(n); return 0
  }
  if (command === 'neighbors') {
    const id = positional[1]
    if (!id) throw new Error('neighbors requires a node id')
    const r = graphNeighbors(dbPath, id, { depth: flags.depth || 1, direction: flags.direction || 'both' })
    if (flags.json) { printJson(r); return r.root ? 0 : 1 }
    if (!r.root) { process.stderr.write(`not found: ${id}\n`); return 1 }
    process.stdout.write(`neighbors of ${id}: ${r.nodes.length} nodes, ${r.edges.length} edges\n`)
    for (const n of r.nodes) process.stdout.write(`  node ${n.node_id} [${n.kind}/${n.status}] ${n.label}\n`)
    for (const e of r.edges) process.stdout.write(`  edge ${e.src_id} -[${e.kind}]-> ${e.dst_id}  (${e.evidence_ref})\n`)
    return 0
  }
  if (command === 'find') {
    const rows = graphFind(dbPath, { kind: flags.kind, q: flags.q, status: flags.status, limit: flags.limit || 50 })
    if (flags.json) { printJson(rows); return 0 }
    for (const r of rows) process.stdout.write(`${r.node_id} [${r.kind}/${r.status}] ${r.label}\n`)
    return 0
  }
  if (command === 'coverage') {
    const c = graphCoverage(dbPath)
    if (flags.json) { printJson(c); return 0 }
    process.stdout.write(`coverage: standards=${c.standards.length} crosswalks=${c.crosswalkCount} untyped_references=${c.untypedReferences} orphans=${c.orphanCount}\n`)
    for (const s of c.standards) process.stdout.write(`  standard ${s.node_id} linked_nodes=${s.linked_nodes}\n`)
    process.stdout.write(`  design nodes: ${c.designNodes.map((d) => `${d.kind}:${d.c}`).join(', ') || 'none'}\n`)
    for (const g of c.gaps) process.stdout.write(`  gap ${g.id}\n`)
    return 0
  }
  if (command === 'sql') {
    const q = positional[1]
    if (!q) throw new Error('sql requires a single read-only SELECT/WITH query')
    printJson(graphReadOnlySql(dbPath, q)); return 0
  }
  usage()
  return 2
}

try { process.exitCode = main() } catch (error) {
  process.stderr.write(`governance-graph: ${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
}

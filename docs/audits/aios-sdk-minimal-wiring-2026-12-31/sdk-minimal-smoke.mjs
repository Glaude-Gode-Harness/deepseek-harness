#!/usr/bin/env node
// Reproducible smoke test for the wired sdk-minimal runtime (P-22 / G-215 / T-920).
//
// Spawns <home>\dsh-sdk-minimal.cmd and performs a real newline-delimited
// JSON-RPC 2.0 handshake over stdio: initialize -> serverInfo, shutdown -> exit.
// It sends NO prompt and never reads or prints credentials; DEEPSEEK_API_KEY is
// not required for this handshake. Evidence only: it writes nothing to the home.
//
// Usage:
//   node sdk-minimal-smoke.mjs --home C:\Users\jason\.dsh-sdk-minimal
//        [--timeout-ms 45000] [--out evidence\handshake.json]
//
// Exit codes: 0 handshake passed; 1 handshake failed; 2 usage/prerequisite error.

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const EXPECTED_SERVER = 'deepseek-harness-sdk-runtime'

function arg(name, fallback) {
  const index = process.argv.indexOf(name)
  if (index === -1) return fallback
  const value = process.argv[index + 1]
  if (value === undefined || value.startsWith('--')) {
    console.error(`${name} requires a value`)
    process.exit(2)
  }
  return value
}

const homeArg = arg('--home', process.env.DSH_SDK_HOME || '')
if (!homeArg) {
  console.error('Usage: node sdk-minimal-smoke.mjs --home <sdk-minimal DSH_HOME> [--timeout-ms <ms>] [--out <file>]')
  process.exit(2)
}
const home = resolve(homeArg)
const launcher = join(home, 'dsh-sdk-minimal.cmd')
const workspace = join(home, 'workspace')
const timeoutMs = Number(arg('--timeout-ms', '45000'))
const outArg = arg('--out', join(HERE, 'evidence', 'handshake.json'))

for (const [label, path] of [['home', home], ['launcher', launcher], ['workspace', workspace]]) {
  if (!existsSync(path)) {
    console.error(`prerequisite missing: ${label} ${path}`)
    process.exit(2)
  }
}

const evidence = {
  schema: 'aios.sdk-minimal-handshake/1',
  checkedAt: new Date().toISOString(),
  home,
  launcher,
  workspace,
  apiKeyPresentInWriterEnv: Boolean(process.env.DEEPSEEK_API_KEY),
  promptSent: false,
  initialize: null,
  shutdown: null,
  exit: null,
  stdoutNonJsonLines: [],
  stderrLines: [],
  verdict: 'fail',
}

// The launcher itself sets DSH_HOME to its own directory and cwd to workspace;
// pass DSH_HOME explicitly too so nothing can fall back to the daily ~/.dsh.
const env = { ...process.env, DSH_HOME: home }
const child = spawn(launcher, [], {
  cwd: home,
  env,
  shell: true,
  windowsHide: true,
  stdio: ['pipe', 'pipe', 'pipe'],
})

const pending = new Map()
let exitInfo = null
let spawnError = null
const exitPromise = new Promise((resolveExit) => {
  child.on('error', (error) => {
    spawnError = String(error)
    resolveExit({ error: spawnError })
  })
  child.on('exit', (code, signal) => {
    exitInfo = { code, signal }
    resolveExit(exitInfo)
  })
})

createInterface({ input: child.stdout }).on('line', (line) => {
  if (!line.trim()) return
  let message
  try {
    message = JSON.parse(line)
  } catch {
    evidence.stdoutNonJsonLines.push(line.slice(0, 300))
    return
  }
  if (message.id !== undefined && pending.has(message.id)) {
    const waiter = pending.get(message.id)
    pending.delete(message.id)
    clearTimeout(waiter.timer)
    if (message.error !== undefined) waiter.reject(new Error(`JSON-RPC error ${message.error.code}: ${message.error.message}`))
    else waiter.resolve(message.result)
  }
})

let stderrBuffer = ''
child.stderr.setEncoding('utf8')
child.stderr.on('data', (chunk) => {
  stderrBuffer += chunk
  if (stderrBuffer.length > 32768) stderrBuffer = stderrBuffer.slice(-32768)
})

function request(method, params) {
  return new Promise((resolveRequest, rejectRequest) => {
    if (exitInfo !== null) {
      rejectRequest(new Error(`runtime exited before ${method} could be sent: ${JSON.stringify(exitInfo)}`))
      return
    }
    const id = `smoke-${method.replaceAll('/', '-')}-1`
    const timer = setTimeout(() => {
      pending.delete(id)
      rejectRequest(new Error(`${method} timed out after ${timeoutMs} ms`))
    }, timeoutMs)
    pending.set(id, { resolve: resolveRequest, reject: rejectRequest, timer })
    const frame = params === undefined
      ? { jsonrpc: '2.0', id, method }
      : { jsonrpc: '2.0', id, method, params }
    child.stdin.write(`${JSON.stringify(frame)}\n`)
  })
}

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms))

async function main() {
  const startedAt = Date.now()
  let initResult
  try {
    initResult = await request('initialize', {
      cwd: workspace,
      provider: 'deepseek-official',
      model: 'deepseek-v4-flash',
    })
  } catch (error) {
    evidence.initialize = { ok: false, error: String(error?.message ?? error) }
    throw error
  }
  evidence.initialize = {
    ok: true,
    elapsedMs: Date.now() - startedAt,
    serverInfo: initResult?.serverInfo ?? null,
    rawResult: initResult,
  }

  try {
    const shutdownResult = await request('shutdown')
    evidence.shutdown = { ok: true, rawResult: shutdownResult }
  } catch (error) {
    evidence.shutdown = { ok: false, error: String(error?.message ?? error) }
    throw error
  }

  child.stdin.end()
  const exited = await Promise.race([exitPromise, sleep(15000).then(() => ({ timedOut: true }))])
  if (exited.timedOut === true) {
    evidence.exit = { timedOut: true, action: 'killed after 15s waiting for exit after stdin close' }
    child.kill()
    await Promise.race([exitPromise, sleep(5000)])
  } else {
    evidence.exit = { timedOut: false, ...exited }
  }
}

let failure = null
try {
  await main()
} catch (error) {
  failure = String(error?.message ?? error)
} finally {
  await Promise.race([exitPromise, sleep(3000)])
  evidence.stderrLines = stderrBuffer.split(/\r?\n/).filter((line) => line.trim().length > 0).slice(-40)
  evidence.exit ??= { timedOut: true, observed: exitInfo }
  if (spawnError) evidence.stderrLines.push(`spawn error: ${spawnError}`)

  const serverName = evidence.initialize?.serverInfo?.name
  const passed = failure === null
    && evidence.initialize?.ok === true
    && serverName === EXPECTED_SERVER
    && evidence.shutdown?.ok === true
    && evidence.exit?.timedOut === false
    && evidence.exit?.code === 0
    && evidence.stdoutNonJsonLines.length === 0
  evidence.verdict = passed ? 'pass' : 'fail'
  if (failure !== null) evidence.error = failure
  else if (!passed) evidence.error = `postcondition failed: serverName=${JSON.stringify(serverName)} exit=${JSON.stringify(evidence.exit)} nonJsonStdout=${evidence.stdoutNonJsonLines.length}`

  mkdirSync(dirname(resolve(outArg)), { recursive: true })
  writeFileSync(resolve(outArg), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8')
  console.log(JSON.stringify({
    verdict: evidence.verdict,
    initialize: evidence.initialize,
    shutdown: evidence.shutdown,
    exit: evidence.exit,
    stderrLineCount: evidence.stderrLines.length,
    stdoutNonJsonLines: evidence.stdoutNonJsonLines.length,
    error: evidence.error,
    evidenceFile: resolve(outArg),
  }, null, 2))
  process.exit(passed ? 0 : 1)
}

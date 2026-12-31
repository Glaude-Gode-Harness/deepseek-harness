/**
 * Containers 宿主模块：容器作为每个 FlowGate 流水线点的 parity 产物。
 *
 * 监听 FlowGate 的引擎就绪与投影状态变化，在每次观察到新的流水线点（阶段 / 门禁 /
 * 门禁检查结果 / 任务与证据摘要）时，把容器存储里的记录写成不可变、带摘要链的
 * `aios.container-artifact/1` 修订，追加到只增账本（默认 `$DSH_HOME/aios/container-artifacts.jsonl`）。
 *
 * 事实来源（只读观察，绝不伪造）：
 * - `.flowgate/config.yaml` / `project.md`（是否已初始化、项目名与摘要）；
 * - `.flowgate/state/ledger.jsonl`（条数、链头 seq 与 MAC —— 不读 key、不验 MAC）；
 * - `.flowgate/changes/<id>/status.json`（stage / lifecycle / gates[].state 与 items[].passed /
 *   tasks[] / reviews[]）以及 `.flowgate/archive/<dir>/status.json`；
 * - `$DSH_HOME/storages/aios_containers.json`（容器记录；只写观察到的字段）。
 *
 * 写入是去重的：材料指纹（容器快照 + 观察到的流水线点 + 门禁观察 + 证据引用）不变时
 * 不追加新修订；账本已有损坏或链校验失败时**停止**追加并写入 /flow doctor 说明。
 * 追加在跨进程文件锁（`<ledger>.lock`，30s 视为陈旧）内进行，避免 dev / dogfood 两个宿主
 * 同时运行时互相覆盖；账本不会把容器存储中的任何密钥写入（容器记录本身不含密钥）。
 *
 * 降级约定：任何失败只记入 `runtime.noteFeature('containers', …)`（/flow doctor 可见），
 * 绝不影响宿主启动、会话或门禁。
 */
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import * as nodePath from 'node:path'
import type { HostRuntime } from '../runtime.js'
import {
  artifactFingerprint,
  buildArtifactRevision,
  loadContainerPipeline,
  parseArtifactLedger,
  parseContainerStore,
  verifyArtifacts,
  type ContainerArtifactRecord,
} from '../../core/containers/artifact.js'
import {
  interpretFlowgateState,
  type FlowgateRawChange,
  type FlowgateRawObservation,
} from '../../core/containers/observe.js'

/** 文件锁超过此毫秒数视为陈旧（持锁进程已退出），可被清理。 */
const LOCK_STALE_MS = 30_000
const DEFAULT_DEBOUNCE_MS = 40
const MAX_DEBOUNCE_MS = 5_000
const FLOWGATE_STATE_DIR = '.flowgate'

interface ArtifactLock {
  path: string
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isAlreadyExists(error: unknown): boolean {
  return isRecord(error) && error.code === 'EEXIST'
}

function processId(): number {
  return (globalThis as { process?: { pid?: number } }).process?.pid ?? 0
}

function clampDebounce(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_DEBOUNCE_MS
  return Math.min(MAX_DEBOUNCE_MS, Math.max(0, Math.round(value)))
}

function resolvePath(runtime: HostRuntime, value: string | undefined, fallback: string): string {
  if (typeof value === 'string' && value.trim() !== '') {
    if (nodePath.isAbsolute(value)) return nodePath.resolve(value)
    const root = runtime.root()
    return root ? nodePath.resolve(root, value) : nodePath.resolve(value)
  }
  return fallback
}

/** `.flowgate/` 的原始文本观察（只读；文件缺失返回 null/空）。 */
export function readFlowgateRaw(root: string): FlowgateRawObservation {
  const dir = nodePath.join(root, FLOWGATE_STATE_DIR)
  const readText = (file: string): string | null => {
    try {
      return existsSync(file) ? readFileSync(file, 'utf8') : null
    } catch {
      return null
    }
  }
  const readStatusDir = (base: string, prefix: string): FlowgateRawChange[] => {
    let entries: { name: string; directory: boolean }[]
    try {
      entries = readdirSync(base, { withFileTypes: true }).map((entry) => ({ name: entry.name, directory: entry.isDirectory() }))
    } catch {
      return []
    }
    const changes: FlowgateRawChange[] = []
    for (const entry of entries.filter((item) => item.directory && !item.name.startsWith('.')).sort((a, b) => a.name.localeCompare(b.name))) {
      const statusFile = nodePath.join(base, entry.name, 'status.json')
      let statusText: string | null = null
      try {
        statusText = readFileSync(statusFile, 'utf8')
      } catch {
        statusText = null
      }
      changes.push({
        id: entry.name,
        statusText,
        statusRef: prefix === '' ? `changes/${entry.name}/status.json` : `${prefix}/${entry.name}/status.json`,
      })
    }
    return changes
  }
  return {
    configText: readText(nodePath.join(dir, 'config.yaml')),
    projectText: readText(nodePath.join(dir, 'project.md')),
    ledgerText: readText(nodePath.join(dir, 'state', 'ledger.jsonl')),
    changes: readStatusDir(nodePath.join(dir, 'changes'), ''),
    archived: readStatusDir(nodePath.join(dir, 'archive'), 'archive'),
  }
}

function acquireLock(ledgerFile: string): ArtifactLock | null {
  const lockPath = `${ledgerFile}.lock`
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const fd = openSync(lockPath, 'wx')
      try {
        writeFileSync(fd, JSON.stringify({ pid: processId(), at: new Date().toISOString() }), 'utf8')
      } finally {
        closeSync(fd)
      }
      return { path: lockPath }
    } catch (error) {
      if (!isAlreadyExists(error)) return null
      try {
        const info = statSync(lockPath)
        if (Date.now() - info.mtimeMs > LOCK_STALE_MS) {
          unlinkSync(lockPath)
          continue
        }
      } catch {
        continue
      }
      return null
    }
  }
  return null
}

function releaseLock(lock: ArtifactLock): void {
  try {
    unlinkSync(lock.path)
  } catch {
    // 锁已不在（例如被陈旧锁清理）：忽略。
  }
}

/** 安装 Containers 宿主模块（在 `src/host/index.ts` 的模块安装顺序末尾调用）。 */
export function installContainers(runtime: HostRuntime): void {
  const config = runtime.config.containers ?? {}
  if (config.enabled === false) return

  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
  const dshHome =
    typeof env?.DSH_HOME === 'string' && env.DSH_HOME.trim() !== '' ? nodePath.resolve(env.DSH_HOME) : nodePath.join(runtime.deps.homeDir(), '.dsh')
  const storeFile = resolvePath(runtime, config.storeFile, nodePath.join(dshHome, 'storages', 'aios_containers.json'))
  const ledgerFile = resolvePath(runtime, config.artifactLedger, nodePath.join(dshHome, 'aios', 'container-artifacts.jsonl'))
  const wantedIds = new Set((config.containerIds ?? []).map((value) => String(value).trim()).filter((value) => value !== ''))
  const debounceMs = clampDebounce(config.debounceMs)
  const recordUninitialized = config.recordUninitialized === true
  const pipeline = loadContainerPipeline()

  const notes = new Set<string>()
  let timer: ReturnType<typeof setTimeout> | null = null
  let running = false
  let rerun = false
  let disposed = false

  function note(message: string): void {
    if (notes.has(message)) return
    notes.add(message)
    runtime.noteFeature('containers', message)
  }

  /** 追加一条修订：写 `.flowgate` 观察到的流水线点；只在锁内、链校验通过后执行。 */
  function syncOnce(): void {
    const root = runtime.root()
    if (!root) return
    const initial = interpretFlowgateState(readFlowgateRaw(root))
    if (!initial.initialized && !recordUninitialized) return

    if (!existsSync(storeFile)) {
      note(`容器产物：未找到容器存储（${storeFile}），跳过自动记录`)
      return
    }
    let containers: Record<string, unknown>[]
    try {
      containers = parseContainerStore(readFileSync(storeFile, 'utf8'))
    } catch (error) {
      note(`容器产物：容器存储无法解析（${errorMessage(error)}），跳过自动记录`)
      return
    }
    const targets =
      wantedIds.size > 0 ? containers.filter((container) => wantedIds.has(String(container.id ?? '')) || wantedIds.has(String(container.name ?? ''))) : containers
    if (targets.length === 0) {
      if (wantedIds.size > 0) note('容器产物：配置的 containerIds 未匹配到容器，跳过自动记录')
      return
    }

    try {
      mkdirSync(nodePath.dirname(ledgerFile), { recursive: true })
    } catch (error) {
      note(`容器产物：无法创建账本目录（${errorMessage(error)}），跳过自动记录`)
      return
    }
    const lock = acquireLock(ledgerFile)
    if (!lock) {
      note('容器产物：账本被另一个宿主进程锁定，本次状态变化跳过，下一次状态变化会重试')
      return
    }
    try {
      // 持锁后重新观察，避免等待锁期间状态已变化而写入旧快照。
      const fresh = interpretFlowgateState(readFlowgateRaw(root))
      let records: ContainerArtifactRecord[] = []
      if (existsSync(ledgerFile)) {
        const parsed = parseArtifactLedger(readFileSync(ledgerFile, 'utf8'))
        if (parsed.problems.length > 0) {
          note(`容器产物：账本校验失败（${parsed.problems[0]}），已停止自动追加`)
          return
        }
        records = parsed.records
      }
      const verified = verifyArtifacts(records)
      if (!verified.ok) {
        note(`容器产物：账本链校验失败（${verified.problems[0]}），已停止自动追加`)
        return
      }

      const recordedAt = runtime.isoNow()
      const nextRecords = [...records]
      const additions: ContainerArtifactRecord[] = []
      for (const container of targets) {
        const containerId = String(container.id ?? '')
        if (containerId === '') continue
        let previous: ContainerArtifactRecord | null = null
        for (let index = nextRecords.length - 1; index >= 0; index -= 1) {
          const candidate = nextRecords[index]
          if (candidate && candidate.containerId === containerId) {
            previous = candidate
            break
          }
        }
        let next: ContainerArtifactRecord
        try {
          next = buildArtifactRevision({
            container,
            flowgate: fresh,
            recordedAt,
            previous,
            flowgateStateDir: FLOWGATE_STATE_DIR,
            pipeline,
          })
        } catch (error) {
          note(`容器产物：无法构建 ${containerId} 的修订（${errorMessage(error)}），跳过该容器`)
          continue
        }
        if (previous && artifactFingerprint(previous) === artifactFingerprint(next)) continue
        additions.push(next)
        nextRecords.push(next)
      }
      if (additions.length === 0) return
      try {
        appendFileSync(ledgerFile, additions.map((record) => `${JSON.stringify(record)}\n`).join(''), 'utf8')
      } catch (error) {
        note(`容器产物：账本追加失败（${errorMessage(error)}）`)
        return
      }
      note(`容器产物自动记录已生效：本进程追加 ${additions.length} 条修订（账本 ${ledgerFile}）`)
    } finally {
      releaseLock(lock)
    }
  }

  function run(): void {
    if (disposed) return
    if (running) {
      rerun = true
      return
    }
    running = true
    try {
      syncOnce()
    } catch (error) {
      note(`容器产物自动记录降级：${errorMessage(error)}`)
    } finally {
      running = false
      if (rerun && !disposed) {
        rerun = false
        schedule()
      }
    }
  }

  function schedule(): void {
    if (disposed || timer !== null) return
    timer = setTimeout(() => {
      timer = null
      run()
    }, debounceMs)
    timer.unref?.()
  }

  runtime.registerEngineReadyHook(() => {
    schedule()
  })
  runtime.registerStateListener(() => {
    schedule()
  })
  runtime.registerDisposer(() => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
      // 卸载前把最后一次观察落盘（仍只做去重与链校验）。
      try {
        run()
      } catch {
        // 卸载阶段的失败不冒泡。
      }
    }
    disposed = true
  })
  if (runtime.engine()) schedule()
}

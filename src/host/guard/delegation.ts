/**
 * 受管控会话里关闭 DSH 原生委派工具（03 §2.4 / H26）。
 *
 * DSH 0.4.0-rc.1 事实（见 docs/compat/0.4.0-rc.1.md）：
 * - `agent.ctx.tools.restrict({ deny })` 仍是 **agent 作用域** 的继承工具掩码：
 *   把 subagent/subagent_fork/workflow/send_message 等原生委派工具从该 agent 的
 *   可见集合拿掉（只过滤继承的全局工具；FlowGate 自己注册的 flow_* 不受影响）；
 * - 0.4 移除了 `presentAs('native')` 与 `schemas()`；枚举当前可见工具改用
 *   `getAll(scope)`。
 * - 0.4 的 `restrict({ deny })` **拒绝任何包含 `run_code` 的过滤器**（抛出
 *   "cannot name reserved PTC program entry"）：`run_code` 是 PTC 程序入口，
 *   不是可 deny 的继承工具。因此这里不把它放进 deny 列表；受管控会话里
 *   `run_code` 由守卫规则 R-DELEGATE 在调用时拒绝（core/rules/builtin.ts），
 *   而 0.4 的每次工具调用（含 PTC 程序发起的带 parent 的嵌套调用）都走
 *   `tools/pre-execute` + `checkGuards`（dsh-tools shared pipeline），所以
 *   守卫仍然覆盖，不依赖 presentAs。
 *
 * 失败降级：restrict 缺失或抛错时只记 doctor 说明；守卫（guard/index.ts）
 * 仍会在调用时拒绝原生委派（R-DELEGATE），因此"关不掉"不等于"能绕过"。
 */
import type { DshAgent, DshContext, DshToolRuntime } from '../adapters/dsh-types.js'
import type { HostRuntime } from '../runtime.js'
import { toAgentError } from '../errors.js'

/** 随插件提供的三个 agent preset id（cordis.patch.yml 中声明；待实测）。 */
export const FLOWGATE_PRESETS = {
  engineering: 'flowgate',
  executor: 'flowgate-executor',
  reviewer: 'flowgate-reviewer',
} as const

export interface DelegationClosure {
  restricted: boolean
  denied: string[]
  reason?: string
}

const closures = new WeakMap<object, DelegationClosure>()

/** 查询某个 agent 的委派关闭结果（doctor 用）。 */
export function delegationClosureOf(agent: DshAgent): DelegationClosure | undefined {
  return closures.get(agent as unknown as object)
}

/** 安装原生委派关闭策略。 */
export function installDelegation(runtime: HostRuntime): void {
  runtime.injectService('tools', (scoped: DshContext) => {
    const tools = scoped.get('tools') as DshToolRuntime | null
    if (!tools) return
    // agent/created：每个 agent（主会话 + FlowGate 派发的子 agent）创建后立刻收紧。
    runtime.onScoped(scoped, 'agent/created', (payload: { agent?: DshAgent }) => {
      const agent = payload?.agent
      if (!agent) return
      void applyDelegationPolicy(runtime, agent, tools).catch((error: unknown) => {
        runtime.markInert('原生委派关闭', error, '关闭原生委派失败；守卫仍会拒绝原生委派工具。')
      })
    })
  })
}

/** 对单个 agent 应用 restrict（可重复调用，结果记录在 WeakMap）。 */
export async function applyDelegationPolicy(
  runtime: HostRuntime,
  agent: DshAgent,
  rootTools?: DshToolRuntime | null,
): Promise<DelegationClosure | undefined> {
  if (!runtime.isEnabled()) return undefined
  // 主会话的引擎可能仍在异步初始化：等它就绪再判断是否受管。
  let engine = runtime.engine()
  if (!engine) {
    engine = await runtime.ensureEngine(agent)
  }
  if (!engine) return undefined
  let managed = false
  try {
    managed = engine.isInitialized()
  } catch {
    managed = false
  }
  if (!managed) return undefined

  const agentTools = (agent.ctx?.get('tools') as DshToolRuntime | null) ?? null
  const closure: DelegationClosure = { restricted: false, denied: [] }
  if (!agentTools) {
    closure.reason = 'agent 作用域没有 tools 服务'
    closures.set(agent as unknown as object, closure)
    runtime.noteFeature('delegation', `无法关闭 ${String(agent.id)} 的原生委派：${closure.reason}`)
    return closure
  }

  // restrict({ deny })：0.4 的 deny 接受任意工具名，但不接受保留的 PTC 入口
  // `run_code`（会抛错）；它由守卫 R-DELEGATE 在调用时拒绝。
  if (typeof agentTools.restrict === 'function') {
    runtime.capabilities.toolsRestrict = true
    const candidates = runtime.deps.core.blockedDelegationTools().filter((name) => name !== 'run_code')
    let visibleNames = new Set<string>()
    try {
      // 0.4：getAll(scope) 列出根上声明的条目（scope = agent 对象）；scoped ctx 上
      // 无参调用同理。取不到可见集合时退回对候选名逐个 deny（0.4 deny 接受任意名）。
      const visible = (rootTools?.getAll?.(agent) ?? agentTools.getAll?.() ?? []) as readonly { name: string }[]
      visibleNames = new Set(visible.map((schema) => schema.name))
    } catch {
      visibleNames = new Set<string>()
    }
    const filtered = visibleNames.size > 0 ? candidates.filter((name) => visibleNames.has(name)) : candidates
    const accepted: string[] = []
    let lastError: string | undefined
    const tryRestrict = (names: string[]): boolean => {
      if (names.length === 0) return false
      try {
        const dispose = agentTools.restrict?.({ deny: names })
        if (typeof dispose === 'function') runtime.registerDisposer(dispose)
        accepted.push(...names)
        return true
      } catch (error) {
        lastError = toAgentError(error).error
        return false
      }
    }
    if (!tryRestrict(filtered)) {
      for (const name of candidates) {
        if (accepted.includes(name)) continue
        tryRestrict([name])
      }
    }
    closure.denied = accepted
    closure.restricted = accepted.length > 0
    if (accepted.length === 0) {
      closure.reason = lastError ?? '原生委派工具当前不可见（可能已被其他插件关闭）'
    }
  } else {
    closure.reason = '宿主 tools 服务没有 restrict 方法'
  }

  closures.set(agent as unknown as object, closure)
  if (closure.restricted) {
    runtime.noteFeature('delegation', `已关闭 ${String(agent.id)} 的原生委派工具：${closure.denied.join('、')}`)
  } else if (closure.reason) {
    runtime.noteFeature('delegation', `未能关闭 ${String(agent.id)} 的原生委派：${closure.reason}`)
  }
  return closure
}

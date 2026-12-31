/**
 * DSH 0.4.0-rc.1 兼容回归（B1/B2/B4/B5 的单元级证据）。
 *
 * - B1：`appendPluginRecord` 0.4 起从 `@deepseek-ai/dsh-session` 移到
 *   `@deepseek-ai/dsh-session-store`；适配器必须能从新家取到它。
 * - B2：`ctx.subagents.list()` 被移除，provider 发现走 `getProvider(name)`。
 * - B4：`outputSchema` / `SubagentResult.structured` 被移除，结构化结论改为
 *   从最终 assistant 文本提取 JSON（fail-closed）。
 * - B5：`tools.presentAs` / `tools.schemas` 被移除（`getAll` 取代），
 *   `tools.restrict` 拒绝保留的 PTC 入口 `run_code`。
 */
import { afterEach, describe, expect, it } from 'vitest'
import { loadPluginSessionApi, resetPluginSessionApiForTest } from '../../src/host/adapters/session-record.js'
import { extractStructuredOutput, outputText } from '../../src/host/adapters/structured-output.js'
import { REVIEW_OUTPUT_SCHEMA, reviewCapability } from '../../src/host/review/index.js'
import { EXECUTOR_OUTPUT_SCHEMA } from '../../src/host/dispatch/index.js'
import { resetHostPluginForTest } from '../../src/host/index.js'
import { createFakeSubagents, createFakeToolRuntime } from '../../src/host/testing/fake-ctx.js'
import { flush, setupPlugin, type PluginHarness } from './helpers.js'

let harness: PluginHarness | null = null

afterEach(async () => {
  await flush(4)
  if (harness) {
    await harness.cleanup()
    harness = null
  }
  resetHostPluginForTest()
  resetPluginSessionApiForTest(undefined as never)
})

describe('B1 会话插件记录 API（0.4：dsh-session-store）', () => {
  it('@deepseek-ai/dsh-session 不再导出 appendPluginRecord；@deepseek-ai/dsh-session-store 导出它', async () => {
    const legacy = (await import('@deepseek-ai/dsh-session')) as { appendPluginRecord?: unknown }
    expect(typeof legacy.appendPluginRecord).toBe('undefined')
    const store = (await import('@deepseek-ai/dsh-session-store')) as { appendPluginRecord?: unknown }
    expect(typeof store.appendPluginRecord).toBe('function')
  })

  it('loadPluginSessionApi 从 dsh-session-store 动态加载到 appendPluginRecord', async () => {
    resetPluginSessionApiForTest(undefined as never)
    const api = await loadPluginSessionApi()
    expect(api).not.toBeNull()
    expect(typeof api?.appendPluginRecord).toBe('function')
  })
})

describe('B2 provider 发现（getProvider 取代 list）', () => {
  it('假 subagents 没有 list()，只有 getProvider()；reviewCapability 仍能发现 spawn', async () => {
    const subagents = createFakeSubagents()
    expect((subagents as unknown as { list?: unknown }).list).toBeUndefined()
    expect(typeof subagents.getProvider).toBe('function')
    harness = await setupPlugin({ services: { subagents } })
    expect(reviewCapability(harness.runtime)).toEqual({ available: true, provider: 'spawn' })
  })

  it('只有 local / fork provider 时按优先级回落，而不是报不可用', async () => {
    const local = createFakeSubagents({ providers: ['local'] })
    harness = await setupPlugin({ services: { subagents: local } })
    expect(reviewCapability(harness.runtime)).toEqual({ available: true, provider: 'local' })
    await harness.cleanup()
    harness = null
    resetHostPluginForTest()
    const fork = createFakeSubagents({ providers: ['fork'] })
    harness = await setupPlugin({ services: { subagents: fork } })
    expect(reviewCapability(harness.runtime)).toEqual({ available: true, provider: 'fork' })
  })

  it('没有任何注册 provider 时返回不可用并给出原因', async () => {
    const subagents = createFakeSubagents({ providers: [] })
    harness = await setupPlugin({ services: { subagents } })
    const capability = reviewCapability(harness.runtime)
    expect(capability.available).toBe(false)
    expect(capability.reason).toContain('provider')
  })
})

describe('B4 文本 JSON 提取（outputSchema/structured 移除后的替代契约）', () => {
  const blocks = (text: string) => [{ type: 'text', text }]

  it('整段文本就是 JSON 时直接解析', () => {
    expect(extractStructuredOutput(blocks(JSON.stringify({ verdict: 'pass', summary: 'ok' })))).toEqual({ verdict: 'pass', summary: 'ok' })
  })

  it('支持 ```json 围栏与前后说明文字', () => {
    const text = ['结论如下：', '```json', JSON.stringify({ verdict: 'changes-required', summary: 'x', findings: [] }), '```', '完毕'].join('\n')
    expect(extractStructuredOutput(blocks(text))).toMatchObject({ verdict: 'changes-required', summary: 'x' })
  })

  it('支持无围栏、JSON 前后带文字；多个对象取最后一个', () => {
    const text = '先看示例 {"draft":true}，最终结论：{"verdict":"pass","summary":"最终"}'
    expect(extractStructuredOutput(blocks(text))).toEqual({ verdict: 'pass', summary: '最终' })
  })

  it('空输出 / 非 JSON / JSON 数组 / 截断 JSON 均返回 null（调用方 fail-closed）', () => {
    expect(extractStructuredOutput([])).toBeNull()
    expect(extractStructuredOutput(blocks('看起来没问题'))).toBeNull()
    expect(extractStructuredOutput(blocks('[{"verdict":"pass"}]'))).toBeNull()
    expect(extractStructuredOutput(blocks('{"verdict":"pass","summary":"截断'))).toBeNull()
  })

  it('多 text 块按换行拼接，非 text 块被忽略', () => {
    const output = [{ type: 'text', text: '{"verdict":"pass",' }, { type: 'image', text: 'ignored' }, { type: 'text', text: '"summary":"ok"}' }]
    expect(outputText(output)).toContain('"verdict"')
    expect(extractStructuredOutput(output)).toEqual({ verdict: 'pass', summary: 'ok' })
  })

  it('两个 schema 的必填字段仍是代码侧归一化的契约（review: verdict+summary；executor: summary）', () => {
    expect(REVIEW_OUTPUT_SCHEMA.required).toEqual(['verdict', 'summary'])
    expect(EXECUTOR_OUTPUT_SCHEMA.required).toEqual(['summary'])
    expect((REVIEW_OUTPUT_SCHEMA.properties as Record<string, unknown>).verdict).toBeDefined()
    expect((EXECUTOR_OUTPUT_SCHEMA.properties as Record<string, unknown>).summary).toBeDefined()
  })
})

describe('B5 工具运行时形状（presentAs/schemas 移除，restrict 拒绝 run_code）', () => {
  it('0.4 形状的假 tools 没有 presentAs/schemas，有 getAll；restrict 对 run_code 抛错', () => {
    const tools = createFakeToolRuntime({ schemas: [] })
    expect((tools as unknown as { presentAs?: unknown }).presentAs).toBeUndefined()
    expect((tools as unknown as { schemas?: unknown }).schemas).toBeUndefined()
    expect(typeof tools.getAll).toBe('function')
    expect(() => tools.restrict?.({ deny: ['run_code'] })).toThrow(/run_code/)
    expect(() => tools.restrict?.({ deny: ['subagent'] })).not.toThrow()
  })

  it('受管控会话的 deny 列表不含 run_code（否则 0.4 会抛错导致原生委派关不掉）', async () => {
    harness = await setupPlugin()
    const deny = harness.tools.state.restrictions[0]?.deny ?? []
    expect(deny).toContain('subagent')
    expect(deny).not.toContain('run_code')
    // run_code 仍由守卫规则 R-DELEGATE 在调用时拒绝（core 规则测试覆盖），
    // 且 tools/pre-execute + guard 对每次调用（含 PTC 嵌套调用）都生效。
  })
})

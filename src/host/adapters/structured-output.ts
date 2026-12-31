/**
 * 从子 agent 最终输出里提取结构化结论（DSH 0.4.0-rc.1 兼容层）。
 *
 * 0.4.0-rc.1 的 `ctx.subagents.startActivation` 不再接受 `outputSchema`，
 * `SubagentResult` 也移除了 `structured`；子 agent 只回传最终 assistant 文本
 * （`output: ContentBlock[]`）。FlowGate 的执行者摘要 / 审查结论因此改为
 * **文本里的 JSON 对象约定**：
 * - 提示词要求子 agent 最后一条消息只输出一个符合 JSON Schema 的 JSON 对象；
 * - 这里按「整段文本 → 最后一个 ``` 代码块 → 最后一个配对花括号对象」的顺序解析，
 *   容忍模型在 JSON 前后带上少量说明文字或 markdown 围栏；
 * - 解析失败返回 null，由调用方按原有降级语义处理（审查判 changes-required，
 *   执行者摘要回退占位文案）。
 */
import type { DshContentBlock } from './dsh-types.js'

/** 取最终输出里的纯文本（多个 text 块用换行连接）。 */
export function outputText(output: readonly DshContentBlock[] | null | undefined): string {
  if (!Array.isArray(output)) return ''
  return output
    .filter((block) => block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string')
    .map((block) => String(block.text))
    .join('\n')
    .trim()
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
  return null
}

/** 尝试把文本整体解析为 JSON；返回是否合法 JSON 以及值（数组/标量不视为对象）。 */
function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  const trimmed = text.trim()
  if (trimmed === '') return { ok: false }
  try {
    return { ok: true, value: JSON.parse(trimmed) as unknown }
  } catch {
    return { ok: false }
  }
}

function parseObject(text: string): Record<string, unknown> | null {
  const parsed = parseJson(text)
  return parsed.ok ? asObject(parsed.value) : null
}

/** 围栏代码块内容（```json ... ``` / ``` ... ```）。 */
function fencedBlocks(text: string): string[] {
  const blocks: string[] = []
  const pattern = /```[A-Za-z0-9_-]*[ \t]*\r?\n?([\s\S]*?)```/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    if (typeof match[1] === 'string' && match[1].trim() !== '') blocks.push(match[1])
  }
  return blocks
}

/** 扫描顶层配对的 {...} 片段（正确处理字符串与转义）。 */
function balancedObjects(text: string): string[] {
  const objects: string[] = []
  let depth = 0
  let start = -1
  let inString = false
  let escaped = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      continue
    }
    if (char === '{') {
      if (depth === 0) start = index
      depth += 1
    } else if (char === '}') {
      if (depth > 0) {
        depth -= 1
        if (depth === 0 && start >= 0) {
          objects.push(text.slice(start, index + 1))
          start = -1
        }
      }
    }
  }
  return objects
}

/**
 * 从子 agent 最终输出提取 JSON 对象；找不到可解析对象时返回 null。
 * 多个候选时优先取靠后的（模型通常把最终结论放在最后）。
 */
export function extractStructuredOutput(output: readonly DshContentBlock[] | null | undefined): Record<string, unknown> | null {
  const text = outputText(output)
  if (text === '') return null
  // 1) 整段文本就是 JSON：合法 JSON 但不是对象（数组/标量）属于畸形结论，直接
  //    判失败（返回 null），不再从里面"捞"嵌套对象，避免把数组/歧义输出当通过。
  const direct = parseJson(text)
  if (direct.ok) return asObject(direct.value)
  // 2) 围栏代码块：取最后一个能整体解析为 JSON 的块；非对象同样判失败。
  const fenced = fencedBlocks(text)
  for (let index = fenced.length - 1; index >= 0; index -= 1) {
    const parsed = parseJson(fenced[index] as string)
    if (parsed.ok) return asObject(parsed.value)
  }
  // 3) 无围栏但前后带说明文字：扫描顶层配对对象，取最后一个可解析的。
  const balanced = balancedObjects(text)
  for (let index = balanced.length - 1; index >= 0; index -= 1) {
    const parsed = parseObject(balanced[index] as string)
    if (parsed) return parsed
  }
  return null
}

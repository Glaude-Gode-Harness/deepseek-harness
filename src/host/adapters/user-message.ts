import { randomUUID } from 'node:crypto'
import type { DshUserMessage } from './dsh-types.js'

/**
 * Build a DSH 0.4 UserMessage for FlowGate runtime-context notices.
 *
 * DSH 0.4 persists injected messages verbatim and projects them from the inbox
 * on reload; every message must carry a stable non-empty `id` and `role: 'user'`.
 * Passing only `{ content, source }` writes an inbox record that fails
 * projection with `["next-step", 0] Invalid input`.
 */
export function runtimeContextMessage(text: string): DshUserMessage {
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text }],
    source: { kind: 'runtime-context', form: 'relay' },
  }
}

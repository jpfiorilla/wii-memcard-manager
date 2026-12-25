/**
 * A question being answered by Claude Code. It runs as its own program, so it reaches the clip the way any AI app does:
 * through electron/mcp, over the socket. The token says which question it's for, and so what it can look at.
 */
import crypto from 'node:crypto'
import type { ToolsDescription } from '../../mcp/tools'
import { runChatTool, toolsFor } from './tools'

type At = Parameters<typeof runChatTool>[2]
const sessions = new Map<string, At & { onLook?: (what: string) => void }>()

export function openSession(at: At & { onLook?: (what: string) => void }) {
  const token = crypto.randomUUID()
  sessions.set(token, at)
  return { token, close: () => void sessions.delete(token) }
}

const sessionOf = (token: string) => {
  const s = sessions.get(token)
  if (!s) throw new Error('That question is over.')
  return s
}

export function describeSession(token: string): ToolsDescription {
  const { level } = sessionOf(token)
  return {
    instructions: '',
    tools: toolsFor(level).map((t) => ({ name: t.name, title: t.name, description: t.description, inputSchema: t.input_schema, annotations: {} })),
  }
}

export async function runInSession(token: string, tool: string, args: unknown): Promise<string> {
  const s = sessionOf(token)
  const before = s.trail.looked.length
  try {
    return await runChatTool(tool, args, s)
  } finally {
    if (s.trail.looked.length > before) s.onLook?.(s.trail.looked[s.trail.looked.length - 1])
  }
}

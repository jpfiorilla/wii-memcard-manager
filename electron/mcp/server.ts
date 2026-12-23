/**
 * The MCP server an AI app starts. It holds nothing itself: each call goes to the running Wii Memcard
 * Manager over a local socket, so the window, the card and the AI app never disagree.
 * Bundled to one file by scripts/prepare-mcp.mjs.
 */
import net from 'node:net'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { INSTRUCTIONS, TOOLS, socketPath, type ToolName, type ToolReply } from './tools'

declare const __APP_VERSION__: string

const TIMEOUT_MS = 120_000

function ask(tool: ToolName, args: unknown): Promise<ToolReply> {
  return new Promise((resolve) => {
    const socket = net.connect(socketPath())
    let text = ''
    const finish = (r: ToolReply) => {
      socket.destroy()
      resolve(r)
    }
    socket.setEncoding('utf8')
    socket.setTimeout(TIMEOUT_MS, () => finish({ ok: false, error: 'Wii Memcard Manager took too long to answer.' }))
    socket.on('connect', () => socket.write(JSON.stringify({ tool, args }) + '\n'))
    socket.on('data', (chunk) => {
      text += chunk
      if (text.endsWith('\n')) finish(JSON.parse(text) as ToolReply)
    })
    socket.on('error', () => finish({ ok: false, error: "Wii Memcard Manager isn't open. Ask the user to open it, then try again." }))
    socket.on('close', () => finish({ ok: false, error: 'Wii Memcard Manager closed before it answered.' }))
  })
}

const server = new McpServer({ name: 'wii-memcard-manager', version: __APP_VERSION__ }, { instructions: INSTRUCTIONS })
for (const [name, t] of Object.entries(TOOLS)) {
  server.registerTool(
    name,
    { title: t.title, description: t.description, inputSchema: t.input, annotations: { ...t.annotations, openWorldHint: false } },
    async (args: unknown) => {
      const r = await ask(name as ToolName, args)
      return r.ok
        ? { content: [{ type: 'text' as const, text: JSON.stringify(r.result) }] }
        : { content: [{ type: 'text' as const, text: r.error }], isError: true }
    },
  )
}
await server.connect(new StdioServerTransport())

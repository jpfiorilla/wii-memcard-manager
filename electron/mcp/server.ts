/**
 * The MCP server an AI app starts. It holds nothing itself: each call goes to the running Wii Memcard
 * Manager over a local socket, so the window, the card and the AI app never disagree. The running app also
 * says which tools there are, so an update to it doesn't mean installing this again.
 * Bundled to one file by scripts/prepare-mcp.mjs.
 */
import net from 'node:net'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { DESCRIBE, describeTools, socketPath, type ToolReply, type ToolsDescription } from './tools'

declare const __APP_VERSION__: string

const TIMEOUT_MS = 120_000
const HELLO_TIMEOUT_MS = 1_500
const HELLO_EVERY_MS = 5_000

function ask(tool: string, args: unknown, timeout = TIMEOUT_MS): Promise<ToolReply> {
  return new Promise((resolve) => {
    const socket = net.connect(socketPath())
    let text = ''
    const finish = (r: ToolReply) => {
      socket.destroy()
      resolve(r)
    }
    socket.setEncoding('utf8')
    socket.setTimeout(timeout, () => finish({ ok: false, error: 'Wii Memcard Manager took too long to answer.' }))
    socket.on('connect', () => socket.write(JSON.stringify({ tool, args, chat: process.env.WMM_CHAT }) + '\n'))
    socket.on('data', (chunk) => {
      text += chunk
      if (text.endsWith('\n')) finish(JSON.parse(text) as ToolReply)
    })
    socket.on('error', () => finish({ ok: false, error: "Wii Memcard Manager isn't open. Ask the user to open it, then try again." }))
    socket.on('close', () => finish({ ok: false, error: 'Wii Memcard Manager closed before it answered.' }))
  })
}

/**
 * With WMM_CHAT set, this was started for one question in the app's own Chat tab, and gets that question's tools.
 * What the running app can do, or null when it isn't open. It also tells the app that something is connected.
 */
async function hello(): Promise<ToolsDescription | null> {
  const r = await ask(DESCRIBE, {}, HELLO_TIMEOUT_MS)
  return r.ok ? (r.result as ToolsDescription) : null
}

const first = await hello()
let known = first ?? describeTools()

const server = new Server({ name: 'wii-memcard-manager', version: __APP_VERSION__ }, { capabilities: { tools: { listChanged: true } }, instructions: known.instructions })
server.setRequestHandler(ListToolsRequestSchema, async () => {
  known = (await hello()) ?? known
  return { tools: known.tools }
})
server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
  const r = await ask(params.name, params.arguments ?? {})
  return r.ok ? { content: [{ type: 'text' as const, text: typeof r.result === 'string' ? r.result : JSON.stringify(r.result) }] } : { content: [{ type: 'text' as const, text: r.error }], isError: true }
})
await server.connect(new StdioServerTransport())

if (!first) {
  const timer = setInterval(async () => {
    const now = await hello()
    if (!now) return
    clearInterval(timer)
    known = now
    await server.sendToolListChanged().catch(() => {})
  }, HELLO_EVERY_MS)
  timer.unref()
}

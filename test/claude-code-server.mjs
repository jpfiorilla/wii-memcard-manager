/** electron/mcp/server.ts without the bundling, for tests. */
import net from 'node:net'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'

const ask = (tool, args) =>
  new Promise((resolve) => {
    let text = ''
    const s = net.connect(process.env.SOCKET, () => s.write(JSON.stringify({ tool, args, chat: process.env.WMM_CHAT }) + '\n'))
    s.setEncoding('utf8').on('data', (t) => (text += t)).on('end', () => {
      const r = JSON.parse(text)
      resolve(r.ok ? r.result : r.error)
    })
  })
const server = new Server({ name: 'test', version: '1' }, { capabilities: { tools: {} } })
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: (await ask('__describe', {})).tools }))
server.setRequestHandler(CallToolRequestSchema, async ({ params }) => ({ content: [{ type: 'text', text: await ask(params.name, params.arguments) }] }))
await server.connect(new StdioServerTransport())

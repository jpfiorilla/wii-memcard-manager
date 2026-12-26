/**
 * Lets an AI app on this computer work with the scenarios. It listens on a socket only this user can
 * open (never the network); the MCP server in electron/mcp/ is what connects to it.
 */
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { BrowserWindow, app, clipboard, ipcMain, shell } from 'electron'
import { DESCRIBE, describeTools, socketPath, type ToolReply, type ToolRequest } from '../../mcp/tools'
import { during } from '../activity'
import { log } from '../log'
import { track } from '../usage'
import { sawApp } from '../chat/store'
import { describeSession, runInSession } from '../chat/session'
import { runToolForApp } from './actions'

const MAX_REQUEST = 1_000_000

async function answer(line: string): Promise<ToolReply> {
  try {
    const { tool, args, chat } = JSON.parse(line) as ToolRequest
    if (chat) return { ok: true, result: tool === DESCRIBE ? describeSession(chat) : await runInSession(chat, tool, args) }
    if (await sawApp()) for (const w of BrowserWindow.getAllWindows()) w.webContents.send('chat:connected')
    if (tool === DESCRIBE) return { ok: true, result: describeTools() }
    track('flow', `AI app: ${tool}`)
    log.info(`[assistant] ${tool}`, args)
    return { ok: true, result: await during('Doing what a connected app asked', () => runToolForApp(tool, args)) }
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e)
    log.warn(`[assistant] ${error}`)
    return { ok: false, error }
  }
}

/** One at a time, so two requests can't change the same scenario at once. */
let last: Promise<unknown> = Promise.resolve()

function serve(socket: net.Socket) {
  let text = ''
  socket.setEncoding('utf8')
  socket.on('error', () => socket.destroy())
  socket.on('data', (chunk) => {
    text += chunk
    if (text.length > MAX_REQUEST) return void socket.destroy()
    const end = text.indexOf('\n')
    if (end < 0) return
    const line = text.slice(0, end)
    text = ''
    last = last.then(async () => {
      const reply = await answer(line)
      if (!socket.destroyed) socket.end(JSON.stringify(reply) + '\n')
    })
  })
}

export function startAssistant() {
  const at = socketPath()
  if (process.platform !== 'win32') {
    fs.mkdirSync(path.dirname(at), { recursive: true, mode: 0o700 })
    fs.chmodSync(path.dirname(at), 0o700)
    fs.rmSync(at, { force: true }) // left over from a crash; only one copy of the app runs at a time
  }
  const server = net.createServer(serve)
  server.on('error', (e) => log.warn('[assistant] not listening', e))
  server.listen(at, () => log.info(`[assistant] listening at ${at}`))
  app.on('will-quit', () => server.close())
}

export const mcpDir = () => (app.isPackaged ? path.join(process.resourcesPath, 'mcp') : path.join(process.env.APP_ROOT!, 'build/mcp'))

/** For AI apps that take a config: runs the server with this app's own Node, so nothing else is needed. */
const otherAppConfig = () =>
  JSON.stringify(
    {
      mcpServers: {
        'wii-memcard-manager': {
          command: process.execPath,
          args: [path.join(mcpDir(), 'server.mjs')],
          env: { ELECTRON_RUN_AS_NODE: '1' },
        },
      },
    },
    null,
    2,
  )

export function registerAssistantIpc() {
  /** Opens the bundled extension, which makes the Claude app offer to install it. */
  ipcMain.handle('assistant:connectClaude', async () => {
    const error = await shell.openPath(path.join(mcpDir(), 'Wii Memcard Manager.mcpb'))
    if (error) log.warn(`[assistant] could not open the Claude extension: ${error}`)
    return !error
  })
  ipcMain.handle('assistant:copyConfig', () => clipboard.writeText(otherAppConfig()))
}

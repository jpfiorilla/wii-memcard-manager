/**
 * Asks the questions Claude got wrong once again, and checks each answer against what the user said about it. The app keeps
 * them in its own folder, next to the notes, since they're about somebody's games. What it's been taught goes along,
 * the way it does in the app.
 *
 * With ANTHROPIC_API_KEY it uses that. Without it, the Claude Code on this computer: npm run test:chat -- askAgain
 */
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import Anthropic from '@anthropic-ai/sdk'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MODEL, askClaude, type Question } from '../../electron/main/chat/ask'
import { askClaudeCode, environment, findClaude } from '../../electron/main/chat/claudeCode'
import { describeSession, runInSession } from '../../electron/main/chat/session'
import { describeNotes } from '../../electron/main/chat/store'
import type { Reach } from '../../electron/main/chat/tools'
import type { AskAgain, Note } from '../../electron/main/chat/types'
import type { Scene } from '../../electron/main/preview/scene'
import { DESCRIBE } from '../../electron/mcp/tools'

const TIMES = Number(process.env.TIMES ?? 1)
const HOME = os.homedir()
const APP_DATA = { darwin: path.join(HOME, 'Library/Application Support'), win32: process.env.APPDATA ?? '' }[process.platform as string] ?? path.join(HOME, '.config')
const DIR = process.env.WMM_CHAT_DIR ?? path.join(APP_DATA, 'Wii Memcard Manager', 'chat')

const read = <T>(file: string, otherwise: T): T => (fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as T) : otherwise)
const folder = path.join(DIR, 'ask-again')
const questions = (fs.existsSync(folder) ? fs.readdirSync(folder) : []).filter((f) => f.endsWith('.json')).map((f) => read<AskAgain & { scene: Scene }>(path.join(folder, f), null as never))
const notes = describeNotes(read<Note[]>(path.join(DIR, 'notes.json'), []), 'clip')

const key = process.env.ANTHROPIC_API_KEY
const reach: Reach = {
  listScenarios: async () => [],
  readScenario: async (id) => ({ name: id, scene: null }),
  addNote: async (text, clips) => ({ id: 'n', text, clips, date: '' }),
  deleteNote: async () => true,
}

const JUDGE = `You check a coach's answer about a clip of Super Smash Bros. Melee. A player corrected an earlier answer to the same question. Say whether the new answer takes the correction into account: it brings up what they said where it matters, or explains from the clip why it doesn't fit here. It fails when it leaves it out or goes against it without a reason. Start with exactly YES or NO, then one sentence saying why.`
const forJudge = (q: AskAgain, answer: string) => `Question: ${q.question}\n\nWhat the player said about the earlier answer: ${q.correction}\n\nNew answer: ${answer}`

/** Claude Code reaches the clip through a socket, which is the app's when the app asks. */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wmm-ask-'))
const socket = process.platform === 'win32' ? `\\\\.\\pipe\\wmm-ask-${process.pid}` : path.join(dir, 's')
const server = net.createServer((c) =>
  c.setEncoding('utf8').on('data', async (line: string) => {
    const { tool, args, chat } = JSON.parse(line)
    const reply = await (async () => (tool === DESCRIBE ? describeSession(chat) : runInSession(chat, tool, args)))().then((result) => ({ ok: true, result }), (e: Error) => ({ ok: false, error: e.message }))
    c.end(JSON.stringify(reply) + '\n')
  }),
)

async function ask(q: Omit<Question, 'client'>) {
  if (key) return askClaude({ ...q, client: new Anthropic() })
  return askClaudeCode(q, { cwd: dir, server: { command: process.execPath, args: [path.resolve('test/claude-code-server.mjs')], env: { SOCKET: socket } } })
}

async function judge(prompt: string): Promise<string> {
  if (key) {
    const m = await new Anthropic().messages.create({ model: MODEL, max_tokens: 1000, system: JUDGE, messages: [{ role: 'user', content: prompt }] })
    return m.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim()
  }
  const bin = (await findClaude())!
  const run = promisify(execFile)(bin, ['-p', '--system-prompt', JUDGE, '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--no-session-persistence', prompt], { env: environment(bin), cwd: dir })
  // It waits for more otherwise.
  run.child.stdin?.end()
  return (await run).stdout.trim()
}

describe.skipIf(!questions.length)('questions it got wrong once', () => {
  beforeAll(async () => {
    if (!key && !(await findClaude())) throw new Error('This needs ANTHROPIC_API_KEY, or Claude Code signed in.')
    await new Promise<void>((r) => server.listen(socket, r))
  })
  afterAll(() => {
    server.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  it.each(questions.flatMap((q) => Array.from({ length: TIMES }, (_, i) => ({ ...q, time: i + 1 }))))('$clip: $question ($time)', async ({ scene, ...q }) => {
    const { answer } = await ask({ scene, name: q.clip, level: 'clip', notes, earlier: [], question: q.question, frame: q.frame, reach })
    const verdict = await judge(forJudge(q, answer))
    console.log(`\n${q.clip}, frame ${q.frame}: ${q.question}\n  You said: ${q.correction}\n  Now: ${answer}\n  ${verdict}`)
    expect(verdict).toMatch(/^YES\b/)
  })
})
if (!questions.length) it('has nothing to ask again yet', () => console.log(`Nothing in ${folder}. Correct an answer in the Chat tab and press Remember, or mark one wrong and say why.`))

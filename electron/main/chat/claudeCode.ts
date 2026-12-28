/**
 * Answers in the Chat tab from the Claude Code on this computer, run as Anthropic publishes it, with the sign-in it already has.
 *
 * Only for someone using their own copy: it's off until they switch it on themselves (see canUsePlan in store.ts), and this
 * app never offers it. Anthropic doesn't let an app offer Claude sign-in or plan usage to the people who use it without
 * approval, so don't make this the default or add a sign-in button without getting that first.
 * https://code.claude.com/docs/en/legal-and-compliance
 */
import { execFile, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { log } from '../log'
import type { Answer, Question } from './ask'
import { knownNumbers, uncheckedNumbers } from './check'
import { clipContext, fixDraft } from './context'
import { unpointed, withMoveNames } from './pointed'
import { systemPrompt } from './prompt'
import { openSession } from './session'
import { newTrail, toolsFor } from './tools'
import type { Turn } from './types'

const run = promisify(execFile)
const SERVER = 'clip'
const LOOKUP_MS = 10_000
const EARLIER_TURNS = 8

export type PlanStatus = 'missing' | 'signedOut' | 'ready'

/** Signed out of the plan, so asking again won't help until that changes. */
export class SignedOut extends Error {}

/** Without API keys meant for other programs, which it would use and bill instead of his plan. */
export function environment(bin: string): NodeJS.ProcessEnv {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ANTHROPIC_|ELECTRON_)/.test(k)))
  // An npm install needs the node beside it, which apps opened from the Dock don't have on their path.
  return { ...env, PATH: [path.dirname(bin), env.PATH].filter(Boolean).join(path.delimiter) } as unknown as NodeJS.ProcessEnv
}

let found: string | null = null
export async function findClaude(): Promise<string | null> {
  if (found && fs.existsSync(found)) return found
  const home = os.homedir()
  const isWindows = process.platform === 'win32'
  const usual = isWindows
    ? [path.join(home, '.local/bin/claude.exe')]
    : [path.join(home, '.local/bin/claude'), '/opt/homebrew/bin/claude', '/usr/local/bin/claude', path.join(home, '.claude/local/claude')]
  found = usual.find((f) => fs.existsSync(f)) ?? null
  if (found) return found
  try {
    // Wherever his own terminal would find it.
    const { stdout } = isWindows ? await run('where', ['claude.exe'], { timeout: LOOKUP_MS }) : await run(process.env.SHELL || '/bin/zsh', ['-ilc', 'command -v claude'], { timeout: LOOKUP_MS })
    found = stdout.split('\n').map((l) => l.trim()).findLast((l) => path.isAbsolute(l) && fs.existsSync(l)) ?? null
  } catch {
    found = null
  }
  return found
}

let isReady = false
export async function planStatus(): Promise<PlanStatus> {
  // Looked for again until it works, since he may be installing it right now.
  if (!isReady) found = null
  const bin = await findClaude()
  if (!bin) return 'missing'
  if (isReady) return 'ready'
  // It exits with 1 when signed out, and still says so.
  const { stdout } = await run(bin, ['auth', 'status'], { env: environment(bin), timeout: LOOKUP_MS }).catch((e: { stdout?: string }) => ({ stdout: e.stdout ?? '' }))
  try {
    isReady = (JSON.parse(stdout) as { loggedIn?: boolean }).loggedIn === true
  } catch {
    isReady = false
  }
  return isReady ? 'ready' : 'signedOut'
}

type Line =
  | { type: 'result'; is_error: boolean; result?: string; subtype: string }
  | { type: 'assistant'; error?: string }
  | { type: 'system'; subtype: string; mcp_servers?: { name: string; status: string }[] }
  | { type: 'user' | 'stream_event' }

export type Runner = { bin: string; /** Before its own, for tests. */ flags?: string[]; env: NodeJS.ProcessEnv; cwd: string; server: { command: string; args: string[]; env: Record<string, string> } }

/** One run of it: everything it may use is given here, and nothing else of his is loaded. Without a token it has nothing to look things up with. */
function runOnce(r: Runner, token: string | null, system: string, tools: string[], prompt: string, signal?: AbortSignal): Promise<string> {
  const mcp = { mcpServers: token === null ? {} : { [SERVER]: { type: 'stdio', command: r.server.command, args: r.server.args, env: { ...r.server.env, WMM_CHAT: token } } } }
  const args = [
    '-p',
    '--output-format', 'stream-json',
    '--verbose',
    '--system-prompt', system,
    '--mcp-config', JSON.stringify(mcp),
    '--strict-mcp-config',
    '--tools', '',
    ...(tools.length ? ['--allowedTools', tools.map((t) => `mcp__${SERVER}__${t}`).join(',')] : []),
    '--permission-mode', 'dontAsk',
    '--setting-sources', '',
    '--disable-slash-commands',
    '--no-session-persistence',
  ]
  return new Promise((resolve, reject) => {
    const child = spawn(r.bin, [...(r.flags ?? []), ...args], { env: r.env, cwd: r.cwd, signal })
    let left = ''
    let errors = ''
    let answer: string | null = null
    let failure: Error | null = null
    let why: string | undefined
    const read = (line: string) => {
      if (!line.trim()) return
      let m: Line
      try {
        m = JSON.parse(line) as Line
      } catch {
        return
      }
      if (m.type === 'assistant' && m.error) why = m.error
      if (m.type === 'system' && m.subtype === 'init' && m.mcp_servers?.some((x) => x.name === SERVER && x.status === 'failed')) log.warn('[chat] Claude Code could not reach the clip tools')
      if (m.type !== 'result') return
      if (!m.is_error && m.result?.trim()) answer = m.result.trim()
      else if (why === 'authentication_failed' || why === 'oauth_org_not_allowed') failure = new SignedOut('Claude Code is signed out. Run claude auth login in Terminal.')
      // Its own words say when a limit resets.
      else failure = new Error(m.result?.trim() || "Claude didn't finish its answer. Try asking again.")
    }
    child.stdout.setEncoding('utf8').on('data', (text: string) => {
      const lines = (left + text).split('\n')
      left = lines.pop() ?? ''
      lines.forEach(read)
    })
    child.stderr.setEncoding('utf8').on('data', (text: string) => (errors = (errors + text).slice(-2000)))
    child.on('error', reject)
    child.on('close', () => {
      read(left)
      if (answer !== null) resolve(answer)
      else reject(failure ?? new Error(errors.trim().split('\n').pop() || 'Claude Code stopped without answering.'))
    })
    child.stdin.on('error', () => {})
    child.stdin.end(prompt)
  })
}

function conversation(earlier: Turn[]): string {
  if (!earlier.length) return ''
  const said = earlier.slice(-EARLIER_TURNS).map((t) => `Them: ${t.question}\nYou: ${t.answer}${t.wrong === undefined ? '' : `\n(They marked this answer wrong${t.wrong ? `: ${t.wrong}` : ''}.)`}`)
  return `The conversation so far:\n\n${said.join('\n\n')}\n\nTheir next question:\n\n`
}

async function withClaude(runner: Omit<Runner, 'bin' | 'env'> & Partial<Pick<Runner, 'bin' | 'env'>>): Promise<Runner> {
  const bin = runner.bin ?? (await findClaude())
  if (!bin) throw new Error("Claude Code isn't installed any more.")
  await fs.promises.mkdir(runner.cwd, { recursive: true })
  return { ...runner, bin, env: runner.env ?? environment(bin) }
}

/** One long thing to read, and one answer. */
export async function readWithClaudeCode(system: string, prompt: string, runner: Parameters<typeof withClaude>[0], signal?: AbortSignal): Promise<string> {
  try {
    return await runOnce(await withClaude(runner), null, system, [], prompt, signal)
  } catch (e) {
    if (e instanceof SignedOut) isReady = false
    throw e
  }
}

export async function askClaudeCode(q: Omit<Question, 'client'>, runner: Parameters<typeof withClaude>[0]): Promise<Answer> {
  const r = await withClaude(runner)
  const trail = newTrail()
  const { context, prompt } = clipContext(q, trail)
  // A game is too long for a command line, so it goes in with the question.
  const system = q.game ? systemPrompt(q.level) : `${systemPrompt(q.level)}\n\n${context}`
  const tools = toolsFor(q.level).map((t) => t.name)
  const ask = `${q.game ? `${context}\n\n` : ''}${conversation(q.earlier)}${prompt}`
  const session = openSession({ scene: q.scene, level: q.level, reach: q.reach, trail, onLook: q.onLook })
  try {
    const check = (text: string) => uncheckedNumbers(text, knownNumbers(trail.shown, trail.frames), q.scene.frames.length)
    const once = async (prompt: string) => withMoveNames(await runOnce(r, session.token, system, tools, prompt, q.signal))
    let answer = await once(ask)
    let unchecked = check(answer)
    const words = unpointed(answer, q.scene)
    if (unchecked.length || words.length) {
      const next = await once(`${ask}\n\n(Your draft, which they haven't seen: "${answer}")\n${fixDraft(unchecked, words)}`)
      const left = check(next)
      // Pointing isn't worth a number from nowhere.
      if (unchecked.length || !left.length) [answer, unchecked] = [next, left]
    }
    return { answer, looked: [q.game ? 'the whole game' : 'what happened in this clip', ...new Set(trail.looked)], unchecked, cost: 0, isOnPlan: true, notes: trail.notes, ...(trail.tried && { tried: trail.tried }), ...(trail.offer && { offer: trail.offer }) }
  } catch (e) {
    if (e instanceof SignedOut) isReady = false
    throw e
  } finally {
    session.close()
  }
}

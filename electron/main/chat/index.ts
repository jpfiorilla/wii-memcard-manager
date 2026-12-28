/** The Chat tab: one chat per scenario, with his own API key. Nothing is sent until he asks something. */
import crypto from 'node:crypto'
import path from 'node:path'
import Anthropic from '@anthropic-ai/sdk'
import { app, clipboard, ipcMain, shell } from 'electron'
import { mcpDir } from '../assistant'
import { runTool } from '../assistant/actions'
import { during } from '../activity'
import { log } from '../log'
import { readLibrary } from '../memcard'
import { asRecording, clipIdOf } from '../clips/ids'
import { clipWith } from '../clips/store'
import { asRecording as gameAsRecording, gameIdOf } from '../games/ids'
import { gameWith } from '../games/store'
import { readClip } from '../preview'
import { track } from '../usage'
import { askClaude, explain, readWithKey, type Question } from './ask'
import { askClaudeCode, planStatus, readWithClaudeCode, type PlanStatus } from './claudeCode'
import { chatAsText } from './copied'
import { describeClip, startersFor } from './events'
import { gameStarters } from './game'
import * as store from './store'
import type { Reach } from './tools'
import { asTrimmed } from './trimmed'
import type { Level, Note, Turn } from './types'

export type ChatState = {
  turns: Turn[]
  starters: string[]
  /** False when only the first moment is known, so there's nothing to talk about. */
  hasClip: boolean
  hasKey: boolean
  /** Only looked up when that's how he's asking. */
  plan: PlanStatus | null
  level: Level
  settings: store.ChatSettings
}

const KEYS_PAGE = 'https://platform.claude.com/keys/api-keys'

const connect = (apiKey: string) =>
  // Never from the environment, so a key set up for something else isn't used by surprise.
  new Anthropic({ apiKey, authToken: null, baseURL: (!app.isPackaged && process.env.WMM_CLAUDE_URL) || 'https://api.anthropic.com' })

/** The socket's server, run with this app's own Node, in an empty folder so nothing of his gets picked up. */
const runner = () => ({
  cwd: path.join(app.getPath('userData'), 'chat', 'empty'),
  server: { command: process.execPath, args: [path.join(mcpDir(), 'server.mjs')], env: { ELECTRON_RUN_AS_NODE: '1' } },
})

const gameAt = (at: string) => gameWith(gameIdOf(at) ?? '')

async function recordingAt(gciPath: string) {
  const id = clipIdOf(gciPath)
  const clip = id && (await clipWith(id))
  if (clip) return asRecording(clip)
  const game = await gameAt(gciPath)
  if (game) return gameAsRecording(game)
  const found = (await readLibrary())?.recordings.find((r) => r.path === gciPath)
  if (!found) throw new Error("That scenario isn't here any more.")
  return found
}

/** Where it starts now, from 0, if it's a trimmed clip. */
const startOf = async (gciPath: string) => (await clipWith(clipIdOf(gciPath) ?? ''))?.trim?.from ?? 0

/** What happened in one of the scenarios, by id. */
export async function readScenario(id: string) {
  const found = (await readLibrary())?.recordings.find((r) => r.id === id)
  if (!found) throw new Error(`There's no scenario with id ${id}.`)
  return { name: found.name, scene: await readClip(found.path) }
}

const reach: Reach = {
  listScenarios: (args) => runTool('list_scenarios', args),
  readScenario,
  addNote: store.addNote,
  deleteNote: (id) => store.deleteNotes([id]),
}

async function stateOf(gciPath: string): Promise<ChatState> {
  const [recording, scene, game, hasKey, settings] = await Promise.all([recordingAt(gciPath), readClip(gciPath), gameAt(gciPath), store.hasKey(), store.readSettings()])
  return { turns: asTrimmed(await store.readTurns(recording.id), await startOf(gciPath)), starters: scene ? (game ? gameStarters(game) : startersFor(scene)) : [], hasClip: scene !== null, hasKey, plan: settings.answers === 'plan' ? await planStatus() : null, level: settings.level, settings }
}

/** Whether Claude can be asked right here, and not only in its own app. */
export async function canRead(): Promise<boolean> {
  const { answers } = await store.readSettings()
  return answers === 'plan' ? (await planStatus()) === 'ready' : answers === 'key' && store.hasKey()
}

/** Has Claude go through something long, the way questions are answered. */
export async function readLong(system: string, prompt: string, signal?: AbortSignal): Promise<string> {
  const { answers } = await store.readSettings()
  try {
    return await (answers === 'plan' ? readWithClaudeCode(system, prompt, runner(), signal) : readWithKey(connect(await store.readKey()), system, prompt, signal))
  } catch (e) {
    throw new Error(explain(e))
  }
}

let asking: AbortController | null = null

type AskResult = { ok: true; turns: Turn[] } | { ok: false; error: string }

async function ask(gciPath: string, question: string, frame: number, onLook: (what: string) => void): Promise<AskResult> {
  asking?.abort()
  const mine = (asking = new AbortController())
  try {
    const recording = await recordingAt(gciPath)
    const scene = await readClip(gciPath)
    if (!scene) return { ok: false, error: "This one's replay is gone, so there's nothing to go by." }
    const start = await startOf(gciPath)
    const { level, answers } = await store.readSettings()
    const notes = store.describeNotes(await store.readNotes(), level)
    const ask = async (q: Omit<Question, 'client'>) => (answers === 'plan' ? askClaudeCode(q, runner()) : askClaude({ ...q, client: connect(await store.readKey()) }))
    const found = await during('Asking Claude', async () =>
      ask({ scene, game: await gameAt(gciPath), name: recording.name, level, notes, earlier: asTrimmed(await store.readTurns(recording.id), start), question, frame, reach, signal: mine.signal, onLook }),
    )
    const turn: Turn = { id: crypto.randomUUID(), question, frame, ...found, ...(start && { start }) }
    const turns = [...(await store.readTurns(recording.id)), turn]
    await store.saveTurns(recording.id, turns)
    track('flow', `Chat: answered on ${answers === 'plan' ? 'the plan' : 'a key'}`, level)
    if (found.unchecked.length) track('flow', 'Chat: answered with unchecked numbers')
    return { ok: true, turns: asTrimmed(turns, start) }
  } catch (e) {
    const error = mine.signal.aborted ? '' : explain(e)
    if (error) log.warn(`[chat] ${error}`)
    return { ok: false, error }
  } finally {
    if (asking === mine) asking = null
  }
}

const MOST_QUESTION = 2000

/** Opens a new chat in the Claude app with the question typed in. He presses send there, and it runs on his plan. */
async function askInApp(gciPath: string, question: string, frame: number): Promise<{ ok: true } | { ok: false; error: string }> {
  // It would only get part of it.
  if (gameIdOf(gciPath)) return { ok: false, error: "The Claude app can't read a whole game yet. Pick another way to ask in the menu under the box." }
  const { id, name } = await recordingAt(gciPath)
  const text = `${question.trim().slice(0, MOST_QUESTION)}\n\n(About "${name}" in Wii Memcard Manager, scenario id ${id}. My player is on frame ${frame}. Use look_at_scenario.)`
  try {
    await shell.openExternal(`claude://claude.ai/new?q=${encodeURIComponent(text)}`)
    track('flow', 'Chat: opened in the Claude app')
    return { ok: true }
  } catch (e) {
    log.warn('[chat] could not open the Claude app', e)
    return { ok: false, error: "Couldn't open the Claude app. It has to be installed on this computer." }
  }
}

async function setKey(key: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    // Costs nothing, and says right away when it was pasted wrong.
    await connect(key.trim()).models.list({ limit: 1 })
    await store.saveKey(key.trim())
    await store.saveSettings({ answers: 'key' })
    return { ok: true }
  } catch (e) {
    return { ok: false, error: explain(e) }
  }
}

/** Marks an answer wrong, or takes that back. What it noted down along with it goes too. */
async function markWrong(gciPath: string, turnId: string, why: string | null): Promise<Turn[]> {
  const recording = await recordingAt(gciPath)
  const turns = (await store.readTurns(recording.id)).map((t): Turn => {
    if (t.id !== turnId) return t
    const { wrong: _, ...rest } = t
    return why === null ? rest : { ...rest, wrong: why, notes: [] }
  })
  const start = await startOf(gciPath)
  const before = asTrimmed(await store.readTurns(recording.id), start).find((t) => t.id === turnId)
  if (why !== null && before) {
    if (before.notes.length) await store.deleteNotes(before.notes.map((n) => n.id))
    const scene = await readClip(gciPath)
    if (why && scene) await store.saveAskAgain({ ...askAgain(before, recording.name), correction: why }, scene)
    await store.keepWrong({ at: new Date().toISOString(), scenario: recording.name, why, ...before, clip: scene && describeClip(scene) })
  }
  if (why === null) await store.removeAskAgain(turnId)
  await store.saveTurns(recording.id, turns)
  return asTrimmed(turns, start)
}

const askAgain = (t: Turn, clip: string) => ({ id: t.id, date: new Date().toISOString().slice(0, 10), clip, question: t.question, frame: t.frame ?? 1, was: t.answer })

/** Saves what it offered to remember, in his words if he changed them, or puts the offer away. */
async function answerOffer(gciPath: string, turnId: string, text: string | null): Promise<Turn[]> {
  const recording = await recordingAt(gciPath)
  const turns = await store.readTurns(recording.id)
  const start = await startOf(gciPath)
  const at = turns.findIndex((t) => t.id === turnId)
  const offer = turns[at]?.offer
  const shown = asTrimmed(turns, start)
  if (!offer) return shown
  if (text !== null) {
    await store.addNote(text, [], { about: offer.about, from: { clip: recording.name, frame: shown[at].frame } })
    // The answer that was wrong is the last one from before he said so.
    const wrong = offer.isCorrection ? shown.slice(0, at).findLast((t) => !t.offer) : undefined
    const scene = wrong && (await readClip(gciPath))
    if (scene) await store.saveAskAgain({ ...askAgain(wrong, recording.name), correction: text }, scene)
  }
  track('flow', text === null ? 'Chat: turned down remembering' : text === offer.text ? 'Chat: remembered' : 'Chat: remembered in other words')
  turns[at] = { ...turns[at], offer: { ...offer, text: text ?? offer.text, said: text === null ? 'no' : 'remember' } }
  await store.saveTurns(recording.id, turns)
  return asTrimmed(turns, start)
}

export function registerChatIpc() {
  ipcMain.handle('chat:get', (_e, gciPath: string) => stateOf(gciPath))
  ipcMain.handle('chat:ask', (e, gciPath: string, question: string, frame: number) => ask(gciPath, question, frame, (what) => !e.sender.isDestroyed() && e.sender.send('chat:looked', what)))
  ipcMain.handle('chat:stop', () => asking?.abort())
  ipcMain.handle('chat:setKey', (_e, key: string) => setKey(key))
  ipcMain.handle('chat:askInApp', (_e, gciPath: string, question: string, frame: number) => askInApp(gciPath, question, frame))
  ipcMain.handle('chat:removeKey', async () => {
    await store.removeKey()
    await store.saveSettings({ answers: undefined })
  })
  ipcMain.handle('chat:openKeysPage', () => shell.openExternal(KEYS_PAGE))
  ipcMain.handle('chat:settings', () => store.readSettings())
  ipcMain.handle('chat:setSettings', (_e, change: Partial<store.ChatSettings>) => store.saveSettings(change))
  ipcMain.handle('chat:markWrong', (_e, gciPath: string, turnId: string, why: string | null) => markWrong(gciPath, turnId, why))
  ipcMain.handle('chat:answerOffer', (_e, gciPath: string, turnId: string, text: string | null) => answerOffer(gciPath, turnId, text))
  ipcMain.handle('chat:copy', async (_e, gciPath: string, failed?: { question: string; text: string }) => {
    const { id, name } = await recordingAt(gciPath)
    clipboard.writeText(chatAsText({ clip: name, version: app.getVersion(), turns: asTrimmed(await store.readTurns(id), await startOf(gciPath)), failed }))
  })
  ipcMain.handle('chat:clear', async (_e, gciPath: string) => store.clearTurns((await recordingAt(gciPath)).id))
  ipcMain.handle('chat:notes', (): Promise<Note[]> => store.readNotes())
  ipcMain.handle('chat:editNote', async (_e, id: string, text: string) => {
    await store.editNote(id, text)
    return store.readNotes()
  })
  ipcMain.handle('chat:deleteNotes', async (_e, ids: string[]) => {
    await store.deleteNotes(ids)
    return store.readNotes()
  })
}

/**
 * What the chat keeps, all on this computer in <userData>/chat/: one file per scenario, his notes, the answers
 * he marked wrong, and his settings. The API key is encrypted with the system's keychain.
 */
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { app, safeStorage } from 'electron'
import type { Scene } from '../preview/scene'
import { LEVELS, type AskAgain, type Level, type Note, type Turn } from './types'

const dir = () => path.join(app.getPath('userData'), 'chat')
const keyFile = () => path.join(dir(), 'key')
const chatFile = (scenario: string) => path.join(dir(), 'scenarios', `${crypto.createHash('sha1').update(scenario).digest('hex')}.json`)

async function read<T>(file: string, otherwise: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8')) as T
  } catch {
    return otherwise
  }
}

async function write(file: string, data: string | Buffer) {
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
  await fs.writeFile(`${file}.tmp`, data, { mode: 0o600 })
  await fs.rename(`${file}.tmp`, file)
}
const writeJson = (file: string, data: unknown) => write(file, JSON.stringify(data, null, 2))

export type ChatSettings = {
  level: Level
  /** How questions from the Chat tab are answered: here by his own Claude Code, here with an API key, or in the Claude app. */
  answers: 'plan' | 'key' | 'app'
  /** Whether he's switched his own Claude Code on for this computer. The app never offers it; see claudeCode.ts for why. */
  canUsePlan: boolean
  /** Whether an AI app has ever connected. */
  hasApp: boolean
  /** Whether an AI app may rename, delete and rearrange scenarios, or only look. */
  appCanChange: boolean
  /** Whether an AI app may read and add notes. */
  appCanUseNotes: boolean
}
const settingsFile = () => path.join(dir(), 'settings.json')

export async function readSettings(): Promise<ChatSettings> {
  const s = await read<Partial<ChatSettings>>(settingsFile(), {})
  const canUsePlan = await fs.access(path.join(dir(), 'own-claude-code')).then(() => true, () => false)
  const usual = canUsePlan ? 'plan' : (await hasKey()) ? 'key' : 'app'
  return {
    level: LEVELS.includes(s.level as Level) ? (s.level as Level) : 'clip',
    answers: s.answers && (s.answers !== 'plan' || canUsePlan) ? s.answers : usual,
    canUsePlan,
    hasApp: s.hasApp === true,
    appCanChange: s.appCanChange === true,
    appCanUseNotes: s.appCanUseNotes === true,
  }
}
export async function saveSettings(change: Partial<ChatSettings>): Promise<ChatSettings> {
  await writeJson(settingsFile(), { ...(await readSettings()), ...change })
  return readSettings()
}

/** True the first time. */
export async function sawApp(): Promise<boolean> {
  if ((await readSettings()).hasApp) return false
  await saveSettings({ hasApp: true })
  return true
}

export const hasKey = () => fs.access(keyFile()).then(() => true, () => false)
export async function saveKey(key: string) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error("This computer's keychain isn't available, so there's nowhere safe to keep the key.")
  await write(keyFile(), safeStorage.encryptString(key))
}
/** Only read when there's a question to send: macOS can ask for permission here. */
export const readKey = async () => safeStorage.decryptString(await fs.readFile(keyFile()))
export const removeKey = () => fs.rm(keyFile(), { force: true })

export const readTurns = (scenario: string) => read<Turn[]>(chatFile(scenario), [])
export const saveTurns = (scenario: string, turns: Turn[]) => writeJson(chatFile(scenario), turns)
export const clearTurns = (scenario: string) => fs.rm(chatFile(scenario), { force: true })

/** Kept apart from the chats, so a question that went wrong can become a test even after its chat is cleared. */
export async function keepWrong(entry: object) {
  await fs.mkdir(dir(), { recursive: true, mode: 0o700 })
  await fs.appendFile(path.join(dir(), 'marked-wrong.jsonl'), JSON.stringify(entry) + '\n', { mode: 0o600 })
}

const askAgainDir = () => path.join(dir(), 'ask-again')
/** With its clip, so it can be asked after the scenario is gone. */
export const saveAskAgain = (q: AskAgain, scene: Scene) => writeJson(path.join(askAgainDir(), `${q.id}.json`), { ...q, scene })
export const removeAskAgain = (id: string) => fs.rm(path.join(askAgainDir(), `${id}.json`), { force: true })

const notesFile = () => path.join(dir(), 'notes.json')
export const MOST_NOTES = 100
export const readNotes = () => read<Note[]>(notesFile(), [])
export async function addNote(text: string, clips: string[], more: Pick<Note, 'about' | 'from'> = {}): Promise<Note> {
  const notes = await readNotes()
  const same = notes.find((n) => n.text === text)
  if (same) return same
  if (notes.length >= MOST_NOTES) throw new Error(`There are ${MOST_NOTES} notes already. Delete one that isn't useful any more first.`)
  const note = { id: crypto.randomUUID().slice(0, 8), text, clips, date: new Date().toISOString().slice(0, 10), ...more }
  await writeJson(notesFile(), [...notes, note])
  return note
}
export async function editNote(id: string, text: string) {
  await writeJson(notesFile(), (await readNotes()).map((n) => (n.id === id ? { ...n, text } : n)))
}
/** Says whether they were all there. */
export async function deleteNotes(ids: string[]) {
  const notes = await readNotes()
  const left = notes.filter((n) => !ids.includes(n.id))
  if (left.length < notes.length) await writeJson(notesFile(), left)
  return notes.length - left.length === ids.length
}

const listed = (title: string, notes: Note[]) =>
  notes.length ? [`${title}:\n${notes.map((n) => `${n.id}  ${n.date}  ${n.text}${n.clips.length ? ` (seen in ${n.clips.join(', ')})` : n.from ? ` (they said so about ${n.from.clip})` : ' (they said so)'}`).join('\n')}`] : []

/** What he taught it about the game goes along with every question. How he plays only when he lets it. */
export const describeNotes = (notes: Note[], level: Level) =>
  [
    ...listed('What they taught you about the game, with ids', notes.filter((n) => n.about === 'game')),
    ...(level === 'clip' ? [] : listed('Notes on their play, with ids', notes.filter((n) => n.about !== 'game'))),
  ].join('\n\n')

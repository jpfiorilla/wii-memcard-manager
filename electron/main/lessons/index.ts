/** Lessons: a transcript, the games and scenarios it was about, and what Claude got out of it. */
import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { ipcMain } from 'electron'
import { during } from '../activity'
import { canRead, readLong } from '../chat'
import { idOf } from '../clips/make'
import { FIRST } from '../clips/find'
import type { Config } from '../clipper/config'
import { makeSavestates } from '../clipper/savestates'
import { readGame } from '../games'
import { asRecording, gameIdOf } from '../games/ids'
import { alsoLookIn, gameWith, type Game } from '../games/store'
import { readLibrary, savePlaylist } from '../memcard'
import { broadcast, playlistsChanged } from '../memcard/broadcast'
import { scheduleAutoBatch } from '../memcard/build'
import { sayProblem } from '../messages'
import { readClip } from '../preview'
import { track } from '../usage'
import { readUserSettings } from '../userSettings'
import { describeMoments } from './moments'
import { SYSTEM, lessonPrompt, readAnswer, type Known } from './read'
import { changeLesson, lessonWith, readLessons, replaysOf, saveLesson } from './store'
import { readTranscript } from './transcript'
import type { Lesson, Place, Speaker } from './types'

/** What a scenario from a lesson has before the moment, and after it. */
const BEFORE = 210
const AFTER = 60
/** Closer together than this they'd be the same scenario twice. */
const SAME_MOMENT = 120

export type LessonSource = { text?: string; files?: string[]; games?: string[]; scenarios?: string[]; title?: string }

const reading = new Map<string, AbortController>()
const problems = new Map<string, string>()
const changed = () => broadcast('lessons:changed', null)

const longest = (l: Lesson, who: Speaker) => {
  const said = l.turns.filter((t) => t.who === who).map((t) => l.lines.slice(t.line, l.turns.find((n) => n.line > t.line)?.line).map((x) => x.text).join(' '))
  return said.sort((a, b) => Math.min(b.length, 120) - Math.min(a.length, 120))[0]?.slice(0, 120) ?? ''
}

/** How the window sees one. The transcript is asked for on its own, since it's long. */
async function forWindow(l: Lesson) {
  const library = (await readLibrary())?.recordings ?? []
  const scenarios = l.scenarios.flatMap((id) => library.find((r) => r.id === id) ?? [])
  return {
    id: l.id,
    title: l.title,
    at: l.games.length ? Math.min(...l.games.map((g) => g.at)) : (scenarios[0]?.mtimeMs ?? l.at),
    takeaways: l.takeaways,
    hasTranscript: l.lines.length > 0,
    isRead: l.isRead,
    isReading: reading.has(l.id),
    canRead: await canRead(),
    problem: problems.get(l.id),
    /** Something each of them said, for telling which one you are. */
    who: l.isRead && !l.isSureWho && l.turns.some((t) => t.who === 'you') ? { you: longest(l, 'you'), coach: longest(l, 'coach') } : null,
    games: l.games.map(asRecording),
    scenarios: scenarios.map((r) => ({ id: r.id, path: r.path, name: r.name, opponent: r.opponent, opponentCostume: r.opponentCostume, mtimeMs: r.mtimeMs })),
    made: library.filter((r) => l.made.includes(r.path)).map((r) => r.path),
  }
}

/** Finds which games and scenarios those are, and keeps a copy of what's from outside. */
async function bringIn(id: string, { files = [], games = [], scenarios = [] }: LessonSource, config: Config | null) {
  const found = { games: [] as Game[], scenarios: [...scenarios], problems: [] as string[] }
  for (const at of games) {
    const game = await gameWith(gameIdOf(at) ?? '')
    if (game) found.games.push(game)
  }
  const { gciFolder } = await readUserSettings()
  const brought: string[] = []
  for (const from of files) {
    const name = path.basename(from)
    const kind = path.extname(from).toLowerCase()
    try {
      if (kind === '.slp') {
        const known = await gameWith(idOf(from, 'game'))
        const game = known ?? (config && (await readGame(from, await fs.readFile(from), config)))
        if (!game) throw new Error("it isn't one of your games")
        if (!known) {
          await fs.mkdir(replaysOf(id), { recursive: true })
          game.replay = path.join(replaysOf(id), name)
          await fs.copyFile(from, game.replay)
        }
        found.games.push(game)
      } else if (kind === '.gci') {
        if (!gciFolder) throw new Error('pick a scenarios folder first')
        const isIn = !path.relative(gciFolder, from).startsWith('..')
        const to = isIn ? from : path.join(gciFolder, name)
        // Never over one that's already there. It's most likely the same one.
        if (!isIn) await fs.copyFile(from, to, fs.constants.COPYFILE_EXCL).catch((e: NodeJS.ErrnoException) => (e.code === 'EEXIST' ? undefined : Promise.reject(e)))
        brought.push(to)
      }
    } catch (e) {
      found.problems.push(`${name}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  if (brought.length && gciFolder) {
    const library = (await readLibrary())?.recordings ?? []
    for (const at of brought) {
      const r = library.find((x) => x.path === at)
      if (r) found.scenarios.push(r.id)
      else found.problems.push(`${path.basename(at)}: it isn't a scenario`)
    }
    scheduleAutoBatch(gciFolder)
    playlistsChanged()
  }
  return found
}

/** Has Claude go through it. `you` is the name you go by in the transcript, or which of the two it had you as. */
async function read(id: string, you?: string) {
  const lesson = await lessonWith(id)
  if (!lesson?.lines.length || !(await canRead())) return
  reading.get(id)?.abort()
  const mine = new AbortController()
  reading.set(id, mine)
  problems.delete(id)
  changed()
  try {
    const known: Known[] = []
    const texts: string[] = []
    const key = () => String.fromCharCode(65 + known.length)
    const library = (await readLibrary())?.recordings ?? []
    const about = [...lesson.games.map((g) => ({ in: asRecording(g).path, name: g.name, isGame: true })), ...library.filter((r) => lesson.scenarios.includes(r.id)).map((r) => ({ in: r.path, name: r.name, isGame: false }))]
    for (const a of about) {
      const scene = await readClip(a.in).catch(() => null)
      if (!scene?.states) continue
      const { text, moments } = describeMoments(scene, key(), a.name, a.isGame)
      known.push({ in: a.in, moments })
      texts.push(text)
    }
    const answer = await during('Reading a lesson', () => readLong(SYSTEM, lessonPrompt(lesson.lines, texts, you), mine.signal))
    if (mine.signal.aborted) return
    const { title, isSureWho, turns, takeaways } = readAnswer(answer, lesson.lines.length, known)
    await changeLesson(id, (now) => ({ title: now.title || title, turns, isSureWho: isSureWho || Boolean(you), takeaways: takeaways.map((t) => ({ ...t, id: randomUUID() })), isRead: true }))
    track('flow', 'Lesson read', `${known.length} with it`)
  } catch (e) {
    if (!mine.signal.aborted) problems.set(id, e instanceof Error ? e.message : String(e))
  } finally {
    if (reading.get(id) === mine) reading.delete(id)
    changed()
  }
}

async function add(source: LessonSource, config: Config | null) {
  const id = randomUUID()
  const lines = readTranscript(source.text ?? '')
  const { games, scenarios, problems: wrong } = await bringIn(id, source, config)
  if (!lines.length && !games.length && !scenarios.length) return { ok: false as const, error: wrong[0] ?? "There's nothing in it" }
  await saveLesson({ id, title: source.title ?? '', at: Date.now(), lines, turns: [], isSureWho: true, takeaways: [], isRead: false, games, scenarios, made: [] })
  if (wrong.length) void sayProblem("Couldn't add everything", wrong.join('\n'))
  track('flow', 'Lesson added', [lines.length && 'transcript', games.length && 'replays', scenarios.length && 'scenarios'].filter(Boolean).join(', '))
  changed()
  void read(id)
  return { ok: true as const, id }
}

async function addTo(id: string, source: LessonSource, config: Config | null) {
  const { games, scenarios, problems: wrong } = await bringIn(id, source, config)
  const lines = readTranscript(source.text ?? '')
  if (wrong.length) void sayProblem("Couldn't add everything", wrong.join('\n'))
  if (!lines.length && !games.length && !scenarios.length) return
  await changeLesson(id, (now) => ({
    ...(lines.length && { lines, turns: [], takeaways: [], isRead: false }),
    games: [...now.games, ...games.filter((g) => !now.games.some((n) => n.id === g.id))],
    scenarios: [...new Set([...now.scenarios, ...scenarios])],
  }))
  changed()
  void read(id)
}

/** The moments worth a scenario each, in the order they happened. */
export function momentsToPlay(lesson: Pick<Lesson, 'takeaways'>): Place[] {
  const all = lesson.takeaways.flatMap((t) => t.places).filter((p) => gameIdOf(p.in)).sort((a, b) => a.in.localeCompare(b.in) || a.frame - b.frame)
  return all.filter((p, i) => !i || all[i - 1].in !== p.in || p.frame - all[i - 1].frame > SAME_MOMENT)
}

/** A scenario for every place in its games, and a playlist of them. */
async function makeScenarios(id: string, config: Config | null) {
  const lesson = await lessonWith(id)
  const { gciFolder } = await readUserSettings()
  if (!lesson || !config) return { ok: false as const, error: 'Auto-Improover is not set up' }
  if (!gciFolder) return { ok: false as const, error: 'Pick a scenarios folder first' }
  const made: string[] = []
  let problem = ''
  await during('Making scenarios', async () => {
    for (const { in: at, frame } of momentsToPlay(lesson)) {
      const game = await gameWith(gameIdOf(at)!)
      if (!game) continue
      try {
        const start = Math.max(0, frame - BEFORE)
        const end = Math.min(game.length - 1, frame + AFTER)
        const { results, skipped } = await makeSavestates(game.replay, gciFolder, config, { at: end + FIRST, frames: end - start, named: frame + FIRST })
        const file = results.find((r) => r.file)?.file
        if (file) made.push(file)
        else problem = results.find((r) => r.error)?.error ?? skipped ?? problem
      } catch (e) {
        problem = e instanceof Error ? e.message : String(e)
      }
    }
  })
  if (!made.length) return { ok: false as const, error: problem || 'None of them could be made' }
  await changeLesson(id, () => ({ made }))
  const ids = (await readLibrary())?.recordings.filter((r) => made.includes(r.path)).map((r) => r.id) ?? []
  const playlist = await savePlaylist({ name: lesson.title || 'Lesson', scenarios: ids })
  track('flow', 'Scenarios made from a lesson', String(made.length))
  scheduleAutoBatch(gciFolder)
  playlistsChanged()
  changed()
  return { ok: true as const, paths: made, playlist: playlist.ok ? playlist.playlist.id : null }
}

export function registerLessonsIpc(getConfig: () => Config | null) {
  alsoLookIn(async () => (await readLessons()).flatMap((l) => l.games))
  ipcMain.handle('lessons:list', async () => Promise.all((await readLessons()).map(forWindow)))
  ipcMain.handle('lessons:transcript', async (_e, id: string) => {
    const l = await lessonWith(id)
    return l && { lines: l.lines, turns: l.turns }
  })
  ipcMain.handle('lessons:add', (_e, source: LessonSource) => add(source, getConfig()))
  ipcMain.handle('lessons:addTo', (_e, id: string, source: LessonSource) => addTo(id, source, getConfig()))
  ipcMain.handle('lessons:read', (_e, id: string, you?: string) => read(id, you))
  ipcMain.handle('lessons:stop', (_e, id: string) => {
    reading.get(id)?.abort()
    reading.delete(id)
    changed()
  })
  ipcMain.handle('lessons:rename', async (_e, id: string, title: string) => {
    await changeLesson(id, () => ({ title: title.trim() }))
    changed()
  })
  ipcMain.handle('lessons:setTakeaways', async (_e, id: string, takeaways: Lesson['takeaways']) => {
    await changeLesson(id, () => ({ takeaways }))
    changed()
  })
  ipcMain.handle('lessons:delete', async (_e, id: string, isDeleted: boolean) => {
    if (isDeleted) reading.get(id)?.abort()
    await changeLesson(id, () => ({ deletedAt: isDeleted ? Date.now() : undefined }))
    changed()
  })
  ipcMain.handle('lessons:makeScenarios', (_e, id: string) => makeScenarios(id, getConfig()))
}

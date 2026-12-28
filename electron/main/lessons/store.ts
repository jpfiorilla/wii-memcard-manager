/** Your lessons, in <userData>/lessons/: one file for each, and beside it the replays it came with. */
import fs from 'node:fs/promises'
import path from 'node:path'
import { app } from 'electron'
import { KEPT_DAYS } from '../trash/store'
import { takingTurns, writeWhole } from '../wholeFile'
import type { Lesson } from './types'

const dir = () => path.join(app.getPath('userData'), 'lessons')
const file = (id: string) => path.join(dir(), `${id}.json`)
/** Where a lesson keeps its own copy of a replay, since whoever sent it didn't put it in your Slippi folder. */
export const replaysOf = (id: string) => path.join(dir(), id)

let kept: Promise<Map<string, Lesson>> | null = null
async function read() {
  const names = (await fs.readdir(dir()).catch((): string[] => [])).filter((n) => n.endsWith('.json'))
  const all = await Promise.all(names.map((n) => fs.readFile(path.join(dir(), n), 'utf8').then((text) => JSON.parse(text) as Lesson, () => null)))
  const old = Date.now() - KEPT_DAYS * 86_400_000
  for (const l of all) if (l?.deletedAt && l.deletedAt < old) await Promise.all([fs.rm(file(l.id), { force: true }), fs.rm(replaysOf(l.id), { recursive: true, force: true })])
  return new Map(all.flatMap((l) => (l && !(l.deletedAt && l.deletedAt < old) ? [[l.id, l] as const] : [])))
}
const load = () => (kept ??= read())

export const readLessons = async () => [...(await load()).values()].filter((l) => !l.deletedAt)
export const lessonWith = async (id: string) => (await load()).get(id) ?? null

const turn = takingTurns()
export const saveLesson = (lesson: Lesson) =>
  turn(async () => {
    ;(await load()).set(lesson.id, lesson)
    await writeWhole(file(lesson.id), JSON.stringify(lesson))
  })
/** What's there now, with that changed. Null when there isn't one. */
export async function changeLesson(id: string, edit: (now: Lesson) => Partial<Lesson>): Promise<Lesson | null> {
  const now = await lessonWith(id)
  if (!now) return null
  const next = { ...now, ...edit(now) }
  await saveLesson(next)
  return next
}

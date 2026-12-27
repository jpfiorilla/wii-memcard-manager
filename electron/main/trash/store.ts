/**
 * Scenarios you deleted, in <userData>/trash/ for 30 days, each in a folder of its own so its file keeps its name. The ones
 * deleted on the Wii stay in "Deleted on Wii/" in the scenarios folder, and count as being in here too. Deleted clips never
 * leave the clips folder: see clips/store.ts.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { app, shell } from 'electron'
import { restoreRecording, snapshotRecording } from '../editRecording'
import type { Recording } from '../playlists'
import { DELETED_ON_WII_DIR, readRecording } from '../recordingLibrary'
import { isPathInsideRoot } from '../sdTransfer'
import { readUserSettings } from '../userSettings'

export const KEPT_DAYS = 30
const DAY_MS = 86_400_000
const PREFIX = 'trash:'
const WII = 'wii/'

export type Trashed = Pick<Recording, 'id' | 'name' | 'opponent' | 'opponentCostume' | 'mtimeMs'> & {
  /** What the window calls it where a scenario has its file. */
  path: string
  /** Where it is now, and where it was. */
  file: string
  was: string
  deletedAt: number
  isFromWii?: true
}
type Kept = {
  /** Nothing leaves before it's been 30 days since this, however old it is: that's when there started being a trash. */
  since: number
  scenarios: Trashed[]
}

const dir = () => path.join(app.getPath('userData'), 'trash')
const listFile = () => path.join(dir(), 'trash.json')

let kept: Promise<Kept> | null = null
const load = (): Promise<Kept> =>
  (kept ??= fs.readFile(listFile(), 'utf8').then(
    (text) => JSON.parse(text) as Kept,
    async () => {
      const fresh = { since: Date.now(), scenarios: [] }
      await write(fresh)
      return fresh
    },
  ))
async function write(now: Kept) {
  await fs.mkdir(dir(), { recursive: true })
  await fs.writeFile(`${listFile()}.tmp`, JSON.stringify(now))
  await fs.rename(`${listFile()}.tmp`, listFile())
}

let last: Promise<unknown> = Promise.resolve()
/** One change at a time, so two never write the list at once. */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = last.then(work)
  last = mine.catch(() => null)
  return mine
}

/** Only once there's a copy, and it's on the list, does the original go. */
export const moveToTrash = (file: string): Promise<string> =>
  inTurn(async () => {
    const recording = await readRecording(file, (await readUserSettings()).mainCharacter)
    if (!recording) throw new Error("it can't be read")
    const key = `${recording.id.replace(/[^\w-]/g, '_')}-${randomUUID().slice(0, 8)}`
    const copy = path.join(dir(), key, path.basename(file))
    await restoreRecording(copy, await snapshotRecording(file))
    const now = await load()
    const { id, name, opponent, opponentCostume, mtimeMs } = recording
    const entry: Trashed = { id, name, opponent, opponentCostume, mtimeMs, path: PREFIX + key, file: copy, was: file, deletedAt: Date.now() }
    now.scenarios.push(entry)
    try {
      await write(now)
      await fs.unlink(file)
    } catch (e) {
      now.scenarios = now.scenarios.filter((s) => s !== entry)
      await write(now).catch(() => null)
      await fs.rm(path.dirname(copy), { recursive: true, force: true })
      throw e
    }
    return entry.path
  })

/** What's known about each file, since reading one from Google Drive is slow. */
const read = new Map<string, { mtimeMs: number; recording: Recording | null }>()

async function deletedOnWii(): Promise<Trashed[]> {
  const { gciFolder, mainCharacter } = await readUserSettings()
  if (!gciFolder) return []
  const folder = path.join(gciFolder, DELETED_ON_WII_DIR)
  const names = (await fs.readdir(folder).catch(() => [])).filter((n) => n.toLowerCase().endsWith('.gci') && !n.startsWith('.'))
  if (!names.length) return []
  const log = new Map<string, { at: string; from: string }>()
  for (const line of (await fs.readFile(path.join(folder, '.deleted-on-wii-log.jsonl'), 'utf8').catch(() => '')).split('\n')) {
    try {
      const { at, from, to } = JSON.parse(line) as { at: string; from: string; to: string }
      log.set(path.basename(to), { at, from })
    } catch {
      /* the empty one at the end */
    }
  }
  const found = await Promise.all(
    names.map(async (name): Promise<Trashed[]> => {
      const file = path.join(folder, name)
      const st = await fs.stat(file).catch(() => null)
      if (!st) return []
      let known = read.get(file)
      if (known?.mtimeMs !== st.mtimeMs) read.set(file, (known = { mtimeMs: st.mtimeMs, recording: await readRecording(file, mainCharacter).catch(() => null) }))
      if (!known.recording) return []
      const { id, name: called, opponent, opponentCostume, mtimeMs } = known.recording
      const wrote = log.get(name)
      return [{ id, name: called, opponent, opponentCostume, mtimeMs, path: PREFIX + WII + name, file, was: wrote?.from ?? path.join(gciFolder, name), deletedAt: wrote ? Date.parse(wrote.at) : st.ctimeMs, isFromWii: true }]
    }),
  )
  return found.flat()
}

/** Every scenario in it. */
export const trashedScenarios = async (): Promise<Trashed[]> => [...(await load()).scenarios, ...(await deletedOnWii())]

export const isTrashed = (at: string) => at.startsWith(PREFIX)
/** The file behind what the window calls it. Null when it isn't in the trash. */
export const trashedFile = async (at: string) => (await trashedScenarios()).find((t) => t.path === at)?.file ?? null

/** Its file is gone from the trash by now. */
async function forget({ path: at, file, isFromWii }: Trashed) {
  if (isFromWii) return
  const now = await load()
  now.scenarios = now.scenarios.filter((s) => s.path !== at)
  await write(now)
  await fs.rm(path.dirname(file), { recursive: true, force: true })
}

/** Back where it was, or in the scenarios folder when that's another one now. Null when it isn't in the trash. */
export const putBackScenario = (at: string): Promise<string | null> =>
  inTurn(async () => {
    const entry = (await trashedScenarios()).find((t) => t.path === at)
    if (!entry) return null
    const { gciFolder } = await readUserSettings()
    if (!gciFolder) throw new Error('pick a scenarios folder first')
    const to = isPathInsideRoot(gciFolder, entry.was) ? entry.was : path.join(gciFolder, path.basename(entry.was))
    const restored = await restoreRecording(to, await snapshotRecording(entry.file))
    if (entry.isFromWii) await fs.unlink(entry.file)
    await forget(entry)
    return restored
  })

export const deleteScenarioForGood = (at: string): Promise<void> =>
  inTurn(async () => {
    const entry = (await trashedScenarios()).find((t) => t.path === at)
    if (!entry) return
    if (entry.isFromWii) await fs.unlink(entry.file)
    await forget(entry)
  })

/** Anything deleted before this has had its 30 days. */
export async function expiredBefore(now = Date.now()): Promise<number> {
  const by = now - KEPT_DAYS * DAY_MS
  return (await load()).since < by ? by : 0
}

/** They go to the computer's own Trash, so this never destroys one. How many went. */
export const expireScenarios = (before: number): Promise<number> =>
  inTurn(async () => {
    let went = 0
    for (const entry of await trashedScenarios()) {
      if (entry.deletedAt >= before) continue
      try {
        await shell.trashItem(entry.file)
        await forget(entry)
        went++
      } catch (e) {
        console.warn(`[trash] ${path.basename(entry.file)} stays for now`, e)
      }
    }
    return went
  })

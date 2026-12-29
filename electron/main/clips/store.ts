/**
 * Clips you made with D-pad right, in <userData>/clips/: one list, and the movement of each one in a file of its own, so a
 * clip still plays after its replay is moved. A deleted clip stays on the list, marked, so it never comes back by itself. It's
 * in the Trash as long as it has `deletedAt`, and its files go when that does.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { app } from 'electron'
import type { PlayerNames } from '../clipper/whoPlayed'
import type { Inputs } from '../preview/inputs'
import { FALLS, cutMotion, lacksStage, readReplayFrames, withFalls, withStage, type Motion } from '../preview/motion'
import { YOSHIS } from '../preview/movingStages'
import type { Scene } from '../preview/scene'
import { sharing } from '../shared'
import { writeWhole } from '../wholeFile'
import type { Span } from './find'

export type Clip = Span & {
  id: string
  name: string
  replay: string
  /** When it happened, for the order. */
  at: number
  opponent: number
  opponentCostume: number
  against?: PlayerNames
  isDeleted?: true
  deletedAt?: number
  /** The scenario it was converted from: its file is kept beside the clips, for converting it back. `trim` is what was left of the clip if it was made from it. */
  was?: { path: string; atime: number; mtime: number; trim?: { from: number; to: number } }
  /** The id of the scenario it was converted to. Then it's off the list, but it can come back. */
  became?: string
  /** What's left after trimming, in its movement, which stays whole so it can be put back. */
  trim?: { from: number; to: number }
  /** Found by the app instead of kept by you: one you could have punished. `at` is in the clip, from 0, on the first frame you could act. */
  punish?: { move: string; plus: number; at: number; hit: number; until: number }
}
export type ClipMotion = { base: Pick<Scene, 'stage' | 'hmn' | 'cpu' | 'hmnCostume' | 'cpuCostume'>; motion: Motion; inputs: Inputs }
type Kept = {
  clips: Clip[]
  /** Size of each replay when it was looked through. */
  looked: Record<string, number>
  /** The same, for missed punishes. */
  punished?: Record<string, number>
}

const dir = () => path.join(app.getPath('userData'), 'clips')
const listFile = () => path.join(dir(), 'clips.json')
const motionFile = (id: string) => path.join(dir(), `${id}.json`)

const write = (file: string, value: unknown) => writeWhole(file, JSON.stringify(value))

let kept: Promise<Kept> | null = null
const load = (): Promise<Kept> =>
  (kept ??= fs.readFile(listFile(), 'utf8').then(
    (text): Kept => ({ clips: [], looked: {}, ...(JSON.parse(text) as Partial<Kept>) }),
    (): Kept => ({ clips: [], looked: {} }),
  ))

let saving: Promise<unknown> = Promise.resolve()
async function change(edit: (now: Kept) => void) {
  const now = await load()
  edit(now)
  saving = saving.then(() => write(listFile(), now)).catch((e) => console.warn('[clips] could not save the list', e))
  await saving
}

/** Yours first, then the missed punishes. Newest first in each. */
export const readClips = async () => (await load()).clips.filter((c) => !c.isDeleted).sort((a, b) => Number(Boolean(a.punish)) - Number(Boolean(b.punish)) || b.at - a.at)
export const clipWith = async (id: string) => (await load()).clips.find((c) => c.id === id && !c.isDeleted)
/** Deleted ones too, since you can still play those. */
const anyClip = async (id: string) => (await load()).clips.find((c) => c.id === id)
/** Deleted ones too. */
export const isKnown = async (id: string) => Boolean(await anyClip(id))
export const wasLookedAt = async (replay: string, size: number) => (await load()).looked[replay] === size
export const setLookedAt = (replay: string, size: number) => change((now) => void (now.looked[replay] = size))

export const wasPunished = async (replay: string, size: number) => (await load()).punished?.[replay] === size
export const setPunished = (replay: string, size: number) => change((now) => void ((now.punished ??= {})[replay] = size))

/** There's one or two a game, so only the newest are kept. */
export const MOST_PUNISHES = 50
export const hasEnoughPunishes = async () => (await load()).clips.filter((c) => c.punish).length >= MOST_PUNISHES

/** Drops the ones past that. */
export async function trimPunishes() {
  const old = new Set((await load()).clips.filter((c) => c.punish).sort((a, b) => b.at - a.at).slice(MOST_PUNISHES).map((c) => c.id))
  if (!old.size) return
  await change((now) => void (now.clips = now.clips.filter((c) => !old.has(c.id))))
  for (const id of old) await fs.rm(motionFile(id), { force: true })
}

/** Drops every one, and forgets which games were looked through, so they'd be found again if this comes back. */
export async function dropPunishes() {
  const { clips, punished } = await load()
  const ids = clips.filter((c) => c.punish).map((c) => c.id)
  if (!ids.length && !punished) return
  await change((now) => {
    now.clips = now.clips.filter((c) => !c.punish)
    delete now.punished
  })
  for (const id of ids) await fs.rm(motionFile(id), { force: true })
}

export async function addClip(clip: Clip, motion: ClipMotion) {
  await write(motionFile(clip.id), motion)
  await change((now) => void now.clips.push(clip))
}

export const renameClip = (id: string, name: string) =>
  change((now) => {
    const clip = now.clips.find((c) => c.id === id)
    if (clip) clip.name = name
  })

/** Null puts back all of it. */
export const setTrim = (id: string, trim: Clip['trim'] | null) =>
  change((now) => {
    const clip = now.clips.find((c) => c.id === id)
    if (!clip) return
    if (trim) clip.trim = trim
    else delete clip.trim
  })

export const setDeleted = (ids: string[], isDeleted: boolean) =>
  change((now) => {
    for (const clip of now.clips.filter((c) => ids.includes(c.id))) {
      // One that became a scenario isn't in the Trash.
      if (isDeleted) Object.assign(clip, { isDeleted }, !clip.became && { deletedAt: Date.now() })
      else {
        delete clip.isDeleted
        delete clip.deletedAt
      }
    }
  })

/** Changes anything else about one, deleted or not. */
export const editClip = (id: string, edit: Partial<Clip>) =>
  change((now) => {
    const clip = now.clips.find((c) => c.id === id)
    if (clip) Object.assign(clip, edit)
  })
/** The clip that was converted to that scenario. */
export const clipBefore = async (scenario: string) => (await load()).clips.find((c) => c.became === scenario && c.isDeleted)
/** Where the file of the scenario it was converted from is kept. */
export const originalFile = (id: string) => path.join(dir(), `${id}.gci`)

export const trashedClips = async () => (await load()).clips.filter((c) => c.isDeleted && c.deletedAt)

/** Takes them out of the Trash for good. They stay on the list, marked. */
export async function dropClips(ids: string[]) {
  const gone = (await trashedClips()).filter((c) => ids.includes(c.id))
  if (!gone.length) return
  await change(() => gone.forEach((c) => delete c.deletedAt))
  for (const { id } of gone) for (const file of [motionFile(id), originalFile(id)]) await fs.rm(file, { force: true })
}

/** Before there was a Trash, a deleted clip kept its files until the app was next opened. The ones that still have them go in it. */
export async function adoptDeleted() {
  const found: Clip[] = []
  for (const clip of (await load()).clips) if (clip.isDeleted && !clip.deletedAt && !clip.became && (await fs.stat(motionFile(clip.id)).catch(() => null))) found.push(clip)
  if (found.length) await change(() => found.forEach((c) => (c.deletedAt = Date.now())))
}

/** Clips whose replay couldn't say what was missing, so it's only read once. */
const noStage = new Set<string>()

const reading = sharing<ClipMotion>()
const readWhole = (id: string) => reading(id, () => readKept(id))

async function readKept(id: string): Promise<ClipMotion> {
  const kept = JSON.parse(await fs.readFile(motionFile(id), 'utf8')) as ClipMotion
  const { stage } = kept.base
  if (noStage.has(id) || (kept.motion.hasFalls === FALLS && !lacksStage(kept.motion, stage))) return kept
  const clip = await anyClip(id)
  if (!clip) return kept
  let motion = kept.motion
  try {
    if (lacksStage(motion, stage) && stage === YOSHIS) motion = withStage(motion, stage, clip.from, null)
    const frames = readReplayFrames(clip.replay)
    if (lacksStage(motion, stage)) motion = withStage(motion, stage, clip.from, frames)
    motion = withFalls(motion, clip.from, frames)
  } catch {
    /* replay moved or unreadable */
  }
  if (motion === kept.motion) {
    noStage.add(id)
    return kept
  }
  const whole = { ...kept, motion }
  await write(motionFile(id), whole)
  return whole
}

/** The way it's trimmed, or `whole`. */
export async function readClipMotion(id: string, isWhole = false): Promise<ClipMotion> {
  const all = await readWhole(id)
  const trim = isWhole ? undefined : (await anyClip(id))?.trim
  if (!trim) return all
  const { from, to } = trim
  return { ...all, motion: cutMotion(all.motion, from, to), inputs: { hmn: all.inputs.hmn.slice(from, to), cpu: all.inputs.cpu.slice(from, to) } }
}

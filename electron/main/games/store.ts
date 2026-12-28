/** Your games, in <userData>/games.json: how each one went, so a replay is only read once for the list. */
import path from 'node:path'
import fs from 'node:fs/promises'
import { app } from 'electron'
import type { PlayerNames } from '../clipper/whoPlayed'
import { writeWhole } from '../wholeFile'
import type { Course } from './read'

export type Game = Course & {
  id: string
  replay: string
  name: string
  at: number
  stage: number
  /** Ports, from 0. */
  you: { port: number; ckind: number; costume: number }
  them: { port: number; ckind: number; costume: number }
  against?: PlayerNames
}
/** `game` is null when it isn't one of yours. */
type Looked = { size: number; game: Game | null }
type Kept = {
  /** Which player was you, when they were read: when that changes, the ones that weren't yours are read again. */
  me: string
  replays: Record<string, Looked>
}

const file = () => path.join(app.getPath('userData'), 'games.json')

let kept: Promise<Kept> | null = null
const load = (): Promise<Kept> =>
  (kept ??= fs.readFile(file(), 'utf8').then(
    (text): Kept => ({ me: '', replays: {}, ...(JSON.parse(text) as Partial<Kept>) }),
    (): Kept => ({ me: '', replays: {} }),
  ))

export const save = async () => writeWhole(file(), JSON.stringify(await load())).catch((e) => console.warn('[games] could not save the list', e))

export const readGames = async () => Object.values((await load()).replays).flatMap(({ game }) => game ?? []).sort((a, b) => b.at - a.at)
/** Games from somewhere else, like the ones a lesson came with. */
let more: () => Promise<Game[]> = async () => []
export const alsoLookIn = (games: typeof more) => void (more = games)

export const gameWith = async (id: string) => Object.values((await load()).replays).find(({ game }) => game?.id === id)?.game ?? (await more()).find((g) => g.id === id) ?? null
export const wasRead = async (replay: string, size: number) => (await load()).replays[replay]?.size === size
export const keep = async (replay: string, looked: Looked) => void ((await load()).replays[replay] = looked)

/** Forgets the ones that weren't yours if who you are has changed, and the ones that aren't there anymore. */
export async function tidy(me: string, isThere: (replay: string) => boolean) {
  const now = await load()
  for (const [replay, { game }] of Object.entries(now.replays)) if ((now.me !== me && !game) || !isThere(replay)) delete now.replays[replay]
  now.me = me
}

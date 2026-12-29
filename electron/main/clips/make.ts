/** Turns a finished game into clips: one for each of your D-pad right presses, and one for each punish you missed. */
import crypto from 'node:crypto'
import { readdirSync } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { SlippiGame } from '@slippi/slippi-js/node'
import { stageShort } from '../assistant/stages'
import type { Config } from '../clipper/config'
import { localTime } from '../clipper/localTime'
import { findMe } from '../clipper/savestates'
import type { ArtStore } from '../preview/art'
import { inputsFromFrames } from '../preview/motion'
import { buildScene } from '../preview/scene'
import { missedIn } from '../../../src/components/preview/punishes'
import { cutOf } from './cut'
import { FIRST, LAST_DEAD, endOf, isAboutTheLastGame, pressesIn, spanAt, spansOf, stocksOf, type Span } from './find'
import { shortName } from './names'
import { addClip, clipWith, isKnown, readClips, setDeleted, setLookedAt, setPunished, trimPunishes, type Clip } from './store'

/** What there is before the hit on shield, and after the last chance to punish it. */
const BEFORE = 180
const AFTER = 90

/** Same one each time, so looking through a replay again doesn't make it twice. */
export const idOf = (replay: string, what: string) => crypto.createHash('sha1').update(`${path.basename(replay)}:${what}`).digest('hex').slice(0, 16)

type Wanted = Span & { id: string; punish?: Clip['punish'] }

/** Everything about a game with you in it, ready to cut clips out of. Null when it isn't one. */
async function openGame(replay: string, config: Config) {
  const me = await findMe(replay, 'dpad-right', config)
  if ('error' in me) {
    console.log(`[clips] nothing from ${path.basename(replay)} (${me.error})`)
    return null
  }
  const game = new SlippiGame(replay)
  const settings = game.getSettings()
  const frames = game.getFrames()
  const them = settings?.players.find((p) => p.playerIndex !== me.playerIndex)
  if (!settings || !them) return null
  const startedAt = me.startAt ? Date.parse(me.startAt) : (await fs.stat(replay)).mtimeMs
  const day = (me.startAt && localTime(me.startAt)?.slice(0, 10)) || undefined
  const partOf = (from: number, length: number) => cutOf(frames, settings, me.playerIndex, them.playerIndex, from, length)
  const add = async ({ id, ...span }: Wanted): Promise<Clip | null> => {
    if (await isKnown(id)) return null
    const length = span.to - span.from + 1
    const part = partOf(span.from, length)
    if (!part) return null
    const seconds = Math.max(0, Math.floor(span.press / 60))
    const clip: Clip = {
      ...span,
      id,
      name: [shortName(part.base.cpu), stageShort(part.base.stage), `${Math.floor(seconds / 60)}.${String(seconds % 60).padStart(2, '0')}`, day].filter(Boolean).join(' '),
      replay,
      at: startedAt + Math.round((span.press / 60) * 1000),
      opponent: part.base.cpu,
      opponentCostume: them.characterColor ?? 0,
      ...(me.against && { against: me.against }),
    }
    await addClip(clip, {
      ...part,
      inputs: { hmn: inputsFromFrames(frames, me.playerIndex, span.from, length), cpu: inputsFromFrames(frames, them.playerIndex, span.from, length) },
    })
    return clip
  }
  const order = Object.keys(frames).map(Number).sort((a, b) => a - b)
  const doing = (player: number) =>
    order.flatMap((frame) => {
      const action = frames[frame].players[player]?.post.actionStateId
      return typeof action === 'number' ? [{ frame, action }] : []
    })
  const [yours, theirs] = [doing(me.playerIndex), doing(them.playerIndex)]
  const stocks = [...stocksOf('you', yours), ...stocksOf('them', theirs)]
  const last = order[order.length - 1]
  const isOut = (who: 'you' | 'them') => ((who === 'you' ? yours : theirs).at(-1)?.action ?? Infinity) <= LAST_DEAD
  return { me: me.playerIndex, last, startedAt, stocks, end: () => endOf(last, stocks, isOut), partOf, add }
}

/** From the end of one game to the start of the next: long enough to pick a stage or change characters. */
const BETWEEN_GAMES_MS = 10 * 60 * 1000

/** The game you played right before one that started then, from the same folder. */
function gameBefore(replay: string, startedAt: number): string | null {
  const folder = path.dirname(replay)
  let found: { file: string; at: number; end: number } | null = null
  for (const name of readdirSync(folder)) {
    const file = path.join(folder, name)
    if (!name.endsWith('.slp') || file === replay) continue
    try {
      const metadata = new SlippiGame(file).getMetadata()
      const at = Date.parse(metadata?.startAt ?? '')
      if (at < startedAt && at > (found?.at ?? -Infinity)) found = { file, at, end: at + ((metadata?.lastFrame ?? 0) / 60) * 1000 }
    } catch {
      // Not a replay, or one that was cut off.
    }
  }
  return found && startedAt - found.end <= BETWEEN_GAMES_MS ? found.file : null
}

/** How the game before this one ended, for a press during the countdown. */
async function endOfLastGame(replay: string, startedAt: number, config: Config): Promise<Clip[]> {
  const before = gameBefore(replay, startedAt)
  const game = before && (await openGame(before, config))
  if (!before || !game) return []
  const span = game.end()
  // You can have pressed for the same stock while it was going on.
  if ((await readClips()).some((c) => c.replay === before && c.from <= span.from && c.to >= span.to)) return []
  return addAll(game, [{ ...span, id: idOf(before, 'end') }])
}

async function addAll(game: NonNullable<Awaited<ReturnType<typeof openGame>>>, wanted: Wanted[]) {
  const made: Clip[] = []
  for (const w of wanted) {
    const clip = await game.add(w)
    if (clip) made.push(clip)
  }
  return made
}

/** The clips it made. */
export async function makeClips(replay: string, config: Config): Promise<Clip[]> {
  const slp = await fs.readFile(replay)
  const presses = pressesIn(slp)
  const game = presses.right.length ? await openGame(replay, config) : null
  const made = game ? await addAll(game, spansOf(presses, game.me, game.stocks).map((span) => ({ ...span, id: idOf(replay, `${span.press}`) }))) : []
  if (game && isAboutTheLastGame(presses, game.me)) made.push(...(await endOfLastGame(replay, game.startedAt, config)))
  await setLookedAt(replay, slp.length)
  return made
}

/** The clip D-pad right would have made at that frame. Null when it isn't your game or there's nothing there. */
export async function makeClipAt(replay: string, config: Config, press: number, from: number): Promise<Clip | null> {
  const game = await openGame(replay, config)
  if (!game) return null
  const id = idOf(replay, `${press}`)
  if (await isKnown(id)) {
    await setDeleted([id], false)
    return (await clipWith(id)) ?? null
  }
  const span = spanAt(press, game.last, game.stocks)
  return game.add({ ...span, from: Math.min(span.from, from), to: Math.max(span.to, Math.min(press, game.last)), id })
}

/** Exactly that part of a game, both ends included. */
export async function makeClipOf(replay: string, config: Config, from: number, to: number): Promise<Clip | null> {
  const game = await openGame(replay, config)
  if (!game) return null
  const id = idOf(replay, `${from}-${to}`)
  if (await isKnown(id)) {
    await setDeleted([id], false)
    return (await clipWith(id)) ?? null
  }
  return game.add({ from: Math.max(FIRST, from), to: Math.min(game.last, to), press: to, id })
}

/** The ones you missed, from the whole game. What they missed is only marked on the timeline. */
export async function makePunishes(replay: string, config: Config, art: Pick<ArtStore, 'load'>): Promise<Clip[]> {
  const { size } = await fs.stat(replay)
  const game = await openGame(replay, config)
  const whole = game?.partOf(FIRST, game.last - FIRST + 1)
  const made: Clip[] = []
  if (game && whole) {
    const { punishes } = await buildScene(whole.base, whole.motion.frames, art, null, whole.motion.around)
    const wanted = missedIn(punishes)
      .filter((p) => p.who === 'you')
      .map((p): Wanted => {
        const [hit, free, until] = [p.from, p.free, p.until].map((f) => f + FIRST)
        const from = Math.max(FIRST, hit - BEFORE)
        return {
          id: idOf(replay, `punish ${hit}`),
          from,
          to: Math.min(game.last, until + AFTER),
          press: free,
          punish: { move: p.moves[0].move, plus: p.until - p.free, at: free - from, hit, until },
        }
      })
    made.push(...(await addAll(game, wanted)))
    await trimPunishes()
  }
  await setPunished(replay, size)
  return made
}

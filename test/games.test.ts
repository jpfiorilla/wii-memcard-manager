import { describe, expect, it } from 'vitest'
import { describeGame, gameStarters } from '../electron/main/chat/game'
import { courseOf, type GameStock } from '../electron/main/games/read'
import { bySet } from '../src/components/playlists/sets'
import { clock } from '../src/components/preview/clock'
import type { CardRecording } from '../src/vite-env'

const POST = 0x38
const END = 0x39
const DEAD = 0
const PLATFORM = 0x0c
const STAND = 0x0e

type Doing = [action: number, percent: number, stocks: number]
/** A replay with only what everyone is doing in it, from the first frame the app shows. */
function slp(frames: [Doing, Doing][], { end, twice }: { end?: [method: number, quitter: number]; twice?: number } = {}) {
  const events = [Buffer.from([0x35, 7, POST, 0, 0x34, END, 0, 2])]
  const add = (frame: number, [a, b]: [Doing, Doing]) =>
    [a, b].forEach(([action, percent, stocks], port) => {
      const e = Buffer.alloc(0x35)
      e[0] = POST
      e.writeInt32BE(frame - 39, 1)
      e[5] = port
      e.writeUInt16BE(action, 8)
      e.writeFloatBE(percent, 0x16)
      e[0x21] = stocks
      events.push(e)
    })
  frames.forEach((f, i) => {
    // Online it can guess wrong first.
    if (i === twice) add(i, [[DEAD, 0, 0], [DEAD, 0, 0]])
    add(i, f)
  })
  if (end) events.push(Buffer.from([END, ...end]))
  const raw = Buffer.concat(events)
  const size = Buffer.alloc(4)
  size.writeUInt32BE(raw.length)
  return Buffer.concat([Buffer.from('{U\x03raw[$U#l'), size, raw, Buffer.from('U\x08metadata{}}')])
}
const times = <T,>(n: number, value: T): T[] => Array.from({ length: n }, () => value)
const fine: Doing = [STAND, 20, 2]

describe('reading how a game went', () => {
  const game: [Doing, Doing][] = [
    ...times(100, [[STAND, 30, 2], [STAND, 87.6, 2]] as [Doing, Doing]),
    ...times(60, [[STAND, 30, 2], [DEAD, 87.6, 1]] as [Doing, Doing]),
    ...times(40, [[STAND, 30, 2], [PLATFORM, 0, 1]] as [Doing, Doing]),
    ...times(50, [[STAND, 30, 2], [STAND, 140, 1]] as [Doing, Doing]),
    [[STAND, 30, 2], [DEAD, 140, 0]],
  ]
  it('finds every stock, when it was lost and at what percent', () => {
    expect(courseOf(slp(game), 0, 1)).toEqual({
      length: 251,
      left: [2, 0],
      winner: 'you',
      stocks: [
        { who: 'you', from: 0, to: 250, percent: 30, isLost: false },
        { who: 'them', from: 0, to: 100, percent: 87, isLost: true },
        { who: 'them', from: 200, to: 250, percent: 140, isLost: true },
      ],
    })
    expect(courseOf(slp(game), 1, 0)).toMatchObject({ winner: 'them', left: [0, 2] })
  })
  it('counts the last stock even when the replay still has it', () => {
    const early = [...game.slice(0, -1), [[STAND, 30, 2], [DEAD, 140, 1]] as [Doing, Doing]]
    expect(courseOf(slp(early), 0, 1)).toMatchObject({ winner: 'you', left: [2, 0] })
  })
  it('goes by the last try at a frame', () => expect(courseOf(slp(times(50, [fine, fine]), { twice: 20 }), 0, 1)!.stocks).toHaveLength(2))
  it('gives a game someone quit to the other one, and nobody one that only stopped', () => {
    expect(courseOf(slp(times(50, [fine, fine]), { end: [7, 0] }), 0, 1)!.winner).toBe('them')
    expect(courseOf(slp(times(50, [fine, fine])), 0, 1)!.winner).toBeNull()
  })
  it('is nothing for something else', () => expect(courseOf(Buffer.from('not a replay'), 0, 1)).toBeNull())
})

describe('games in a row', () => {
  const HOUR = 3_600_000
  const at = (minutes: number, code: string | undefined, winner: 'you' | 'them' | null = 'you', opponent = 2) =>
    ({ path: `game:${minutes}`, opponent, against: code ? { code } : undefined, mtimeMs: HOUR * 100 + minutes * 60_000, game: { length: 3 * 3600, winner } }) as unknown as CardRecording
  const sets = (...games: CardRecording[]) => bySet(games).map((s) => [s.games.length, ...s.score])
  it('against the same person are a set, with the score', () => expect(sets(at(12, 'A#1', 'them'), at(8, 'A#1'), at(4, 'A#1'), at(0, 'B#2'))).toEqual([[3, 2, 1], [1, 1, 0]]))
  it('a long break starts another', () => expect(sets(at(60, 'A#1'), at(0, 'A#1'))).toHaveLength(2))
  it('without a code it goes by who they play', () => expect(sets(at(8, undefined), at(4, undefined), at(0, undefined, 'you', 9))).toEqual([[2, 2, 0], [1, 1, 0]]))
})

describe('talking about a game', () => {
  const stock = (who: 'you' | 'them', from: number, to: number, percent: number, isLost = true): GameStock => ({ who, from, to, percent, isLost })
  const lost = { length: 9000, winner: 'them' as const, left: [0, 1] as [number, number], stocks: [stock('them', 0, 1200, 60), stock('you', 0, 5000, 120), stock('you', 5100, 9000, 90), stock('them', 1300, 9000, 40, false)] }
  it('says how it went before everything that happened', () => {
    const text = describeGame(lost)
    expect(text).toContain('1201: Them, at 60%. You 2, them 1.\n5001: You, at 120%. You 1, them 1.\n9001: You, at 90%. You 0, them 1.\nThey won.')
    expect(text).toContain('[9000] reads "2:30"')
  })
  it('asks what fits it', () => {
    expect(gameStarters(lost).slice(0, 2)).toEqual(['Where did I lose this game?', 'How did I lose my lead?'])
    expect(gameStarters({ ...lost, winner: 'you' })[0]).toBe('What almost lost me this game?')
  })
  it('has times like the game', () => expect([0, 59, 11680].map(clock)).toEqual(['0:00', '0:00', '3:14']))
})

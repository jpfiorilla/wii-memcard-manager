/**
 * Which player in a 1v1 replay is you, for savestates. In a game with connect codes your code
 * decides, so a friend's online game on your Wii is never yours. Offline
 * replays have none, so it goes by your nametag and port from clip settings, then your main. Only
 * when that doesn't settle it (a ditto, or neither played it) does your tag, because tournament
 * files can have the two players' tags swapped, then your color, and last who pressed the clip
 * button. Tags do say whether the game is yours at all.
 * Pure, so it is unit-tested; savestates.ts reads the replay with slippi-js.
 */
import type { Config } from './config'
import { isSameTag } from './playerTags'

export type ReplayPlayer = {
  /** 0-3, the port index slp-savestates' --port takes. */
  playerIndex: number
  character: string
  /** 0 = the character's default color. */
  costume?: number
  /** From a tournament's files; see playerTags.ts. */
  tag?: string
  nametag: string
  connectCode: string
  /** Times this player pressed the clip button. */
  presses: number
}

export type Identified = { playerIndex: number } | { error: string }

const lower = (s: string) => s.trim().toLowerCase()

export function identifyMe(players: ReplayPlayer[], me: Config['me'], main?: string, mainCostume: number | null = null): Identified {
  if (players.length !== 2) return { error: 'not a 1v1 game' }
  const isOnline = players.some((p) => p.connectCode.length > 0) && me.connectCodes.length > 0
  if (isOnline) {
    const hits = players.filter((p) => me.connectCodes.some((c) => lower(c) === lower(p.connectCode)))
    return hits.length === 1 ? { playerIndex: hits[0].playerIndex } : { error: 'you are not in this game' }
  }
  const hasMyTag = (p: ReplayPlayer) => Boolean(me.tag && p.tag && isSameTag(me.tag, p.tag))
  if (me.tag && players.every((p) => p.tag) && !players.some(hasMyTag)) return { error: 'you are not in this game' }
  const checks: ((p: ReplayPlayer) => boolean)[] = [
    (p) => me.nametags.some((t) => t.length > 0 && lower(t) === lower(p.nametag)),
    (p) => me.ports.includes(p.playerIndex + 1),
    (p) => me.characters.some((c) => lower(c) === lower(p.character)),
    (p) => Boolean(main) && lower(main!) === lower(p.character),
    hasMyTag,
    (p) => Boolean(main) && lower(main!) === lower(p.character) && mainCostume !== null && p.costume === mainCostume,
    (p) => p.presses > 0,
  ]
  for (const check of checks) {
    const hits = players.filter(check)
    if (hits.length === 1) return { playerIndex: hits[0].playerIndex }
  }
  if (players.every((p) => p.presses === 0)) return { error: 'no clip button presses' }
  return { error: "couldn't tell which player is you" }
}

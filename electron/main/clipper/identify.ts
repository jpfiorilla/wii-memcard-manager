/**
 * Which player in a 1v1 replay is you, for savestates. In a game with connect codes your code
 * decides, so a friend's online game on your Wii is never yours. In a tournament replay with both
 * tags, your tag does: the character can't (you may not have played your main) and neither can the
 * clip button (opponents press D-pad down too). Other offline tournament setups have
 * none, so it falls back on your nametag, port and character from clip settings, and last on who
 * pressed the clip button (opponents don't mark moments for you).
 * Pure, so it is unit-tested; savestates.ts reads the replay with slippi-js.
 */
import type { Config } from './config'
import { isSameTag } from './playerTags'

export type ReplayPlayer = {
  /** 0-3, the port index slp-savestates' --port takes. */
  playerIndex: number
  character: string
  /** From a tournament's files; see playerTags.ts. */
  tag?: string
  nametag: string
  connectCode: string
  /** Times this player pressed the clip button. */
  presses: number
}

export type Identified = { playerIndex: number } | { error: string }

const lower = (s: string) => s.trim().toLowerCase()

export function identifyMe(players: ReplayPlayer[], me: Config['me']): Identified {
  if (players.length !== 2) return { error: 'not a 1v1 game' }
  const isOnline = players.some((p) => p.connectCode.length > 0) && me.connectCodes.length > 0
  if (isOnline) {
    const hits = players.filter((p) => me.connectCodes.some((c) => lower(c) === lower(p.connectCode)))
    return hits.length === 1 ? { playerIndex: hits[0].playerIndex } : { error: 'you are not in this game' }
  }
  const myTag = me.tag
  if (myTag) {
    const hits = players.filter((p) => p.tag && isSameTag(myTag, p.tag))
    if (hits.length === 1) return { playerIndex: hits[0].playerIndex }
    if (players.every((p) => p.tag)) return { error: 'you are not in this game' }
  }
  const checks: ((p: ReplayPlayer) => boolean)[] = [
    (p) => me.nametags.some((t) => t.length > 0 && lower(t) === lower(p.nametag)),
    (p) => me.ports.includes(p.playerIndex + 1),
    (p) => me.characters.some((c) => lower(c) === lower(p.character)),
    (p) => p.presses > 0,
  ]
  for (const check of checks) {
    const hits = players.filter(check)
    if (hits.length === 1) return { playerIndex: hits[0].playerIndex }
  }
  if (players.every((p) => p.presses === 0)) return { error: 'no clip button presses' }
  return { error: "couldn't tell which player is you" }
}

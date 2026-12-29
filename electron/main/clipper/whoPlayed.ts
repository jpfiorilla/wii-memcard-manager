/**
 * Who was in the game a scenario comes from. Each thing the replay knows is kept apart, because they
 * identify someone to different degrees: a tag is who they are in brackets, a connect code is one account, an in-game tag is whatever
 * was typed on that setup, and a Slippi username can be changed any time and is only a hint.
 * Pure, so it is unit-tested; scenarioPlayers.ts saves it.
 */
import type { Tags } from './playerTags'

/** What's known about someone, from most to least identifying. */
export type PlayerNames = { tag?: string; code?: string; nametag?: string; username?: string }
export type WhoPlayed = { you: PlayerNames; opponent: PlayerNames }

type SettingsPlayer = { playerIndex: number; connectCode?: string | null; displayName?: string | null; nametag?: string | null }
/** Where online replays from before Slippi 3.9 have the names. */
type MetadataPlayers = Record<string, { names?: { netplay?: string | null; code?: string | null } | null } | undefined>

export function whoPlayed(players: SettingsPlayer[], metadata: MetadataPlayers | null | undefined, you: number, tags: Tags = {}): WhoPlayed | null {
  const me = players.find((p) => p.playerIndex === you)
  const them = players.find((p) => p.playerIndex !== you)
  if (!me || !them) return null
  const names = (p: SettingsPlayer): PlayerNames => {
    const old = metadata?.[p.playerIndex]?.names
    const code = p.connectCode?.trim() || old?.code?.trim()
    const nametag = p.nametag?.trim()
    // Without a code it isn't an account's name; a tournament tool wrote the tag there.
    const username = code ? p.displayName?.trim() || old?.netplay?.trim() : undefined
    const tag = tags[p.playerIndex]
    return { ...(tag && { tag }), ...(code && { code: code.toUpperCase() }), ...(nametag && { nametag }), ...(username && { username }) }
  }
  return { you: names(me), opponent: names(them) }
}

/** A tag given to someone's connect code by hand wins over what a replay said. */
export function withKnownTag(names: PlayerNames, codes: Record<string, string>): PlayerNames {
  const tag = names.code && codes[names.code]
  return tag ? { ...names, tag } : names
}

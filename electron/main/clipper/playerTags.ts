/**
 * Players' tags in tournament replays, which have no connect codes. Replay Manager for Slippi
 * (which Lucky Stats is fed from) leaves them in three places, best first:
 *   - context.json next to the replays: each game's full tags, by port
 *   - the file name: "1 - Guava (Peach), a horse who can drive (Marth) - Battlefield.slp", which
 *     Lucky Stats turns into "01-1_-_Guava_Peach_a_horse_who_can_drive_Marth_-_Battlefield.slp"
 *   - the replay's own display name, cut to 15 characters
 */
import fs from 'node:fs'
import path from 'node:path'

export type TagPlayer = { playerIndex: number; characterId?: number | null; displayName?: string | null; connectCode?: string | null }
/** Tag by playerIndex. */
export type Tags = Record<number, string>

const DISPLAY_NAME_LENGTH = 15
/** What the file names call each character, by external character id. */
const FILE_NAME_CHARACTERS = [
  'Falcon', 'DK', 'Fox', 'GW', 'Kirby', 'Bowser', 'Link', 'Luigi', 'Mario', 'Marth', 'Mewtwo', 'Ness', 'Peach',
  'Pikachu', 'ICs', 'Puff', 'Samus', 'Yoshi', 'Zelda', 'Sheik', 'Falco', 'YL', 'Doc', 'Roy', 'Pichu', 'Ganon',
]

const plain = (s: string) => s.normalize('NFKC').replace(/[_\s]+/g, ' ').trim().toLowerCase()

/** The same tag, also when `other` was cut short by the replay. */
export function isSameTag(tag: string, other: string): boolean {
  const [a, b] = [plain(tag), plain(other)]
  if (!a || !b) return false
  return a === b || ([...other].length === DISPLAY_NAME_LENGTH && a.startsWith(b))
}

/** False when the replay itself says a different name, e.g. a context.json from another set. */
const fits = (tag: string, p: TagPlayer) => {
  const own = p.displayName?.trim()
  if (!own) return true
  // File names lose punctuation, so only letters and digits count.
  const letters = (s: string) => plain(s).replace(/[^\p{L}\p{N}]/gu, '')
  return letters(tag).startsWith(letters(own)) || letters(own).startsWith(letters(tag))
}

/** The tags the right way round, for files that have the two players' tags swapped. */
export function tagsWithYou(tags: Tags, you: number, myTag: string | undefined): Tags {
  const them = Object.keys(tags).map(Number).find((i) => i !== you)
  if (!myTag || them === undefined || !tags[you]) return tags
  const isSwapped = isSameTag(myTag, tags[them]) && !isSameTag(myTag, tags[you])
  return isSwapped ? { [you]: tags[them], [them]: tags[you] } : tags
}

type ContextSlot = { displayNames?: string[]; ports?: number[] }

const gameNumber = (fileName: string) => Number(fileName.match(/^0*(\d+)(?=-\d+[_ ]|[_ ])/)?.[1] ?? 0)

export function tagsFromContext(context: unknown, fileName: string, players: TagPlayer[]): Tags | null {
  const scores = (context as { scores?: { slots?: ContextSlot[] }[] } | null)?.scores
  if (!Array.isArray(scores)) return null
  const read = (slots: ContextSlot[] | undefined): Tags | null => {
    const tags: Tags = {}
    for (const p of players) {
      const slot = slots?.find((s) => s.ports?.length === 1 && s.ports[0] === p.playerIndex + 1)
      const tag = slot?.displayNames?.[0]?.trim()
      if (!tag || !fits(tag, p)) return null
      tags[p.playerIndex] = tag
    }
    return tags
  }
  const own = scores[gameNumber(fileName) - 1]
  if (own) return read(own.slots)
  // Renamed file: fine as long as nobody switched ports during the set.
  const all = scores.map((s) => read(s.slots))
  return all[0] && all.every((t) => JSON.stringify(t) === JSON.stringify(all[0])) ? all[0] : null
}

export function tagsFromFileName(fileName: string, players: TagPlayer[]): Tags | null {
  if (players.length !== 2) return null
  const inPortOrder = [...players].sort((a, b) => a.playerIndex - b.playerIndex)
  const [one, two] = inPortOrder.map((p) => FILE_NAME_CHARACTERS[p.characterId ?? -1])
  if (!one || !two) return null
  const words = fileName.replace(/\.slp$/i, '').replace(/[_\s]+/g, ' ')
  const m = words.match(new RegExp(`^\\d+(?:-\\d+)? - (.+?) \\(?${one}\\)?,? (.+) \\(?${two}\\)? - [^-]+$`))
  if (!m) return null
  const tags = [m[1].trim(), m[2].trim()]
  if (!inPortOrder.every((p, i) => fits(tags[i], p))) return null
  return { [inPortOrder[0].playerIndex]: tags[0], [inPortOrder[1].playerIndex]: tags[1] }
}

export function readTags(replay: string, players: TagPlayer[]): Tags {
  // Online, the display name is a Slippi username, not a tag.
  if (players.some((p) => p.connectCode)) return {}
  let context: unknown = null
  try {
    context = JSON.parse(fs.readFileSync(path.join(path.dirname(replay), 'context.json'), 'utf8'))
  } catch {
    /* most folders have none */
  }
  const fileName = path.basename(replay)
  const found = tagsFromContext(context, fileName, players) ?? tagsFromFileName(fileName, players)
  if (found) return found
  return Object.fromEntries(players.flatMap((p) => (p.displayName?.trim() ? [[p.playerIndex, p.displayName.trim()]] : [])))
}

/** Who a set's folder or game says it was between: "vs WRAP (WR2)", "LR2 - WRAP (Falco) vs Bongo (Fox)", "1 - WRAP (Falco), Bongo (Fox) - Battlefield.slp". */
export function tagsInName(name: string): string[] {
  const game = name.match(/^\d+(?:-\d+)? - (.+ \([^()]+\), .+ \([^()]+\)) - [^-]+\.slp$/i)
  const sides = game ? game[1].split(/(?<=\)), /) : name.match(/^(?:(.+) )?vs\.? (.+)$/i)?.slice(1)
  if (!sides) return []
  const [left, right] = sides
  // Before "vs" there's also the round or the date, so only a name with its characters counts there.
  const first = left && /\([^()]+\)$/.test(left) ? left.replace(/^.* - /, '') : ''
  return [first, right].flatMap((side) => {
    const isTeam = /\) \+ /.test(side)
    return (isTeam ? side.split(/(?<=\)) \+ /) : [side]).map((t) => t.replace(/(\s*\([^()]*\))+$/, '').trim())
    // "[some fox]" is someone whose tag wasn't known.
  }).filter((t) => t && !t.startsWith('['))
}

/** What Claude is asked to get out of a lesson, and what's kept of its answer. Pure, so it is unit-tested. */
import { withMoveNames } from '../chat/pointed'
import type { Moment } from './moments'
import { namesIn } from './transcript'
import type { Line, Place, Speaker, Takeaway, Turn } from './types'

export const SYSTEM = `You go through the transcript of a Super Smash Bros. Melee lesson for the player who took it. They know the game well. An hour of talking should become the few things they work on, and where in their games each one happened.

Who's who: the player played the games. The coach is telling them what to do. The player explains what they were going for, asks, guesses and agrees. The coach explains, corrects and tells them what to do instead. Sometimes only the coach talks. Captions put both on the same line and miss most changes of speaker, so go by what's said. When one line has both, give it to whoever says more on it.

Captions mishear Melee. "Dare" is dAir, "snare" and "nare" are nAir, "bear" or "fair" can be fAir or dAir, "Ronald" is Randall, "KO to chase" is Kodo chase, "uncle punch" is UnclePunch. When what's in the game settles which move it was, go by the game.

Takeaways:
- Only what the coach wants them to do or know. Never what the player guessed and the coach turned down, or what the coach took back.
- Something said about five moments is one takeaway with five places.
- Two or three are main: what the coach says matters most, comes back to, or sums up at the end. What made something click for the player counts too. The rest are the smaller ones, at most ten. Leave out small talk, praise, and what's only true of one odd moment.
- Write each like a short note to yourself, telling you what to do: "Wait for the missed tech before you crouch". At most twelve words, no "the coach said", no reason unless it doesn't make sense without it. Move names: jab, fTilt, upTilt, dTilt, fSmash, upSmash, dSmash, nAir, fAir, bAir, upAir, dAir, fThrow, upThrow. Never put 's on a move or a character.

Places:
- You may get lists of what happened in the games or scenarios. A place is one id from those lists: the moment the coach is talking about, usually the start of the move or of what went wrong. Never make one up.
- If the coach talks while the game plays without stopping, a comment comes 1 to 6 seconds after what it's about, and all of them are off by the same amount. Work that out from the ones that can only be one thing, then use it for the rest. If they stop and go back, the times in the transcript mean nothing: go by the order and by what's described.
- Leave a place out when you can't tell. A wrong one is worse than none.
- "said" is what the coach says about that moment, cleaned up and spoken to the player, at most twenty words.

Answer with JSON only, nothing around it:
{"title": "what it was about, at most five words",
 "sure": true or false, whether you can tell the player from the coach,
 "turns": [[line, "you" or "coach"], ...] every line where someone else starts talking, starting with the first line. "you" is the player,
 "takeaways": [{"text": "...", "main": true or false, "lines": [[from, to], ...] where in the transcript it comes from, "places": [{"at": "A12", "said": "..."}]}]}`

/** `you` is the name the player goes by in the transcript, or something they say in it, once they've said which one they are. */
export function lessonPrompt(lines: Line[], recordings: string[], you?: string): string {
  const names = namesIn(lines)
  return [
    ...recordings,
    ...(you ? [names.includes(you) ? `The player is "${you}" in the transcript. That's certain.` : `The player is the one who says "${you}". That's certain.`] : names.length ? [`The transcript has names in it: ${names.join(', ')}.`] : []),
    `The transcript, with a number for every line${lines.some((l) => l.at !== null) ? ' and the time in the video' : ''}:`,
    lines.map((l, i) => `${i + 1}${l.at === null ? '' : ` ${Math.floor(l.at / 60)}:${String(l.at % 60).padStart(2, '0')}`} ${l.name ? `${l.name}: ` : ''}${l.text}`).join('\n'),
  ].join('\n\n')
}

export type LessonRead = { title: string; isSureWho: boolean; turns: Turn[]; takeaways: Omit<Takeaway, 'id'>[] }
export type Known = { in: string; moments: Moment[] }

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])
const words = (x: unknown) => (typeof x === 'string' ? withMoveNames(x.trim()) : '')

/** Keeps only what's really there: lines that exist, and moments from the lists it was given. */
export function readAnswer(answer: string, count: number, known: Known[]): LessonRead {
  let said: unknown
  try {
    said = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1))
  } catch {
    throw new Error("Claude's answer got cut off. Try again.")
  }
  if (!isObject(said)) throw new Error("Claude's answer didn't make sense. Try again.")
  const line = (x: unknown) => (typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= count ? x - 1 : null)
  const turns = list(said.turns).flatMap((t): Turn[] => {
    const [at, who] = list(t)
    const from = line(at)
    return from !== null && (who === 'you' || who === 'coach') ? [{ line: from, who }] : []
  })
  turns.sort((a, b) => a.line - b.line)
  const places = new Map(known.flatMap(({ in: where, moments }) => moments.map((m) => [m.id, { in: where, frame: m.frame }] as const)))
  const takeaways = list(said.takeaways).flatMap((t): Omit<Takeaway, 'id'>[] => {
    if (!isObject(t) || !words(t.text)) return []
    const found = list(t.places).flatMap((p): Place[] => {
      const at = isObject(p) && typeof p.at === 'string' ? places.get(p.at) : undefined
      return at ? [{ ...at, said: words((p as Record<string, unknown>).said) }] : []
    })
    const lines = list(t.lines).flatMap((l): [number, number][] => {
      const [from, to] = list(l).map(line)
      return from !== null && from !== undefined ? [[from, Math.max(from, to ?? from)]] : []
    })
    const isSame = (a: Place, b: Place) => a.in === b.in && a.frame === b.frame
    return [{ text: words(t.text).replace(/\.$/, ''), isMain: t.main === true, places: found.filter((p, i) => found.findIndex((q) => isSame(p, q)) === i), lines }]
  })
  if (!takeaways.length) throw new Error("Claude didn't find anything to work on in that. Is it a lesson?")
  return { title: words(said.title), isSureWho: said.sure === true, turns: turns.filter((t, i) => t.who !== (turns[i - 1]?.who as Speaker | undefined)), takeaways }
}

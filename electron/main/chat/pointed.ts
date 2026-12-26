/** Whether an answer points at what it talks about, so they never have to find it themselves. */
import { POINTED } from '../../../src/components/preview/marks'
import type { Scene } from '../preview/scene'

const FULL: [RegExp, string][] = [
  [/\b(forward|up|down)[ -]tilt/gi, 'Tilt'],
  [/\b(forward|up|down)[ -]smash/gi, 'Smash'],
  [/\b(neutral|forward|back|up|down)[ -](?:aerial|air)(?=s?\b)/gi, 'Air'],
  [/\b(forward|back|up|down)[ -]throw/gi, 'Throw'],
  [/\b(neutral|side|up|down)[ -]b\b/gi, 'B'],
]
const SHORT: Record<string, string> = { neutral: 'n', forward: 'f', back: 'b', up: 'up', down: 'd' }

/** Moves by the names the rest of the app has for them: "down tilt" is dTilt, "up B" is upB. */
export const withMoveNames = (answer: string) =>
  FULL.reduce((text, [form, kind]) => text.replace(form, (_, way: string) => `${kind === 'B' ? way.toLowerCase() : SHORT[way.toLowerCase()]}${kind}`), answer)

/** Everyone does these all the time, so the words are rarely about one of them. */
const EVERYDAY = new Set(['Stand', 'Fall', 'Jump', 'Jumpsquat', 'Walk', 'Dash', 'Run', 'Run brake', 'Turn', 'Land', 'Crouch', 'Tumble', 'Hitstun', 'Shieldstun', 'Shield', 'Helpless', 'Dead', 'Ledge', 'Grabbed', 'Thrown', 'Item'])
/** Said another way than the app does. */
const ALSO: Record<string, string> = { Waveland: 'wave(?:land|dash)(?:ed|es|ing)?', Airdodge: 'air ?dodge[ds]?', Spotdodge: 'spot ?dodge[ds]?' }
const PLACES = ['ledge', 'edge', 'platform']
/** "There's" and "there was" aren't places. */
const THERE = /\bthere\b(?!['’]|\s+(?:is|are|was|were)\b)/i

/** Moves that are in the clip and places on the stage that an answer mentions but never points at. Each one once. */
export function unpointed(answer: string, scene: Scene): string[] {
  const linked = [...answer.matchAll(POINTED)].map((m) => m[1]).join(' / ')
  const plain = answer.replace(POINTED, ' ')
  const names = new Set((scene.states ?? []).flat().map((s) => s.name).filter((n) => !EVERYDAY.has(n)))
  const missing = (form: RegExp) => (form.test(linked) ? [] : [form.exec(plain)?.[0] ?? []].flat())
  const words = [...names].map((n) => new RegExp(`\\b${ALSO[n] ?? n.replace(/ /g, '[ -]?')}s?\\b`, 'i'))
  return [...new Set([...words, ...PLACES.map((p) => new RegExp(`\\b${p}\\b`, 'i')), THERE].flatMap(missing).map((w) => w.toLowerCase() === 'there' ? 'there' : w))]
}

/** What Claude is given with a question, whichever way it's asked. */
import type { Question } from './ask'
import { describeClip } from './events'
import { describeGame } from './game'
import { COACHING } from './prompt'
import type { Trail } from './tools'

/** Also writes down what it was shown, for checking the answer against. */
export function clipContext(q: Pick<Question, 'scene' | 'game' | 'name' | 'notes' | 'question' | 'frame' | 'earlier'>, trail: Trail) {
  const context = `${q.game ? `The game is "${q.name}".\n${describeGame(q.game)}\n\n` : `The clip is "${q.name}".\n`}${describeClip(q.scene)}${q.notes ? `\n\n${q.notes}` : ''}`
  trail.shown.push(COACHING, context, q.question, ...q.earlier.flatMap((t) => [t.question, ...(t.wrong === undefined && !t.unchecked.length ? [t.answer] : []), t.wrong ?? '']))
  trail.frames.push([q.frame, q.frame])
  return { context, prompt: `${q.question}\n\n(The player is on frame ${q.frame}.)` }
}

const numbersNote = (unchecked: number[]) =>
  unchecked.length ? ` ${unchecked.join(', ')} ${unchecked.length > 1 ? "aren't" : "isn't"} in anything you were shown or looked up. Look it up or leave it out.` : ''

const pointingNote = (words: string[]) =>
  words.length
    ? ` You talk about ${words.map((w) => `"${w}"`).join(', ')} without pointing at ${words.length > 1 ? 'them' : 'it'}. Where that's something that happened or a place on this stage, point at it on the words that say it. Leave it alone where it's only about what could have happened.`
    : ''

/** What's wrong with a draft, for one more try. */
export const fixDraft = (unchecked: number[], words: string[]) =>
  `(From the app, not them. They haven't seen that answer yet.${numbersNote(unchecked)}${pointingNote(words)} Then give the whole answer again without mentioning this.)`

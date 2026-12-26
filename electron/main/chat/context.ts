/** What Claude is given with a question, whichever way it's asked. */
import type { Question } from './ask'
import { describeClip } from './events'
import type { Trail } from './tools'

/** Also writes down what it was shown, for checking the answer against. */
export function clipContext(q: Pick<Question, 'scene' | 'name' | 'notes' | 'question' | 'frame' | 'earlier'>, trail: Trail) {
  const context = `The clip is "${q.name}".\n${describeClip(q.scene)}${q.notes ? `\n\nNotes on their play, with ids:\n${q.notes}` : ''}`
  trail.shown.push(context, q.question, ...q.earlier.flatMap((t) => [t.question, ...(t.wrong === undefined && !t.unchecked.length ? [t.answer] : []), t.wrong ?? '']))
  trail.frames.push([q.frame, q.frame])
  return { context, prompt: `${q.question}\n\n(The player is on frame ${q.frame}.)` }
}

export const fixNumbers = (unchecked: number[]) =>
  `(From the app, not them. They haven't seen that answer yet. ${unchecked.join(', ')} ${unchecked.length > 1 ? "aren't" : "isn't"} in anything you were shown or looked up. Look it up or leave it out, then give the whole answer again without mentioning this.)`

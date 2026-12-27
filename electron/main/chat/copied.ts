/** A whole chat as text, for pasting somewhere else. */
import { describeTries } from '../preview/whatIf'
import type { Turn } from './types'

type Copied = {
  clip: string
  version: string
  turns: Pick<Turn, 'question' | 'frame' | 'answer' | 'looked' | 'unchecked' | 'tried' | 'wrong'>[]
  /** A question that went wrong, which isn't kept with the others. */
  failed?: { question: string; text: string }
}

/** Answers stay as Claude wrote them, so what they point at is in there too. */
export function chatAsText({ clip, version, turns, failed }: Copied): string {
  const said = turns.map((t) =>
    [
      `You${t.frame ? ` (on frame ${t.frame})` : ''}: ${t.question}`,
      `Claude: ${t.answer}`,
      [
        t.looked.length > 0 && `Looked at: ${t.looked.join('; ')}`,
        t.unchecked.length > 0 && `Couldn't check: ${t.unchecked.join(', ')}`,
        t.tried && `Tried:\n${describeTries(t.tried)}`,
        t.wrong !== undefined && `Marked wrong${t.wrong ? `: ${t.wrong}` : ''}`,
      ]
        .filter(Boolean)
        .join('\n'),
    ]
      .filter(Boolean)
      .join('\n\n'),
  )
  if (failed) said.push(`You: ${failed.question}\n\nError: ${failed.text}`)
  return [`${clip} (Wii Memcard Manager ${version})`, ...said].join('\n\n')
}

/** A whole game, for talking about: the same list a clip gets, with how it went first. */
import { clock } from '../../../src/components/preview/clock'
import type { GameStock } from '../games/read'
import type { Game } from '../games/store'

export type GameCourse = Pick<Game, 'stocks' | 'left' | 'winner' | 'length'>

/** Everyone starts with as many as they lost and have left. */
const startedWith = ({ stocks, left }: GameCourse) => Math.max(...(['you', 'them'] as const).map((who, i) => stocks.filter((s) => s.who === who && s.isLost).length + left[i]))

const lost = ({ stocks }: GameCourse) => stocks.filter((s) => s.isLost).sort((a, b) => a.to - b.to)

/** What's different about a whole game, and every stock in it. */
export function describeGame(course: GameCourse): string {
  const has = { you: startedWith(course), them: startedWith(course) }
  const rows = lost(course).map((s) => {
    has[s.who]--
    return `${s.to + 1}: ${s.who === 'you' ? 'You' : 'Them'}, at ${s.percent}%. You ${has.you}, them ${has.them}.`
  })
  const end = course.winner === 'you' ? 'You won.' : course.winner === 'them' ? 'They won.' : "It doesn't say who won."
  return `This is a whole game, not a short clip. Where your instructions say "clip", it's this game.
- Frames in square brackets show up as the time in the game, so [${course.length}] reads "${clock(course.length)}". Only say when something happened that way: never write a time yourself, and never call it a frame.
- They want to know about the game, so look at all of it before you answer. When it's about something that happens again and again, count every time, and say how many of how many. One game is one game: don't call it a habit.
- Pick the two or three moments that mattered most and point at those, in the order they matter. Don't go through the game from start to finish.
- For why they lost, or where, start from the stocks: which ones were short, which stretch went by without taking one, and what they could have done at the start of it.

Every stock that was lost, by the frame of it, and what each had left after:
${rows.join('\n')}
${end}`
}

const isShort = ({ from, to, percent }: GameStock) => to - from < 20 * 60 && percent < 80

/** What there is to ask about a game, the most useful first. */
export function gameStarters(course: GameCourse): string[] {
  const { winner } = course
  const has = { you: startedWith(course), them: startedWith(course) }
  let lead = 0
  for (const s of lost(course)) {
    has[s.who]--
    lead = Math.max(lead, has.you - has.them)
  }
  const early = lost(course).some((s) => s.who === 'you' && isShort(s))
  return [
    winner === 'you' ? 'What almost lost me this game?' : 'Where did I lose this game?',
    ...(winner === 'them' && lead > 0 ? ['How did I lose my lead?'] : []),
    ...(early ? ['How did I die so early?'] : []),
    'What did I keep getting hit by?',
    'How did they open me up most?',
  ].slice(0, 3)
}

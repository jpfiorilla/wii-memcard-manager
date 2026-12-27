import { expect, it } from 'vitest'
import { nextOf, type Waiting } from '../src/components/chat/useChat'

const sent = (key: number, recordingId: string, question: string): Waiting => ({ key, recordingId, path: recordingId, question, frame: key })

it('sends everything about the same clip together, and keeps the rest in line', () => {
  const [a, b, c] = [sent(1, 'samus', 'nAir OOS?'), sent(2, 'fox', 'why did this hit'), sent(3, 'samus', 'to punish her spotdodge')]
  const { next, rest } = nextOf([a, b, c])!
  expect(next).toEqual({ ...c, question: 'nAir OOS?\n\nto punish her spotdodge' })
  expect(rest).toEqual([b])
  expect(nextOf([])).toBeNull()
})

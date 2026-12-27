import { afterAll, beforeAll, expect, it } from 'vitest'
import { asTrimmed, turnsFrom } from '../electron/main/chat/trimmed'
import type { Turn } from '../electron/main/chat/types'
import { momentIn } from '../electron/main/clips/ids'
import { spanAt } from '../electron/main/clips/find'

const before = process.env.TZ
beforeAll(() => { process.env.TZ = 'America/New_York' })
afterAll(() => { process.env.TZ = before })

const turn: Turn = { id: 'a', question: 'q', frame: 100, answer: 'You [jumped](at you 100) on [100].', looked: [], unchecked: [], cost: 0, notes: [] }

it('keeps answers on the same moments in a clip that starts earlier, and gives the same ones back', () => {
  const inClip = turnsFrom([turn], 669)
  expect(asTrimmed(inClip, 0)[0]).toMatchObject({ frame: 769, answer: 'You [jumped](at you 769) on [769].' })
  expect(turnsFrom(inClip, -669)).toEqual([turn])
})

it('keeps up when the clip was trimmed in between', () => {
  // Converted, trimmed to start at 700, then asked again there.
  const asked = [...turnsFrom([turn], 669), { ...turn, id: 'b', frame: 10, answer: '[10]', start: 700 }]
  // A scenario of what's left starts at 700 too.
  const back = asTrimmed(turnsFrom(asked, -700), 0)
  expect(back[1]).toMatchObject({ frame: 10, answer: '[10]' })
  expect(back[0]).toMatchObject({ frame: 69, answer: 'You [jumped](at you 69) on [69].' })
})

it('knows when it was played without the replay', () => {
  expect(momentIn('TMREC_12262026_204531_a9881cb0', 3600)).toBe(new Date('2026-12-26T20:46:31').getTime())
  expect(momentIn('GMSAVE', 0)).toBeNull()
})

it('is as long as D-pad right would have made it', () => {
  expect(spanAt(5000, 9000)).toEqual({ from: 3800, to: 5180, press: 5000 })
  expect(spanAt(100, 200)).toEqual({ from: -39, to: 200, press: 100 })
})

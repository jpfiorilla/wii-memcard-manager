import { describe, expect, it } from 'vitest'
import { asTrimmed } from '../electron/main/chat/trimmed'
import type { Turn } from '../electron/main/chat/types'
import { cutMotion, type Motion } from '../electron/main/preview/motion'
import { statesOf } from '../electron/main/preview/frameStates'

const turn = (more: Partial<Turn>): Turn => ({ id: 'a', question: 'why?', answer: '', looked: [], unchecked: [], cost: 0, notes: [], ...more })

describe('answers from before a trim', () => {
  const asked = turn({ frame: 130, answer: 'You [jumped](height you 120) on [120], then [130-140]. [Your path](path you 95-130) from [40] or [90-110].' })
  it('count frames from where the clip starts now', () => {
    const [now] = asTrimmed([asked], 100)
    expect(now.frame).toBe(30)
    expect(now.answer).toBe('You [jumped](height you 20) on [20], then [30-40]. Your path from a part you trimmed off or a part you trimmed off.')
  })
  it('are the same again after untrimming, and right when it was asked trimmed', () => {
    expect(asTrimmed([asked], 0)).toEqual([asked])
    const later = turn({ start: 100, frame: 30, answer: 'On [30].' })
    expect(asTrimmed([later], 0)[0]).toMatchObject({ frame: 130, answer: 'On [130].' })
    expect(asTrimmed([later], 90)[0].answer).toBe('On [40].')
  })
})

describe('trimming a clip', () => {
  const pose = (action: number, animFrame: number) => ({ ckind: 9, action, animFrame, x: 0, y: 0, facing: 1, percent: 0, shield: 60, airborne: false }) as never
  // Standing, then a dTilt, then standing.
  const all = [...Array.from({ length: 20 }, (_, i) => [14, i]), ...Array.from({ length: 19 }, (_, i) => [57, i + 1]), ...Array.from({ length: 20 }, (_, i) => [14, i])]
  const whole: Motion = { frames: all.map(([a, f]) => ({ hmn: [pose(a, f)], cpu: [pose(14, f)] })), around: { hmn: { lead: [], tail: [] }, cpu: { lead: [], tail: [] } }, hasLCancels: true }

  it('keeps those frames, and the move it starts in still counts right', () => {
    const cut = cutMotion(whole, 25, 45)
    expect(cut.frames).toEqual(whole.frames.slice(25, 45))
    const dTilt = (m: Motion) => statesOf(m.frames.map((f) => f.hmn[0]), m.around!.hmn.lead, m.around!.hmn.tail).find((s) => s.name === 'dTilt')!
    expect(dTilt(cut).counts[0]).toBe(dTilt(whole).counts[5])
  })
})

import { describe, expect, it } from 'vitest'
import type { FrameState } from '../electron/main/preview/frameStates'
import type { ControllerInput } from '../electron/main/preview/inputs'
import { lCancelOff, withLMisses } from '../electron/main/preview/lCancels'
import { lCancelTags, lMissText, windowMarks } from '../src/components/preview/lCancel'
import type { Scene } from '../src/vite-env'

const state = (name: string, from: number, to: number, more: Partial<FrameState> = {}): FrameState => ({ name, from, to, kind: 'move', counts: Array.from({ length: to - from }, (_, i) => i + 1), ...more })
const aerial = state('fAir', 10, 40)
const landing = state('fAir land', 40, 55, { length: 15, lCanceled: false })
const L = 4
/** What's held on 60 frames, with L down for two of them from each of these on. */
const pressing = (...on: number[]) => Array.from({ length: 60 }, (_, i): ControllerInput => [on.some((n) => i === n || i === n + 1) ? L : 0, 0, 0, 0, 0, 0])
const off = (inputs: ControllerInput[], lag: [number, number] = [0, 0]) => lCancelOff(aerial, landing, inputs, (at) => at >= lag[0] && at < lag[1])

describe('how far off an L-cancel was', () => {
  it('is on time from 6 frames before landing to the frame they land', () => {
    expect([33, 34, 40, 41, 43].map((on) => off(pressing(on)))).toEqual([-1, 0, 0, 1, 3])
  })
  it('counts from the end of hitlag when pressed in it, but not when pressed before it', () => {
    expect(off(pressing(27), [26, 36])).toBe(0)
    expect(off(pressing(25), [26, 36])).toBe(-9)
  })
  it('goes by the closest press', () => expect(off(pressing(20, 42))).toBe(2))
  it('knows never from not knowing', () => {
    expect(off(pressing())).toBeNull()
    expect(off(pressing(5))).toBeNull()
    expect(lCancelOff(state('fAir', 0, 40), landing, pressing(), () => false)).toBeUndefined()
    expect(lCancelOff(aerial, landing, [], () => false)).toBeUndefined()
  })
  it('takes light presses', () => {
    const light = pressing()
    light[41] = [0, 0, 0, 0, 0, 50]
    expect(off(light)).toBe(1)
  })
  it('only looks at the ones they missed', () => {
    const hit = { ...landing, lCanceled: true }
    expect(withLMisses([aerial, hit], pressing(41), () => false)[1]).toBe(hit)
    expect(withLMisses([aerial, landing], pressing(41), () => false)[1].lMissedBy).toBe(1)
  })
})

describe('what it says', () => {
  const miss = (lMissedBy?: number | null) => ({ ...landing, lMissedBy })
  it('in words', () => expect([1, -3, null, undefined].map((by) => lMissText(miss(by)))).toEqual(['1 late', '3 early', 'No L-cancel', 'Missed L-cancel']))
  it('shows the window, and the press on the side it was on', () => {
    expect(windowMarks(1).map((m) => m.is).join(' ')).toBe('window window window window window window window pressed')
    expect(windowMarks(-2).slice(0, 3).map((m) => m.is)).toEqual(['pressed', 'between', 'window'])
    expect(windowMarks(null)).toHaveLength(7)
  })
  it('is under whoever is in the lag, for as long as they are', () => {
    const scene = { frames: Array.from({ length: 60 }, () => ({ sprites: [{ you: true, x: 5, y: 0 }, { you: false, x: 30, y: 0 }], percents: [0, 0] })), states: [[aerial, miss(1)], [state('Stand', 0, 60)]] } as unknown as Scene
    const on = (at: number) => lCancelTags(scene, at, '-100 -100 200 150', 1, 0).map((t) => `${t.who} ${t.text}`)
    expect([39, 40, 54, 55].map(on)).toEqual([[], ['you 1 late'], ['you 1 late'], []])
  })
})

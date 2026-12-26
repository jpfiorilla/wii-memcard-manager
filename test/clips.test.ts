import { describe, expect, it } from 'vitest'
import { pressesIn, spansOf } from '../electron/main/clips/find'
import { shortName } from '../electron/main/clips/names'
import { inputsFromFrames, type ReplayFrames } from '../electron/main/preview/motion'

const RIGHT = 2
const DOWN = 4
const PRE_SIZE = 0x40

/** A replay with only controller events in it: what each port holds, from frame -123 on. */
function slp(frames: [buttons0: number, buttons1: number][], { follower = false, unfinished = false } = {}) {
  const events: Buffer[] = [Buffer.from([0x35, 4, 0x37, PRE_SIZE >> 8, PRE_SIZE & 0xff])]
  frames.forEach((held, i) =>
    held.forEach((buttons, port) => {
      const e = Buffer.alloc(PRE_SIZE + 1)
      e[0] = 0x37
      e.writeInt32BE(i - 123, 1)
      e[5] = port
      e[6] = follower ? 1 : 0
      e.writeUInt16BE(buttons, 0x31)
      events.push(e)
    }),
  )
  const raw = Buffer.concat(events)
  const size = Buffer.alloc(4)
  size.writeUInt32BE(unfinished ? 0 : raw.length)
  return Buffer.concat([Buffer.from('{U\x03raw[$U#l'), size, raw, Buffer.from('U\x08metadata{}}')])
}

const held = (n: number, at: Record<number, [number, number]>) => Array.from({ length: n }, (_, i): [number, number] => at[i] ?? [0, 0])
const spans = (right: number[], down: number[] = [], last = 20_000) =>
  spansOf({ right: right.map((frame) => ({ player: 0, frame })), down: down.map((frame) => ({ player: 0, frame })), last }, 0)

describe('finding D-pad right', () => {
  it('counts holding it as one press, and knows who pressed', () => {
    const found = pressesIn(slp(held(300, { 200: [RIGHT, 0], 201: [RIGHT, 0], 202: [RIGHT, DOWN], 250: [0, RIGHT] })))
    expect(found.right).toEqual([{ player: 0, frame: 77 }, { player: 1, frame: 127 }])
    expect(found.down).toEqual([{ player: 1, frame: 79 }])
    expect(found.last).toBe(176)
  })
  it("doesn't count Nana, and reads one that was never finished", () => {
    expect(pressesIn(slp(held(300, { 200: [RIGHT, 0] }), { follower: true })).right).toEqual([])
    expect(pressesIn(slp(held(300, { 200: [RIGHT, 0] }), { unfinished: true })).right).toHaveLength(1)
    expect(pressesIn(Buffer.from('not a replay')).right).toEqual([])
  })
})

describe('what a press keeps', () => {
  it('20 seconds before and 3 after', () => expect(spans([5000])).toEqual([{ from: 3800, to: 5180, press: 5000 }]))
  it('stops at the edges of the game', () => {
    expect(spans([300])[0].from).toBe(-39)
    expect(spans([5000], [], 5050)[0].to).toBe(5050)
  })
  it('a thumb rolling off down is only down, but both on purpose is both', () => {
    expect(spans([5000], [4999])).toEqual([])
    expect(spans([5000], [5007])).toEqual([])
    expect(spans([5000], [4970])).toHaveLength(1)
  })
  it('two close together are one longer clip', () => expect(spans([5000, 5600, 9000])).toEqual([{ from: 3800, to: 5780, press: 5000 }, { from: 7800, to: 9180, press: 9000 }]))
  it('only yours', () => expect(spansOf({ right: [{ player: 1, frame: 5000 }], down: [], last: 9000 }, 0)).toEqual([]))
})

it('names characters like scenarios do', () => expect([0, 2, 3, 14, 15, 21, 22].map(shortName)).toEqual(['falcon', 'fox', 'gnw', 'ics', 'puff', 'ylink', 'doc']))

it('keeps inputs the way a scenario does: the first is what leads to the second frame', () => {
  const pre = { physicalButtons: 0x0100 | 0x0010 | RIGHT, joystickX: -1, joystickY: 0.5, cStickX: 0, cStickY: 1, physicalLTrigger: 0, physicalRTrigger: 1 }
  const frames = { 11: { players: { 1: { pre } } } } as unknown as ReplayFrames
  expect(inputsFromFrames(frames, 1, 10, 2)).toEqual([[65, -80, 40, 0, 80, 140], [0, 0, 0, 0, 0, 0]])
})

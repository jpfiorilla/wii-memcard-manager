import { describe, expect, it } from 'vitest'
import { diSticks } from '../src/components/preview/diStick'
import type { Ahead } from '../src/components/preview/hitstun'
import type { Scene } from '../src/vite-env'

const scene = { frames: [{ sprites: [{ o: 0, t: '', you: true, x: 40, y: 0 }, { o: 0, t: '', you: false, x: 0, y: 10 }] }] } as unknown as Scene
const sent = (held: Ahead['held']) => [{ launch: { who: 'them' }, held } as Ahead]
const CAMERA = '-100 -100 200 150'

describe('the stick they held for DI', () => {
  it('is over their head, with the most DI straight across the way they were sent', () => {
    const [mark] = diSticks(scene, 0, sent({ stick: [80, 0], plain: 60 }), CAMERA, 1, null)
    expect(mark).toEqual({ at: [0, 36.85], stick: [80, 0], most: [150, -30] })
  })
  it('has no marks when the way they were sent is not known, and is not there without inputs', () => {
    expect(diSticks(scene, 0, sent({ stick: [0, 0], plain: null }), CAMERA, 1, null)[0].most).toBeNull()
    expect(diSticks(scene, 0, sent(null), CAMERA, 1, null)).toEqual([])
  })
  it('goes over plus/minus on the same head, and leaves it alone on the other', () => {
    const at = (x: number) => diSticks(scene, 0, sent({ stick: [80, 0], plain: 60 }), CAMERA, 1, { x, y: 33 })[0].at[1]
    expect(at(0)).toBeGreaterThan(33 + 8 + 7)
    expect(at(40)).toBeCloseTo(36.85)
  })
  it('stays in the picture', () => {
    expect(diSticks(scene, 0, sent({ stick: [80, 0], plain: 60 }), '0 -45 60 45', 1, null)[0].at.map(Math.round)).toEqual([8, 37])
  })
})

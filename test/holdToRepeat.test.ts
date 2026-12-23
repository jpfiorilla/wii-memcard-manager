import { expect, it } from 'vitest'
import { repeatEvery } from '../src/components/preview/useHoldToRepeat'

it('a held step stays slow for the first second, then picks up to twice that', () => {
  expect([0, 1000, 1200].map(repeatEvery)).toEqual([100, 100, 100])
  expect(repeatEvery(2000)).toBeCloseTo(75)
  expect([2800, 10_000].map(repeatEvery)).toEqual([50, 50])
})

import { expect, it } from 'vitest'
import { partBetween, partLabel } from '../src/components/preview/part'

it('picks a part dragged either way, and ignores a slip of the hand', () => {
  expect(partBetween(108, 89, 215)).toEqual({ from: 89, to: 109 })
  expect(partLabel(partBetween(89, 108, 215)!)).toBe('90-109')
  expect(partBetween(50, 55, 215)).toBeNull()
  expect(partBetween(200, 999, 215)).toEqual({ from: 200, to: 215 })
})

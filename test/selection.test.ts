import { expect, it } from 'vitest'
import { clicked, onCard, only } from '../src/components/playlists/selection'

const card = ['a', 'b', 'c', 'd', 'e']
const plain = { shift: false, more: false }, shift = { shift: true, more: false }, more = { shift: false, more: true }
const all = (s: { lead: string | null; others: string[] }) => [s.lead, ...s.others].sort().join('')

it('selects a range from the last plain click, either way', () => {
  const down = clicked(only('b'), 'd', shift, card)
  expect([all(down), down.lead]).toEqual(['bcd', 'd'])
  expect(all(clicked(down, 'a', shift, card))).toBe('ab')
  expect(all(clicked(down, 'e', plain, card))).toBe('e')
})

it('plays one of several without letting go of the rest, until a click outside them', () => {
  const inside = clicked(clicked(only('b'), 'd', shift, card), 'c', plain, card)
  expect([all(inside), inside.lead]).toEqual(['bcd', 'c'])
  expect(clicked(inside, 'e', plain, card)).toEqual(only('e'))
})

it('adds and takes out one at a time, but never the last', () => {
  const two = clicked(only('a'), 'c', more, card)
  expect(all(two)).toBe('ac')
  expect(all(clicked(two, 'c', more, card))).toBe('a')
  expect(all(clicked(only('a'), 'a', more, card))).toBe('a')
})

it('adds a range to what is there with both keys', () => {
  const s = clicked(clicked(only('a'), 'c', more, card), 'e', { shift: true, more: true }, card)
  expect(all(s)).toBe('acde')
})

it('drops what left the card, and falls back on the first', () => {
  expect(all(onCard({ lead: 'x', anchor: 'x', others: ['c', 'y', 'd'] }, card))).toBe('cd')
  expect(onCard(only('x'), card)).toEqual(only('a'))
  expect(onCard(only('x'), [])).toEqual(only(null))
})

import { expect, it } from 'vitest'
import { identifyMe, type ReplayPlayer } from '../electron/main/clipper/identify'

const me = { characters: ['Marth'], nametags: [], connectCodes: ['HORSE#123'], ports: [] }
const p = (playerIndex: number, over: Partial<ReplayPlayer>): ReplayPlayer => ({
  playerIndex, character: 'Fox', nametag: '', connectCode: '', presses: 0, ...over,
})

it('uses the connect code online, and never the character', () => {
  expect(identifyMe([p(0, { connectCode: 'FOX#1' }), p(1, { connectCode: 'horse#123', character: 'Marth' })], me)).toEqual({ playerIndex: 1 })
  expect(identifyMe([p(0, { connectCode: 'A#1', character: 'Marth' }), p(1, { connectCode: 'B#2' })], me)).toEqual({ error: 'you are not in this game' })
})

it('falls back on character offline', () => {
  expect(identifyMe([p(0, {}), p(1, { character: 'Marth' })], me)).toEqual({ playerIndex: 1 })
})

it('a ditto offline goes by who pressed the button', () => {
  expect(identifyMe([p(0, { character: 'Marth', presses: 2 }), p(1, { character: 'Marth' })], me)).toEqual({ playerIndex: 0 })
  expect(identifyMe([p(0, { character: 'Marth' }), p(1, { character: 'Marth' })], me)).toEqual({ error: 'no clip button presses' })
})

it('your color settles a ditto offline, after your tag and before the presses', () => {
  const ditto = [p(0, { character: 'Marth', costume: 3, tag: 'horse' }), p(1, { character: 'Marth', costume: 0, tag: 'Snoo', presses: 2 })]
  const noTags = ditto.map((x) => ({ ...x, tag: '' }))
  expect(identifyMe(noTags, me, 'Marth', 3)).toEqual({ playerIndex: 0 })
  expect(identifyMe(noTags, me, 'Marth', null)).toEqual({ playerIndex: 1 })
  expect(identifyMe(noTags, me, 'Marth', 4)).toEqual({ playerIndex: 1 })
  expect(identifyMe(ditto, { ...me, tag: 'Snoo' }, 'Marth', 3)).toEqual({ playerIndex: 1 })
})

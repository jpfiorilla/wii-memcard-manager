import { expect, it } from 'vitest'
import { whoPlayed, withKnownTag } from '../electron/main/clipper/whoPlayed'

it('keeps codes, tags and usernames apart', () => {
  const players = [
    { playerIndex: 0, connectCode: 'HORS#123', displayName: 'a horse', nametag: '' },
    { playerIndex: 3, connectCode: 'mang#0 ', displayName: 'mang', nametag: 'MNG' },
  ]
  expect(whoPlayed(players, null, 0)).toEqual({
    you: { code: 'HORS#123', username: 'a horse' },
    opponent: { code: 'MANG#0', nametag: 'MNG', username: 'mang' },
  })
  expect(whoPlayed(players, null, 3)?.opponent.code).toBe('HORS#123')
})

it('finds names where older online replays keep them', () => {
  const players = [{ playerIndex: 0 }, { playerIndex: 1 }]
  expect(whoPlayed(players, { 1: { names: { netplay: 'costello', code: 'BBBB#456' } } }, 0)).toEqual({
    you: {},
    opponent: { code: 'BBBB#456', username: 'costello' },
  })
})

it('leaves out what an offline replay does not know', () => {
  expect(whoPlayed([{ playerIndex: 0, nametag: 'HRSE' }, { playerIndex: 1, nametag: null }], {}, 0)).toEqual({ you: { nametag: 'HRSE' }, opponent: {} })
})

it('a tag given to a code by hand names everyone with that code', () => {
  expect(withKnownTag({ code: 'BBBB#456', username: 'x' }, { 'BBBB#456': 'costello' })).toEqual({ code: 'BBBB#456', username: 'x', tag: 'costello' })
  expect(withKnownTag({ nametag: 'MNG' }, { 'BBBB#456': 'costello' })).toEqual({ nametag: 'MNG' })
})

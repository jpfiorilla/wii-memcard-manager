import { afterAll, beforeAll, expect, it } from 'vitest'
import { localTime } from '../electron/main/clipper/localTime'

const before = process.env.TZ
beforeAll(() => { process.env.TZ = 'America/New_York' })
afterAll(() => { process.env.TZ = before })

it("turns a replay's UTC start into the time on your clock", () => {
  expect(localTime('2026-12-23T14:55:40Z')).toBe('2026-12-23T09:55:40')
})

it('keeps a late game on the evening it was played', () => {
  expect(localTime('2026-12-24T03:10:00Z')).toBe('2026-12-23T22:10:00')
})

it('gives nothing for a time it cannot read', () => {
  expect(localTime('nope')).toBeNull()
})

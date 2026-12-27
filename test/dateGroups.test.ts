import { afterAll, beforeAll, expect, it } from 'vitest'
import { byDate, headingFor, shortDate, withoutDate } from '../src/components/playlists/dateGroups'

const before = process.env.TZ
beforeAll(() => { process.env.TZ = 'America/New_York' })
afterAll(() => { process.env.TZ = before })

const at = (time: string) => new Date(time).getTime()
const now = () => at('2026-12-27T11:00:00')
const title = (time: string, from = now()) => headingFor(at(time), from).title

it('goes from days to months', () => {
  expect(title('2026-12-27T09:00:00')).toBe('Today')
  expect(title('2026-12-26T20:00:00')).toBe('Yesterday')
  expect(title('2026-12-24T20:00:00')).toBe('Thursday')
  expect(title('2026-12-21T20:00:00')).toBe('Monday')
  // A week ago is the same day as today, so it can't go by its name.
  expect(title('2026-12-20T20:00:00')).toBe('Earlier this month')
  expect(title('2026-11-30T20:00:00')).toBe('Last month')
  expect(title('2026-10-02T20:00:00')).toBe('October')
  expect(title('2025-12-30T20:00:00')).toBe('December 2025')
})

it('keeps a night together past midnight', () => {
  expect(title('2026-12-27T01:30:00')).toBe('Yesterday')
  expect(title('2026-12-27T04:59:00')).toBe('Yesterday')
  expect(title('2026-12-27T05:00:00')).toBe('Today')
  // Still playing at 2.
  expect(title('2026-12-26T22:00:00', at('2026-12-27T02:00:00'))).toBe('Today')
  expect(shortDate(at('2026-12-13T01:00:00'))).toBe('Dec 12')
})

it('knows last month in January', () => {
  expect(title('2026-12-10T20:00:00', at('2027-01-20T12:00:00'))).toBe('Last month')
  expect(title('2026-12-30T20:00:00', at('2027-01-02T12:00:00'))).toBe('Wednesday')
})

it('counts days when the clocks change', () => {
  expect(title('2026-10-31T12:00:00', at('2026-11-01T12:00:00'))).toBe('Yesterday')
  expect(title('2026-03-07T12:00:00', at('2026-03-08T12:00:00'))).toBe('Yesterday')
})

it('groups them in order', () => {
  const clips = ['2026-12-27T09:00:00', '2026-12-26T23:00:00', '2026-12-26T20:00:00', '2026-11-03T20:00:00'].map((t) => ({ mtimeMs: at(t) }))
  expect(byDate(clips, now(), (c) => c.mtimeMs).map((g) => [g.title, g.items.length, g.isOneDay])).toEqual([['Today', 1, true], ['Yesterday', 2, true], ['Last month', 1, false]])
})

it('takes the date off the end of a name', () => {
  expect(withoutDate('marth FoD 0.25 2026-12-26')).toBe('marth FoD 0.25')
  expect(withoutDate('missed fSmash')).toBe('missed fSmash')
  expect(withoutDate('2026-12-26')).toBe('2026-12-26')
})

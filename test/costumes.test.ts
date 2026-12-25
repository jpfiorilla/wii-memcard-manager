import fs from 'node:fs'
import { expect, it } from 'vitest'
import { costumeCount } from '../src/components/memcard/CharacterIcon'
import { opponentOf, opponentSide } from '../electron/main/gcmemcard/tmceExportHeader'

const MARTH = 9
const FOX = 2

it('the opponent is whoever is not your main, and the CPU in a ditto', () => {
  expect(opponentSide({ hmn: MARTH, cpu: FOX }, MARTH)).toBe('cpu')
  expect(opponentSide({ hmn: FOX, cpu: MARTH }, MARTH)).toBe('hmn')
  expect(opponentSide({ hmn: MARTH, cpu: MARTH }, MARTH)).toBe('cpu')
  expect(opponentOf({ hmn: FOX, cpu: MARTH }, MARTH)).toBe(FOX)
  expect(opponentSide({ hmn: FOX, cpu: MARTH }, null)).toBe('cpu')
})

it('offers every color there is an icon for', () => {
  const total = Array.from({ length: 26 }, (_, i) => costumeCount(i)).reduce((a, b) => a + b, 0)
  const icons = fs.readdirSync('public/charactericons', { recursive: true }).filter((f) => /[\\/]\d\.png$/.test(String(f))).length
  expect(total).toBe(icons)
  expect([costumeCount(MARTH), costumeCount(FOX)]).toEqual([5, 4])
})

import { expect, it } from 'vitest'
import { opponentOf, opponentSide } from '../electron/main/gcmemcard/tmceExportHeader'

const MARTH = 9
const FOX = 2

it('the opponent is whoever is not your main, and the CPU in a ditto', () => {
  expect(opponentSide({ hmn: MARTH, cpu: FOX }, MARTH)).toBe('cpu')
  expect(opponentSide({ hmn: FOX, cpu: MARTH }, MARTH)).toBe('hmn')
  expect(opponentSide({ hmn: MARTH, cpu: MARTH }, MARTH)).toBe('cpu')
  expect(opponentOf({ hmn: FOX, cpu: MARTH }, MARTH)).toBe(FOX)
})

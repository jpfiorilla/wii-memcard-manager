import { expect, it } from 'vitest'
import { planBatch, replayStemOfGci } from '../electron/main/clipper/replayBatch'

const r = (name: string, size = 100) => ({ path: `/s/${name}.slp`, size })

it('reads the replay a generated savestate came from', () => {
  expect(replayStemOfGci('falco FoD 2.22 - Game_20261213T201500-1.gci')).toBe('Game_20261213T201500')
  expect(replayStemOfGci('falco upBs on tipper at 10.gci')).toBeNull()
})

it('skips replays in the ledger or with savestates in the GCI folder', () => {
  const replays = [r('Game_3'), r('Game_1'), r('Game_2'), r('Game_4', 200)]
  const ledger = { '/s/Game_1.slp': { size: 100, made: 0, at: '' }, '/s/Game_4.slp': { size: 150, made: 1, at: '' } }
  const plan = planBatch(replays, ledger, ['fox PS 0.40 - Game_2-1.gci', 'my own.gci'], false)
  // Game_4 grew since it was recorded (it was still being written), so it's new again.
  expect(plan).toEqual({ total: 4, done: 2, todo: ['/s/Game_3.slp', '/s/Game_4.slp'] })
})

it('redo goes through everything, oldest first', () => {
  const plan = planBatch([r('Game_2'), r('Game_1')], { '/s/Game_1.slp': { size: 100, made: 2, at: '' } }, [], true)
  expect(plan).toEqual({ total: 2, done: 1, todo: ['/s/Game_1.slp', '/s/Game_2.slp'] })
})

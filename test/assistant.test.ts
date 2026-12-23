import { describe, expect, it } from 'vitest'
import { matchesStage } from '../electron/main/assistant/stages'
import { ckindFromName, ckindName } from '../electron/main/gcmemcard/tmceExportHeader'

describe('names an AI app might use', () => {
  it('finds characters by name and nickname', () => {
    const named = (s: string) => {
      const id = ckindFromName(s)
      return id === null ? null : ckindName(id)
    }
    expect(['fox', 'Dr. Mario', 'doc', 'ICs', 'puff', 'Donkey Kong', 'Mr. Game & Watch', 'falcon'].map(named)).toEqual([
      'Fox', 'Dr. Mario', 'Dr. Mario', 'Ice Climbers', 'Jigglypuff', 'DK', 'Game & Watch', 'Captain Falcon',
    ])
    expect(named('Steve')).toBeNull()
  })

  it('finds stages by name and short name', () => {
    expect([matchesStage(31, 'bf'), matchesStage(31, 'Battlefield'), matchesStage(8, 'Yoshis'), matchesStage(3, 'Pokémon Stadium'), matchesStage(32, 'fod')]).toEqual([
      true, true, true, true, false,
    ])
  })
})

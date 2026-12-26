import { describe, expect, it } from 'vitest'
import { beginActivity, currentActivity, during, onActivityChanged, unfinishedWork } from '../electron/main/activity'

const seen: (string | null)[] = []
onActivityChanged((what) => seen.push(what))

describe('activity', () => {
  it('stays busy until all overlapping work is over', () => {
    seen.length = 0
    const endBuild = beginActivity('Building the card')
    const endPreview = beginActivity('Loading previews')
    expect(currentActivity()).toBe('Loading previews')
    endPreview()
    endPreview()
    expect(currentActivity()).toBe('Building the card')
    endBuild()
    expect(currentActivity()).toBeNull()
    expect(seen).toEqual(['Building the card', 'Loading previews', 'Building the card', null])
  })

  it("doesn't count reading as something to finish", () => {
    const endSave = beginActivity('Renaming a scenario')
    const endRead = beginActivity('Loading previews', true)
    expect(currentActivity()).toBe('Loading previews')
    expect(unfinishedWork()).toBe('Renaming a scenario')
    endSave()
    expect(unfinishedWork()).toBeNull()
    endRead()
  })

  it('only reports a change of words once', () => {
    seen.length = 0
    const ends = [1, 2, 3].map(() => beginActivity('Loading previews'))
    for (const end of ends) end()
    expect(seen).toEqual(['Loading previews', null])
  })

  it('ends when the work fails', async () => {
    await expect(during('Building the card', () => Promise.reject(new Error('disk full')))).rejects.toThrow('disk full')
    await expect(during('Building the card', () => { throw new Error('no folder') })).rejects.toThrow('no folder')
    expect(currentActivity()).toBeNull()
  })
})

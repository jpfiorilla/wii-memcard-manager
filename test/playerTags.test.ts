import { describe, expect, it } from 'vitest'
import { identifyMe } from '../electron/main/clipper/identify'
import { isSameTag, tagsFromContext, tagsFromFileName, tagsInName, tagsWithYou } from '../electron/main/clipper/playerTags'

const ROY = 23, MARTH = 9, PEACH = 12, FOX = 2
const slot = (name: string, port: number) => ({ displayNames: [name], ports: [port] })
const game = (a: ReturnType<typeof slot>, b: ReturnType<typeof slot>) => ({ slots: [a, b] })
const horse = 'a horse who can drive'

describe('tagsFromContext', () => {
  const players = [{ playerIndex: 2, displayName: 'a horse who can' }, { playerIndex: 3, displayName: 'wcbq' }]
  const swapped = { scores: [game(slot(horse, 3), slot('wcbq', 4)), game(slot(horse, 4), slot('wcbq', 3))] }

  it('gives full tags by port, for the right game', () => {
    expect(tagsFromContext(swapped, '01-1_-_x.slp', players)).toEqual({ 2: horse, 3: 'wcbq' })
    const bare = players.map(({ playerIndex }) => ({ playerIndex }))
    expect(tagsFromContext(swapped, '02-2_-_x.slp', bare)).toEqual({ 2: 'wcbq', 3: horse })
    expect(tagsFromContext(swapped, 'renamed.slp', bare)).toBeNull()
  })

  it('ignores a context from another set, or a broken one', () => {
    const other = [{ playerIndex: 2, displayName: 'Guava' }, { playerIndex: 3, displayName: 'wcbq' }]
    expect(tagsFromContext(swapped, '01-1_-_x.slp', other)).toBeNull()
    expect(tagsFromContext(null, 'x.slp', players)).toBeNull()
    expect(tagsFromContext({ scores: [{}] }, '1 - x.slp', players)).toBeNull()
  })
})

describe('tagsFromFileName', () => {
  it('reads Lucky Stats names', () => {
    const players = [{ playerIndex: 3, characterId: MARTH }, { playerIndex: 2, characterId: ROY }]
    expect(tagsFromFileName('01-1_-_a_horse_who_can_drive_Roy_wcbq_Marth_-_Battlefield.slp', players)).toEqual({ 2: horse, 3: 'wcbq' })
  })

  it('reads Replay Manager names', () => {
    const players = [{ playerIndex: 0, characterId: FOX }, { playerIndex: 3, characterId: MARTH }]
    expect(tagsFromFileName("2 - Breakfast (Fox), a horse who can drive (Marth) - Yoshi's Story.slp", players)).toEqual({ 0: 'Breakfast', 3: horse })
  })

  it('leaves other names alone', () => {
    const players = [{ playerIndex: 0, characterId: PEACH }, { playerIndex: 1, characterId: MARTH }]
    expect(tagsFromFileName('Game_20261220T014300.slp', players)).toBeNull()
    expect(tagsFromFileName('01-1_-_Guava_Fox_wcbq_Marth_-_Battlefield.slp', players)).toBeNull()
  })
})

it('knows a tag the replay cut short', () => {
  expect(isSameTag('A Horse Who Can Drive', 'a horse who can')).toBe(true)
  expect(isSameTag('Guava', 'Gua')).toBe(false)
  expect(isSameTag('', '')).toBe(false)
})

describe('finding you in a tournament replay', () => {
  const me = { characters: [], nametags: [], connectCodes: ['HORSE#0'], ports: [], tag: horse }
  const p = (playerIndex: number, character: string, tag: string, presses: number) => ({ playerIndex, character, tag, presses, nametag: '', connectCode: '' })

  it('goes by your main, even when the tags are swapped or only the other player pressed', () => {
    expect(identifyMe([p(2, 'Roy', horse, 0), p(3, 'Marth', 'wcbq', 1)], me, 'Marth')).toEqual({ playerIndex: 3 })
    expect(identifyMe([p(2, 'Roy', '', 1), p(3, 'Marth', '', 0)], me, 'Marth')).toEqual({ playerIndex: 3 })
    expect(tagsWithYou({ 2: horse, 3: 'wcbq' }, 3, horse)).toEqual({ 3: horse, 2: 'wcbq' })
    expect(tagsWithYou({ 2: 'Guava', 3: horse }, 3, horse)).toEqual({ 2: 'Guava', 3: horse })
  })

  it('goes by your tag when the character does not settle it', () => {
    expect(identifyMe([p(2, 'Marth', horse, 0), p(3, 'Marth', 'wcbq', 1)], me, 'Marth')).toEqual({ playerIndex: 2 })
    expect(identifyMe([p(2, 'Fox', horse, 0), p(3, 'Falco', 'wcbq', 1)], me, 'Marth')).toEqual({ playerIndex: 2 })
  })

  it("skips other people's sets, also when one of them plays your main", () => {
    expect(identifyMe([p(2, 'Fox', 'Zain', 0), p(3, 'Marth', 'wcbq', 1)], me, 'Marth')).toEqual({ error: 'you are not in this game' })
  })
})

describe('tagsInName', () => {
  it.each([
    ['vs WRAP (WR3)', ['WRAP']],
    ['2323 - LSF - WRAP (Falco) vs a horse who can drive (Marth)', ['WRAP', horse]],
    ['Bracket WR2 - AAAAAAAAAAH (Sheik, Zelda) vs a horse who can drive (Marth)', ['AAAAAAAAAAH', horse]],
    ['Melee Doubles WR2 - SuperGinger (Fox) + Mo $ (Sheik) vs a horse who can drive (Marth) + KingNut (Fox)', ['SuperGinger', 'Mo $', horse, 'KingNut']],
    ['1 - WRAP (Falco), a horse who can drive (Marth) - Battlefield.slp', ['WRAP', horse]],
    ['2026-08-18 vs MichaelTheFresh', ['MichaelTheFresh']],
    ['vs DBZ (friendlies, Falco)', ['DBZ']],
    ['vs Jo(e)gar', ['Jo(e)gar']],
    ['vs getpaid,getlaid,gatorade', ['getpaid,getlaid,gatorade']],
    ['vs [some box fox]', []],
    ['2026-12-16 NYSE 78', []],
    ['Game_0021BDF91C2D_20260715T124945.slp', []],
  ])('%s', (name, tags) => expect(tagsInName(name)).toEqual(tags))
})

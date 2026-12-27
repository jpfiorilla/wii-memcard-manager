import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeEach, expect, it, vi } from 'vitest'
import { together, wordsFor } from '../src/components/messages/words'
import { GOLDEN_DK_HIGH_UPB_GCI_PATH } from './golden-dk-gci.test'

let userData = ''
const toComputer: string[] = []
vi.mock('electron', () => ({
  app: { getPath: () => userData },
  shell: { trashItem: async (file: string) => (toComputer.push(path.basename(file)), fs.rmSync(file)) },
}))

const golden = fs.readFileSync(GOLDEN_DK_HIGH_UPB_GCI_PATH)
const played = new Date('2026-01-02T03:04:05Z')
const DAY = 86_400_000
let folder = ''
let store: typeof import('../electron/main/trash/store')
const add = (at: string) => {
  const file = path.join(folder, at)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, golden)
  fs.utimesSync(file, played, played)
  return file
}

beforeEach(async () => {
  userData = fs.mkdtempSync(path.join(os.tmpdir(), 'trash-'))
  folder = path.join(userData, 'scenarios')
  fs.mkdirSync(folder)
  fs.writeFileSync(path.join(userData, 'memcard-user-settings.json'), JSON.stringify({ gciFolder: folder }))
  toComputer.length = 0
  vi.resetModules()
  store = await import('../electron/main/trash/store')
})

it('puts one back exactly as it was, even after the app was closed', async () => {
  const file = add('DK/high.gci')
  const at = await store.moveToTrash(file)
  expect(fs.existsSync(file)).toBe(false)
  vi.resetModules()
  store = await import('../electron/main/trash/store')
  expect(await store.trashedScenarios()).toMatchObject([{ path: at, name: 'DK high upB', mtimeMs: +played }])
  expect(await store.putBackScenario(at)).toBe(file)
  expect(fs.readFileSync(file).equals(golden)).toBe(true)
  expect(fs.statSync(file).mtimeMs).toBe(+played)
  expect(await store.trashedScenarios()).toEqual([])
  expect(await store.putBackScenario(at)).toBeNull()
})

it('never writes over something that has its place now', async () => {
  const file = add('high.gci')
  const at = await store.moveToTrash(file)
  fs.writeFileSync(file, 'another')
  expect(await store.putBackScenario(at)).toBe(path.join(folder, 'high (2).gci'))
  expect(fs.readFileSync(file, 'utf8')).toBe('another')
})

it('leaves it alone when it cannot be kept', async () => {
  const file = path.join(folder, 'broken.gci')
  fs.writeFileSync(file, 'nothing')
  await expect(store.moveToTrash(file)).rejects.toThrow()
  expect(fs.existsSync(file)).toBe(true)
})

it('has what was deleted on the Wii, and puts it back in its folder', async () => {
  const file = add('Deleted on Wii/high.gci')
  const was = path.join(folder, 'DK', 'high.gci')
  const at = '2026-02-03T04:05:06.000Z'
  fs.writeFileSync(path.join(folder, 'Deleted on Wii', '.deleted-on-wii-log.jsonl'), `${JSON.stringify({ at, from: was, to: file })}\n`)
  const [one] = await store.trashedScenarios()
  expect(one).toMatchObject({ name: 'DK high upB', deletedAt: Date.parse(at), isFromWii: true })
  expect(await store.putBackScenario(one.path)).toBe(was)
  expect(fs.existsSync(file)).toBe(false)
})

it("only sends old ones to the computer's Trash, and none in the first 30 days there is one", async () => {
  add('Deleted on Wii/long ago.gci')
  fs.writeFileSync(path.join(folder, 'Deleted on Wii', '.deleted-on-wii-log.jsonl'), JSON.stringify({ at: '2025-01-01T00:00:00Z', from: 'x', to: 'long ago.gci' }))
  await store.moveToTrash(add('new.gci'))
  expect(await store.expiredBefore(Date.now() + 29 * DAY)).toBe(0)
  const before = await store.expiredBefore(Date.now() + 30 * DAY + 5000)
  expect(before).toBeGreaterThan(0)
  await store.expireScenarios(Date.now() - DAY)
  expect(toComputer).toEqual(['long ago.gci'])
  await store.expireScenarios(before)
  expect(toComputer).toEqual(['long ago.gci', 'new.gci'])
  expect(await store.trashedScenarios()).toEqual([])
})

it('keeps a deleted clip playable until it is gone for good', async () => {
  const clips = await import('../electron/main/clips/store')
  const base = { stage: 32, hmn: 9, cpu: 2, hmnCostume: 0, cpuCostume: 0 }
  const frames = Array.from({ length: 4 }, () => ({ hmn: [], cpu: [] }))
  await clips.addClip({ id: 'a', name: 'fox FD', replay: '', at: 1, opponent: 2, opponentCostume: 0, from: 0, to: 3, press: 1, trim: { from: 1, to: 3 } }, { base, motion: { frames }, inputs: { hmn: [], cpu: [] } })
  await clips.setDeleted(['a'], true)
  expect(await clips.readClips()).toEqual([])
  expect((await clips.trashedClips()).map((c) => c.id)).toEqual(['a'])
  expect((await clips.readClipMotion('a')).motion.frames).toHaveLength(2)
  await clips.dropClips(['a'])
  expect(await clips.trashedClips()).toEqual([])
  expect(await clips.isKnown('a')).toBe(true)
  expect(fs.readdirSync(path.join(userData, 'clips'))).toEqual(['clips.json'])
  // One that became a scenario isn't something you deleted.
  await clips.addClip({ id: 'b', name: 'b', replay: '', at: 1, opponent: 2, opponentCostume: 0, from: 0, to: 3, press: 1, became: 'TMREC' }, { base, motion: { frames }, inputs: { hmn: [], cpu: [] } })
  await clips.setDeleted(['b'], true)
  await clips.adoptDeleted()
  expect(await clips.trashedClips()).toEqual([])
})

it('adds up games instead of saying each', () => {
  const item = (name: string) => ({ path: name, name })
  const first = { about: 'saved' as const, scenarios: [item('fox FD 1.00')], clips: [] }
  expect(wordsFor(first)).toEqual({ title: '1 scenario saved', body: 'fox FD 1.00' })
  const both = together(first, { about: 'saved', scenarios: [item('fox BF 2.00')], clips: [item('fox BF 3.00')] })
  expect(wordsFor(both)).toEqual({ title: '2 scenarios and 1 clip saved', body: 'fox FD 1.00, fox BF 2.00, fox BF 3.00' })
  expect(together(first, { about: 'other', title: 'The Wii has the new card' })).toMatchObject({ about: 'other' })
})

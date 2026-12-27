import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, it, vi } from 'vitest'

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'clips-'))
vi.mock('electron', () => ({ app: { getPath: () => userData } }))

it('drops missed punishes with their files, and leaves the ones you kept', async () => {
  const dir = path.join(userData, 'clips')
  fs.mkdirSync(dir)
  const clip = (id: string) => ({ id, name: id, replay: 'a.slp', at: 1, opponent: 2, opponentCostume: 0, from: 0, to: 60, press: 50 })
  const punish = { move: 'grab', plus: 8, at: 1, hit: 1, until: 9 }
  const list = path.join(dir, 'clips.json')
  fs.writeFileSync(list, JSON.stringify({ clips: [clip('mine'), { ...clip('missed'), punish }], looked: { 'a.slp': 10 }, punished: { 'a.slp': 10 } }))
  for (const id of ['mine', 'missed']) fs.writeFileSync(path.join(dir, `${id}.json`), '{}')

  const { dropPunishes, readClips } = await import('../electron/main/clips/store')
  await dropPunishes()

  expect((await readClips()).map((c) => c.id)).toEqual(['mine'])
  expect(fs.readdirSync(dir).sort()).toEqual(['clips.json', 'mine.json'])
  expect(JSON.parse(fs.readFileSync(list, 'utf8'))).toEqual({ clips: [clip('mine')], looked: { 'a.slp': 10 } })
})

it('brings a clip up to date once when the player and the still ask for it together', async () => {
  const { addClip, readClipMotion } = await import('../electron/main/clips/store')
  // Yoshi's Story from before the app knew where Randall was.
  const base = { stage: 8, hmn: 9, cpu: 2, hmnCostume: 0, cpuCostume: 0 }
  const frames = Array.from({ length: 3 }, () => ({ hmn: [], cpu: [] }))
  await addClip({ id: 'yoshis', name: 'fox YS', replay: '', at: 1, opponent: 2, opponentCostume: 0, from: 0, to: 2, press: 1 }, { base, motion: { frames }, inputs: { hmn: [], cpu: [] } })
  const both = await Promise.all([readClipMotion('yoshis'), readClipMotion('yoshis')])
  expect(both.map(({ motion }) => Boolean(motion.frames[0].moved?.randall))).toEqual([true, true])
})

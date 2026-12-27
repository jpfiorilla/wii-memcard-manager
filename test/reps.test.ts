import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ClipMotion } from '../electron/main/clips/store'
import type { FighterPose } from '../electron/main/preview/readSavestate'
import { readRep } from '../electron/main/reps/format'
import { folderFor, keepRep, repsOf } from '../electron/main/reps/store'
import { startWiiSyncServer, type WiiSyncServerHandle } from '../electron/main/wiiSyncServer'
import { repBytes } from './repBytes'

const pose = (more: Partial<FighterPose>): FighterPose => ({ ckind: 9, x: -12.5, y: 0, facing: 1, action: 14, animFrame: 3, percent: 42, shield: 60, ...more })
const clip: ClipMotion = {
  base: { stage: 28, hmn: 9, hmnCostume: 2, cpu: 19, cpuCostume: 1 },
  motion: {
    frames: Array.from({ length: 70 }, (_, i) => ({
      hmn: [pose({ x: i, ...(i === 5 && { lCancel: false }), ...(i === 6 && { lag: 4 }) })],
      cpu: [pose({ ckind: 19, x: 20, facing: -1, ...(i > 10 && { action: 75, stun: 90 - i }), ...(i < 3 && { invul: true }) })],
      ...(i % 7 === 0 && { items: [{ x: i, y: 5.25 }] }),
    })),
    around: { hmn: { lead: [], tail: [] }, cpu: { lead: [], tail: [] } },
    hasLCancels: true,
  },
  inputs: { hmn: Array.from({ length: 69 }, (_, i) => [i % 128, -80, 80, 0, -3, 140]), cpu: Array.from({ length: 69 }, () => [0, 0, 0, 0, 0, 0]) },
}

describe('reading a rep', () => {
  it('has everything the player needs', () => {
    const rep = readRep(repBytes(clip))!
    expect(rep.motion).toEqual(clip.motion)
    expect(rep.inputs).toEqual(clip.inputs)
    expect(rep.base).toEqual(clip.base)
  })
  it('knows which scenario it was, and what the Lab was set to', () => {
    const rep = readRep(repBytes(clip, { number: 12, end: 3, flags: 1, cpuSlot: 4 }))!
    expect(rep).toMatchObject({ number: 12, end: 'left', isMirrored: true, isStepped: false, isWatched: false, cpuSlot: 4, startFrame: 9000 })
    expect(rep.scenario).toEqual({ name: 'sheik DL 2.47', made: '2026-12-26 19:47:03', stage: 28 })
    expect(readRep(repBytes(clip, { hmnMode: 1, cpuMode: 0 }))).toMatchObject({ isWatched: true, cpuSlot: null })
  })
  it('still reads ones with more in the header than it knows', () => {
    expect(readRep(repBytes(clip, { extra: 8 }))!.motion).toEqual(clip.motion)
  })
  it("refuses what isn't one", () => {
    const whole = repBytes(clip)
    const newer = Buffer.from(whole)
    newer.writeUInt16BE(2, 4)
    for (const bad of [Buffer.alloc(0), Buffer.from('hello'), whole.subarray(0, -1), Buffer.concat([whole, Buffer.alloc(4)]), newer]) expect(readRep(bad)).toBeNull()
  })
})

describe('keeping them', () => {
  let root: string
  let server: WiiSyncServerHandle
  beforeAll(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'reps-'))
    server = await startWiiSyncServer({ port: 0, discoveryPort: 0, resolveSavePath: async () => null, onRep: async (data) => Boolean(await keepRep(root, data)) })
  })
  afterAll(async () => {
    await server.close()
    await fs.rm(root, { recursive: true, force: true })
  })
  const send = async (body: Buffer) => (await fetch(`http://127.0.0.1:${server.port}/tmsync/v1/reps`, { method: 'POST', body: new Uint8Array(body) })).status

  it('keeps each one once, by scenario', async () => {
    expect([await send(repBytes(clip, { number: 1 })), await send(repBytes(clip, { number: 2 })), await send(repBytes(clip, { number: 2 })), await send(repBytes(clip, { name: 'fox YS' }))]).toEqual([200, 200, 200, 200])
    const kept = await repsOf(root, { name: 'sheik DL 2.47', made: '2026-12-26 19:47:03' })
    expect(kept.map((r) => r.rep.number)).toEqual([1, 2])
    expect(await fs.readdir(root)).toEqual(['2026-12-26 19-47-03 fox YS', '2026-12-26 19-47-03 sheik DL 2.47'])
  })
  it("says no to what isn't a rep, and to anything huge", async () => {
    expect(await send(Buffer.from('nope'))).toBe(400)
    expect(await send(Buffer.alloc(600 * 1024))).toBe(413)
  })
  it('stays in its own folder whatever the name is', () => {
    expect(folderFor({ name: '../../x', made: '2026-01-01 00:00:00' })).toBe('2026-01-01 00-00-00 .._.._x')
  })
})

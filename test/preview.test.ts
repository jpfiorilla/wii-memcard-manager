import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { strToU8, zipSync } from 'fflate'
import { afterEach, describe, expect, it } from 'vitest'
import { animationName, ArtStore } from '../electron/main/preview/art'
import { hitboxesOf } from '../electron/main/preview/hitboxes'
import { readInputs } from '../electron/main/preview/inputs'
import { likelyReplays } from '../electron/main/preview/likelyReplays'
import { motionFromFrames, withFalls, type ReplayFrames } from '../electron/main/preview/motion'
import { decompress, parseExportBuffer, readExportBuffer, readSavestate } from '../electron/main/preview/readSavestate'
import { buildScene } from '../electron/main/preview/scene'
import { GOLDEN_DK_HIGH_UPB_GCI_PATH, GOLDEN_DK_LOW_UPB_GCI_PATH } from './golden-dk-gci.test'

const MARTH = 9
const DK = 1
const BATTLEFIELD = 31

/** lz77 stream with no back-references, which any decompressor of this format accepts. */
function literalLz77(data: Buffer): Buffer {
  const out = Buffer.alloc(5 + data.length * 3)
  out.writeUInt32BE(data.length, 0)
  out[4] = 8
  data.forEach((b, i) => (out[5 + i * 3 + 2] = b))
  return out
}

function v2Buffer(events: { type: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(64 + events.length * 8)
  head.writeUInt16BE(2, 0)
  head[8] = MARTH
  head[10] = DK
  head.writeUInt16BE(BATTLEFIELD, 12)
  head.writeUInt32BE(events.length, 56)
  let at = 0
  events.forEach((e, i) => {
    head.writeUInt32BE(e.type, 64 + i * 4)
    head.writeUInt32BE(at, 64 + events.length * 4 + i * 4)
    at += e.data.length
  })
  return Buffer.concat([head, literalLz77(Buffer.concat(events.map((e) => e.data)))])
}

describe('readSavestate', () => {
  it('reads both characters from recordings made on the Wii', () => {
    const s = readSavestate(fs.readFileSync(GOLDEN_DK_HIGH_UPB_GCI_PATH))!
    expect(s.stage).toBe(BATTLEFIELD)
    expect(s.hmn).toHaveLength(1)
    expect(s.hmn[0]).toMatchObject({ ckind: MARTH, facing: -1, action: 60 })
    expect(s.hmn[0].x).toBeCloseTo(-20.23, 1)
    expect(s.cpu[0]).toMatchObject({ ckind: DK, facing: 1, action: 43 })
    expect(s.cpu[0].x).toBeCloseTo(-58.87, 1)

    const low = readSavestate(fs.readFileSync(GOLDEN_DK_LOW_UPB_GCI_PATH))!
    expect(low.cpu[0].y).toBeCloseTo(54.4, 1)
  })

  it('returns null instead of throwing on damaged files', () => {
    const gci = Buffer.from(fs.readFileSync(GOLDEN_DK_HIGH_UPB_GCI_PATH))
    gci[0x3000] ^= 0xff
    expect(readSavestate(gci)).toBeNull()
    expect(readSavestate(Buffer.alloc(100))).toBeNull()
  })

  it("reads TM:CE's newer format holding an old-style savestate", () => {
    const old = readExportBuffer(fs.readFileSync(GOLDEN_DK_HIGH_UPB_GCI_PATH))!
    const state = decompress(old.subarray(old.readUInt32BE(60))).subarray(312, 312 + 54616)
    const s = parseExportBuffer(v2Buffer([{ type: 1, data: Buffer.alloc(312) }, { type: 2, data: state }]))!
    expect(s.hmn[0].x).toBeCloseTo(-20.23, 1)
    expect(s.cpu[0].action).toBe(43)
  })

  it("reads TM:CE's newer savestates and recording length", () => {
    const state = Buffer.alloc(520 + 15272 * 2)
    state.writeInt32BE(600, 4)
    ;[0, 1].forEach((i) => {
      const at = 520 + i * 15272
      state.writeInt32BE(20 + i, at + 4)
      state.writeFloatBE(i ? -1 : 1, at + 8)
      state.writeFloatBE(3, at + 12)
      state.writeFloatBE(10 * (i + 1), at + 84)
      state.writeFloatBE(5, at + 88)
      state.writeFloatBE(21, at + 3676)
    })
    const slot = Buffer.alloc(16)
    slot.writeUInt16BE(240, 2)
    const s = parseExportBuffer(v2Buffer([{ type: 3, data: state }, { type: 5, data: slot }]))!
    expect(s).toMatchObject({ stage: BATTLEFIELD, frame: 600, length: 240 })
    expect(s.hmn[0]).toMatchObject({ x: 10, y: 5, action: 20, facing: 1, percent: 42 })
    expect(s.cpu[0]).toMatchObject({ x: 20, y: 5, action: 21, facing: -1 })
  })
})

const post = (internalCharacterId: number, positionX: number, extra = {}) => ({
  post: { internalCharacterId, positionX, positionY: 0, facingDirection: 1, actionStateId: 14, actionStateCounter: 0, percent: 0, shieldSize: 60, ...extra },
})
const replay = (offset = 0) =>
  Object.fromEntries(
    [100, 101, 102, 103].map((f, i) => [f, { players: { 0: post(3, 30 + offset - i), 3: post(18, -30 + i) }, followers: {}, items: [] }]),
  ) as unknown as ReplayFrames
const pose = (ckind: number, x: number) => ({ ckind, x, y: 0, facing: 1, action: 14, animFrame: 0, percent: 0 })
const save = { stage: BATTLEFIELD, frame: 100, length: 3, hmn: [pose(MARTH, -30)], cpu: [pose(DK, 30)] }

describe('motionFromFrames', () => {
  it('follows both players from the savestate, whichever port they were on', () => {
    const m = motionFromFrames(replay(), save)!
    expect(m.frames.map((f) => f.hmn[0].x)).toEqual([-30, -29, -28])
    expect(m.frames.map((f) => f.cpu[0].x)).toEqual([30, 29, 28])
  })

  it("tells what someone threw from what lives on the stage, also in movement from before it did", () => {
    const [laser, shyGuy] = [{ typeId: 55, positionX: 1, positionY: 9 }, { typeId: 210, positionX: 40, positionY: 60 }]
    const frames = Object.fromEntries(Object.entries(replay()).map(([f, now]) => [f, { ...now, items: [laser, shyGuy] }])) as unknown as ReplayFrames
    const m = motionFromFrames(frames, save)!
    expect(m.frames[1].items).toEqual([{ x: 1, y: 9 }, { x: 40, y: 60, isStage: true }])
    const before = { ...m, frames: m.frames.map((f) => ({ ...f, items: f.items!.map(({ x, y }) => ({ x, y })) })) }
    expect(withFalls(before, 100, frames).frames).toEqual(m.frames)
  })

  it('refuses a replay where the players are somewhere else', () => {
    expect(motionFromFrames(replay(1), save)).toBeNull()
  })
})

describe('likelyReplays', () => {
  it('only offers games that made savestates around then, closest first', () => {
    const at = Date.parse('2026-12-21T20:00:00Z')
    const entry = (secs: number, made: number) => ({ size: 1, made, at: new Date(at + secs * 1000).toISOString() })
    const ledger = { '/far.slp': entry(3600, 1), '/b.slp': entry(60, 1), '/none.slp': entry(0, 0), '/a.slp': entry(1, 2) }
    expect(likelyReplays(ledger, at)).toEqual(['/a.slp', '/b.slp'])
  })
})

describe('art and scenes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'preview-art-'))
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

  it('downloads a character once, and reuses repeated outlines', async () => {
    const anim = animationName(MARTH, 14)
    const zip = zipSync({ [`${anim}.json`]: strToU8(JSON.stringify(['M0 0', 'frame0', 'M1 1'])) })
    let downloads = 0
    const art = new ArtStore(dir, async () => (downloads++, zip))
    const frames = [0, 1, 2].map((n) => ({ hmn: [{ ...pose(MARTH, n), animFrame: n }], cpu: [{ ...pose(MARTH, 9), animFrame: n }] }))
    const scene = await buildScene({ stage: BATTLEFIELD, hmn: MARTH, cpu: MARTH }, frames, art)
    await buildScene({ stage: BATTLEFIELD, hmn: MARTH, cpu: MARTH }, frames, new ArtStore(dir, async () => (downloads++, zip)))
    expect(downloads).toBe(1)
    expect(scene.outlines).toEqual(['M0 0', 'M1 1'])
    expect(scene.frames[2].sprites.find((s) => s.you)).toMatchObject({ o: 1, x: 2 })
  })
})

describe('hitboxes', () => {
  const FAIR = 66
  const at = (animFrame: number, facing = 1) => hitboxesOf({ ...pose(MARTH, 10), y: 5, action: FAIR, animFrame }, facing)

  it("Marth's forward air hits on frames 4 to 7", () => {
    expect([3, 4, 7, 8].map((f) => at(f).length > 0)).toEqual([false, true, true, false])
  })

  it('are where the character is, on the side they face', () => {
    const [[x, y]] = at(4)
    const [[flipped]] = at(4, -1)
    expect(x).toBeGreaterThan(10)
    expect(y).toBeGreaterThan(5)
    expect(flipped - 10).toBeCloseTo(10 - x)
  })
})

describe('controller inputs', () => {
  it('reads both players from a recording', () => {
    const inputs = readInputs(fs.readFileSync(GOLDEN_DK_HIGH_UPB_GCI_PATH))!
    const { length } = readSavestate(fs.readFileSync(GOLDEN_DK_HIGH_UPB_GCI_PATH))!
    expect([inputs.hmn.length, inputs.cpu.length]).toEqual([length, length])
    expect(inputs.hmn.every(([, x, y]) => Math.abs(x) <= 80 && Math.abs(y) <= 80)).toBe(true)
    expect(inputs.hmn.some(([buttons]) => buttons !== 0)).toBe(true)
    expect(readInputs(Buffer.alloc(100))).toBeNull()
  })

  it('line up with the frame they lead to', async () => {
    const frames = [0, 1, 2].map((n) => ({ hmn: [pose(MARTH, n)], cpu: [pose(DK, 9)] }))
    const A = 0x40
    const scene = await buildScene({ stage: BATTLEFIELD, hmn: MARTH, cpu: DK }, frames, { load: async () => new Map() }, { hmn: [[A, 0, 0, 0, 0, 0], [0, 80, 0, 0, 0, 0]], cpu: [] })
    expect(scene.frames.map((f) => f.inputs?.[0]?.slice(0, 2))).toEqual([[0, 0], [A, 0], [0, 80]])
    expect(scene.frames[1].inputs?.[1]).toBeNull()
  })
})

describe('double jump rings', () => {
  const DOUBLE_JUMP = 27
  const ringsOf = async (moves: [action: number, animFrame: number][]) => {
    const frames = moves.map(([action, animFrame], i) => ({ hmn: [{ ...pose(MARTH, i), y: 20 + i, action, animFrame }], cpu: [pose(DK, 30)] }))
    const scene = await buildScene({ stage: BATTLEFIELD, hmn: MARTH, cpu: DK, hmnCostume: 0, cpuCostume: 0 }, frames, { load: async () => new Map() })
    return scene.frames.map((f) => f.rings ?? [])
  }

  it('starts where the jump did, stays there, and is soon gone', async () => {
    const rings = await ringsOf([[25, 5], ...Array.from({ length: 24 }, (_, i): [number, number] => [DOUBLE_JUMP, i])])
    expect(rings[0]).toEqual([])
    expect(rings[1]).toEqual([{ x: 1, y: 21, age: 0 }])
    expect(rings[18]).toEqual([{ x: 1, y: 21, age: 17 }])
    expect(rings[19]).toEqual([])
  })

  it("isn't there when the scenario starts partway through a jump", async () => {
    expect(await ringsOf([[DOUBLE_JUMP, 6], [DOUBLE_JUMP, 7]])).toEqual([[], []])
  })
})

it('draws someone being thrown the way they are held', () => {
  // ThrownF, ThrownB, ThrownHi and ThrownLw, as Marth and Fox.
  for (const ckind of [9, 2]) expect([239, 240, 241, 242].map((action) => animationName(ckind, action))).toEqual(Array(4).fill('CaptureWaitHi'))
  expect(animationName(9, 14)).not.toBe('CaptureWaitHi')
})

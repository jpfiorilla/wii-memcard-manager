/**
 * Reads the starting moment out of a TM:CE savestate .gci: stage, who is where, what they're doing.
 *
 * Two formats exist (TM:CE src/rec_data.h, src/savestate.h):
 *   1  what UnclePunch's TM, older TM:CE and tm_replay (rwing, our Auto-Improover) write
 *   2  what current TM:CE writes: a list of events, one of which is the savestate (itself v1 or v2)
 * Offsets below come from compiling those headers for PowerPC; the v1 ones match tm_replay's.
 */
import { decodeMeleeSaveBlock } from '../gcmemcard/tmceExportHeader'

const FIRST_BLOCK = 0x1eb0
const FIRST_BLOCK_SIZE = 400
const BLOCK_SIZE = 0x2000
const BLOCK_META = 32

export const MATCH_INIT_SIZE = 312
export const SAVESTATE_V1_SIZE = 54616
const FT_STATE = 520

type Layout = { stride: number; follower: number; pos: number; percent: number }
const LAYOUT_V1: Layout = { stride: 9016, follower: 4396, pos: 100, percent: 3684 }
const LAYOUT_V2: Layout = { stride: 15272, follower: 5816, pos: 84, percent: 3676 }

const EVENT_SAVESTATE_V1 = 2
const EVENT_SAVESTATE_V2 = 3
const EVENT_SLOT_V1 = 4
const EVENT_SLOT_V2 = 5

const CKIND_ICE_CLIMBERS = 14

export type FighterPose = {
  ckind: number
  x: number
  y: number
  /** 1 = right, -1 = left. */
  facing: number
  action: number
  animFrame: number
  percent: number
  /** 0-60; only known for replay frames. */
  shield?: number
  /** Nana. */
  follower?: boolean
  /** Frames of hitlag left. This and the next two are only known for replay frames. */
  lag?: number
  /** Frames of hitstun left. Holds in hitlag. */
  stun?: number
  invul?: boolean
  /** Falling with no jump left: [drift, fall, and the two of being sent]. */
  fall?: [vx: number, vy: number, kx: number, ky: number]
  /** In fall, and Peach still has float. */
  hasFloat?: true
  /** Peach is floating: how fast she's going, from drifting and from being hit, and which way she faces. */
  float?: [vx: number, kx: number, ky: number, facing: number]
  /** Puff in the air, and not in hitstun: how fast she's going, on her own and from being hit, and which way she faces. */
  weave?: [vx: number, vy: number, kx: number, ky: number, facing: number]
  /** In the air with jumps left: how many, and how fast they're still going from being hit. */
  jumps?: [left: number, kx?: number, ky?: number]
  /** On the frame an aerial lands: whether it was L-canceled. */
  lCancel?: boolean
}

export type Savestate = {
  stage: number
  /** Slippi frame number the savestate starts on (0 = "GO" ends). */
  frame: number
  /** Length in frames of the longest recording in it; 0 when nothing is recorded. */
  length: number
  hmn: FighterPose[]
  cpu: FighterPose[]
}

/** The de-obfuscated export buffer spanning all of a .gci's save blocks, or null if it isn't readable. */
export function readExportBuffer(gci: Uint8Array): Buffer | null {
  if (gci.length < FIRST_BLOCK + FIRST_BLOCK_SIZE) return null
  const blocks = (gci[0x38] << 8) | gci[0x39]
  const parts: Uint8Array[] = []
  for (let i = 0; i < blocks; i++) {
    const at = i === 0 ? FIRST_BLOCK : FIRST_BLOCK + FIRST_BLOCK_SIZE + (i - 1) * BLOCK_SIZE
    const size = i === 0 ? FIRST_BLOCK_SIZE : BLOCK_SIZE
    if (gci.length < at + size) return null
    const block = Uint8Array.from(gci.subarray(at, at + size))
    if (!decodeMeleeSaveBlock(block)) return null
    parts.push(block.subarray(BLOCK_META))
  }
  return Buffer.concat(parts)
}

/** TM's lz77: u32 size, u8 length width, then (u16 pointer, literal) triples. */
export function decompress(src: Buffer): Buffer {
  const size = src.readUInt32BE(0)
  if (size > 4_000_000) throw new Error('savestate is implausibly large')
  const lengthBits = src[4]
  const mask = (1 << lengthBits) - 1
  const out = Buffer.alloc(size + mask + 2)
  let at = 5
  let pos = 0
  while (pos < size) {
    const pointer = src.readUInt16BE(at)
    at += 2
    const back = pointer >> lengthBits
    if (back) {
      if (back > pos) throw new Error('corrupt savestate')
      for (let n = (pointer & mask) + 1; n > 0; n--, pos++) out[pos] = out[pos - back]
    }
    out[pos++] = src[at++]
  }
  return out.subarray(0, size)
}

function readFighter(state: Buffer, index: number, ckind: number, l: Layout): FighterPose[] {
  const poses: FighterPose[] = []
  const members = ckind === CKIND_ICE_CLIMBERS ? 2 : 1
  for (let m = 0; m < members; m++) {
    const at = FT_STATE + index * l.stride + m * l.follower
    if (m > 0 && state.readInt32BE(at) === 0) continue
    poses.push({
      ckind,
      action: state.readInt32BE(at + 4),
      facing: state.readFloatBE(at + 8) < 0 ? -1 : 1,
      animFrame: state.readFloatBE(at + 12),
      x: state.readFloatBE(at + l.pos),
      y: state.readFloatBE(at + l.pos + 4),
      percent: state.readFloatBE(at + l.percent) * 2, // the game keeps it halved
      ...(m > 0 ? { follower: true } : {}),
    })
  }
  return poses
}

export function parseExportBuffer(buf: Buffer): Savestate | null {
  const version = buf.readUInt16BE(0)
  const hmn = buf[8]
  const cpu = buf[10]
  const stage = buf.readUInt16BE(12)
  let state: Buffer | null = null
  let layout = LAYOUT_V1
  let length = 0

  if (version === 1) {
    const save = decompress(buf.subarray(buf.readUInt32BE(60)))
    state = save.subarray(MATCH_INIT_SIZE)
    const slot = MATCH_INIT_SIZE + SAVESTATE_V1_SIZE
    if (save.readInt32BE(slot) >= -123) length = save.readInt32BE(slot + 4)
  } else if (version === 2) {
    const count = buf.readUInt32BE(56)
    if (count > 256) return null
    const data = decompress(buf.subarray(64 + count * 8))
    for (let i = 0; i < count; i++) {
      const type = buf.readUInt32BE(64 + i * 4)
      const at = buf.readUInt32BE(64 + count * 4 + i * 4)
      if (type === EVENT_SAVESTATE_V1 || type === EVENT_SAVESTATE_V2) {
        state = data.subarray(at)
        layout = type === EVENT_SAVESTATE_V2 ? LAYOUT_V2 : LAYOUT_V1
      } else if (type === EVENT_SLOT_V1) {
        length = Math.max(length, data.readInt32BE(at + 4))
      } else if (type === EVENT_SLOT_V2) {
        length = Math.max(length, data.readUInt16BE(at + 2))
      }
    }
  }
  if (!state) return null
  const parsed: Savestate = {
    stage,
    frame: state.readInt32BE(4),
    length,
    hmn: readFighter(state, 0, hmn, layout),
    cpu: readFighter(state, 1, cpu, layout),
  }
  const isSane = [...parsed.hmn, ...parsed.cpu].every(
    (p) => Math.abs(p.x) < 1000 && Math.abs(p.y) < 1000 && p.action >= 0 && p.action < 1000 && Number.isFinite(p.animFrame),
  )
  return isSane ? parsed : null
}

/** Null when the file isn't a savestate this can read. */
export function readSavestate(gci: Uint8Array): Savestate | null {
  try {
    const buf = readExportBuffer(gci)
    return buf ? parseExportBuffer(buf) : null
  } catch {
    return null
  }
}

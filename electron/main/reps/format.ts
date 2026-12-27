/**
 * A rep: one go at a scenario, as Training Mode sends it. The format is described in docs/reps-format.md, and written by
 * src/reps_core.h in TM-CE-horse. It's kept as it arrived, so a later version of this can read more out of old ones.
 */
import type { ClipMotion } from '../clips/store'
import { CKIND_BY_INTERNAL } from '../preview/frameStates'
import type { ControllerInput } from '../preview/inputs'
import { BUTTONS, type MotionFrame, type Projectile } from '../preview/motion'
import type { FighterPose } from '../preview/readSavestate'

const MAGIC = 0x544d5250
const FIGHTER = 36
const ITEM = 12
/** Someone plays back a recording, rather than being played. */
const PLAYED_BACK = 1

export const ENDS = { 1: 'restored', 2: 'other scenario', 3: 'left', 4: 'too long' } as const
export type RepEnd = (typeof ENDS)[keyof typeof ENDS]

export type RepScenario = {
  /** As the Lab lists it. */
  name: string
  /** When it was made, from its file. With the name, which scenario this is. */
  made: string
  stage: number
}

export type Rep = {
  /** Different each time a scenario is loaded. */
  session: number
  /** Which rep of the session, from 1. */
  number: number
  end: RepEnd
  scenario: RepScenario
  /** The whole thing was flipped. */
  isMirrored: boolean
  /** Frame advance was used, so the timing says nothing. */
  isStepped: boolean
  /** You were played back, so it isn't a go at it. */
  isWatched: boolean
  /** Which recording the CPU played, from 0. Null when it didn't play one. */
  cpuSlot: number | null
  /** Slippi frame number it starts on. */
  startFrame: number
} & ClipMotion

const two = (n: number) => String(n).padStart(2, '0')
const round = (n: number, by = 100) => Math.round(n * by) / by

/** Null for anything that isn't a whole rep, or is a version this doesn't know. */
export function readRep(data: Uint8Array): Rep | null {
  const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  if (b.length < 80 || b.readUInt32BE(0) !== MAGIC || b.readUInt16BE(4) !== 1 || b.readUInt32BE(20) !== b.length) return null
  const headerSize = b.readUInt16BE(6)
  const count = b.readUInt32BE(16)
  const end = ENDS[b[14] as keyof typeof ENDS]
  if (headerSize < 80 || !end || count < 2) return null

  const frames: MotionFrame[] = []
  const inputs: { hmn: ControllerInput[]; cpu: ControllerInput[] } = { hmn: [], cpu: [] }
  let at = headerSize
  for (let i = 0; i < count; i++) {
    if (at + 4 > b.length) return null
    const [fighters, items] = [b[at], b[at + 1]]
    at += 4
    if (at + fighters * FIGHTER + items * ITEM > b.length) return null
    const poses: { hmn: FighterPose[]; cpu: FighterPose[] } = { hmn: [], cpu: [] }
    for (let f = 0; f < fighters; f++, at += FIGHTER) {
      const side = b[at] & 1 ? 'cpu' : 'hmn'
      const pose = readFighter(b, at)
      if (!pose) return null
      poses[side].push(pose)
      // A press leads to the frame after it, so the first frame's isn't part of this.
      if (!pose.follower && i > 0) inputs[side].push(readInput(b, at))
    }
    if (!poses.hmn.length || !poses.cpu.length) return null
    const projectiles = Array.from({ length: items }, (_, n): Projectile => ({ x: round(b.readFloatBE(at + n * ITEM + 4)), y: round(b.readFloatBE(at + n * ITEM + 8)) }))
    at += items * ITEM
    frames.push(projectiles.length ? { ...poses, items: projectiles } : poses)
  }
  if (at !== b.length) return null

  const name = b.subarray(42, 74).toString('latin1').split('\0')[0]
  const [hmnMode, , cpuMode, cpuSlot] = b.subarray(30, 34)
  const none = { lead: [], tail: [] }
  return {
    session: b.readUInt32BE(8),
    number: b.readUInt16BE(12),
    end,
    scenario: { name, made: `${b.readUInt16BE(34)}-${two(b[36])}-${two(b[37])} ${two(b[38])}:${two(b[39])}:${two(b[40])}`, stage: b.readUInt16BE(24) },
    isMirrored: Boolean(b[15] & 1),
    isStepped: Boolean(b[15] & 2),
    isWatched: hmnMode === PLAYED_BACK,
    cpuSlot: cpuMode === PLAYED_BACK ? cpuSlot : null,
    startFrame: b.readInt32BE(76),
    base: { stage: b.readUInt16BE(24), hmn: b[26], hmnCostume: b[27], cpu: b[28], cpuCostume: b[29] },
    motion: { frames, around: { hmn: none, cpu: none }, hasLCancels: true },
    inputs,
  }
}

function readFighter(b: Buffer, at: number): FighterPose | null {
  const ckind = CKIND_BY_INTERNAL[b[at + 24]]
  if (ckind === undefined) return null
  const state = b[at + 1]
  const [lag, stun] = [b[at + 22], b[at + 23]]
  return {
    ckind,
    x: round(b.readFloatBE(at + 4)),
    y: round(b.readFloatBE(at + 8)),
    facing: state & 1 ? 1 : -1,
    action: b.readUInt16BE(at + 2),
    animFrame: round(b.readFloatBE(at + 12), 10_000),
    percent: round(b.readFloatBE(at + 16)),
    shield: round(b.readUInt16BE(at + 20) / 256),
    ...(b[at] & 2 && { follower: true }),
    ...(lag && { lag }),
    ...(stun && { stun }),
    ...(state & 4 && { invul: true }),
    ...(state & 24 && { lCancel: Boolean(state & 8) }),
  }
}

function readInput(b: Buffer, at: number): ControllerInput {
  const held = b.readUInt16BE(at + 26)
  const buttons = BUTTONS.reduce((all, [pad, tmce]) => (held & pad ? all | tmce : all), 0)
  return [buttons, b.readInt8(at + 28), b.readInt8(at + 29), b.readInt8(at + 30), b.readInt8(at + 31), Math.max(b[at + 32], b[at + 33])]
}

/** Writes reps the way Training Mode does, to read them back. */
import type { ClipMotion } from '../electron/main/clips/store'
import { CKIND_BY_INTERNAL } from '../electron/main/preview/frameStates'
import type { ControllerInput } from '../electron/main/preview/inputs'
import { BUTTONS } from '../electron/main/preview/motion'
import type { FighterPose } from '../electron/main/preview/readSavestate'

export type About = { session?: number; number?: number; end?: number; flags?: number; name?: string; hmnMode?: number; cpuMode?: number; cpuSlot?: number; startFrame?: number; extra?: number }

export function repBytes({ base, motion, inputs }: ClipMotion, about: About = {}): Buffer {
  const headerSize = 80 + (about.extra ?? 0)
  const h = Buffer.alloc(headerSize)
  h.writeUInt32BE(0x544d5250, 0)
  h.writeUInt16BE(1, 4)
  h.writeUInt16BE(headerSize, 6)
  h.writeUInt32BE(about.session ?? 0xabcdef01, 8)
  h.writeUInt16BE(about.number ?? 1, 12)
  h[14] = about.end ?? 1
  h[15] = about.flags ?? 0
  h.writeUInt32BE(motion.frames.length, 16)
  h.writeUInt16BE(base.stage, 24)
  h.set([base.hmn, base.hmnCostume, base.cpu, base.cpuCostume, about.hmnMode ?? 0, 0, about.cpuMode ?? 1, about.cpuSlot ?? 0], 26)
  h.writeUInt16BE(2026, 34)
  h.set([12, 26, 19, 47, 3], 36)
  h.write(about.name ?? 'sheik DL 2.47', 42, 31, 'latin1')
  h.writeInt32BE(about.startFrame ?? 9000, 76)
  const parts = [h]
  motion.frames.forEach((f, i) => {
    const sides = [f.hmn, f.cpu] as const
    parts.push(Buffer.from([f.hmn.length + f.cpu.length, f.items?.length ?? 0, 0, 0]))
    sides.forEach((poses, cpu) => poses.forEach((p) => parts.push(fighter(p, cpu, i ? inputs[cpu ? 'cpu' : 'hmn'][i - 1] : undefined))))
    for (const { x, y } of f.items ?? []) {
      const b = Buffer.alloc(12)
      b.writeFloatBE(x, 4)
      b.writeFloatBE(y, 8)
      parts.push(b)
    }
  })
  const all = Buffer.concat(parts)
  all.writeUInt32BE(all.length, 20)
  return all
}

function fighter(p: FighterPose, cpu: number, input: ControllerInput = [0, 0, 0, 0, 0, 0]): Buffer {
  const b = Buffer.alloc(36)
  b[0] = cpu | (p.follower ? 2 : 0)
  b[1] = (p.facing > 0 ? 1 : 0) | (p.invul ? 4 : 0) | (p.lCancel === undefined ? 0 : p.lCancel ? 8 : 16)
  b.writeUInt16BE(p.action, 2)
  b.writeFloatBE(p.x, 4)
  b.writeFloatBE(p.y, 8)
  b.writeFloatBE(p.animFrame, 12)
  b.writeFloatBE(p.percent, 16)
  b.writeUInt16BE(Math.round((p.shield ?? 60) * 256), 20)
  b[22] = p.lag ?? 0
  b[23] = p.stun ?? 0
  b[24] = CKIND_BY_INTERNAL.indexOf(p.ckind)
  b.writeUInt16BE(BUTTONS.reduce((all, [pad, tmce]) => (input[0] & tmce ? all | pad : all), 0), 26)
  b.writeInt8(input[1], 28)
  b.writeInt8(input[2], 29)
  b.writeInt8(input[3], 30)
  b.writeInt8(input[4], 31)
  b[32] = input[5]
  return b
}

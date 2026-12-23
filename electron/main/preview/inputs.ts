/** The controller inputs recorded in a savestate: what TM:CE plays back for each player, frame by frame. */
import { MATCH_INIT_SIZE, SAVESTATE_V1_SIZE, decompress, readExportBuffer } from './readSavestate'

/** Button bits, stick x and y, C-stick x and y (each -80 to 80), and trigger (0 to 140), as TM:CE keeps them. */
export type ControllerInput = [buttons: number, x: number, y: number, cx: number, cy: number, trigger: number]
export type Inputs = { hmn: ControllerInput[]; cpu: ControllerInput[] }

const SLOTS = 6
const SLOT_FRAMES = 3600
const FRAME_SIZE = 6
const SLOT_SIZE = 8 + SLOT_FRAMES * FRAME_SIZE

/** The first recorded slot out of a player's six, from the savestate's first frame on. */
function firstRecording(slots: Buffer, startFrame: number): ControllerInput[] {
  for (let i = 0; i < SLOTS; i++) {
    const slot = slots.subarray(i * SLOT_SIZE, (i + 1) * SLOT_SIZE)
    const count = Math.min(slot.readUInt32BE(4), SLOT_FRAMES)
    if (!count) continue
    if (slot.readInt32BE(0) !== startFrame) return []
    return Array.from({ length: count }, (_, n) => {
      const at = 8 + n * FRAME_SIZE
      return [slot[at], slot.readInt8(at + 1), slot.readInt8(at + 2), slot.readInt8(at + 3), slot.readInt8(at + 4), slot[at + 5]]
    })
  }
  return []
}

/** Null when there are none, or it's TM:CE's newer format, which this can't read inputs from. */
export function readInputs(gci: Uint8Array): Inputs | null {
  try {
    const buf = readExportBuffer(gci)
    if (!buf || buf.readUInt16BE(0) !== 1) return null
    const save = decompress(buf.subarray(buf.readUInt32BE(60)))
    const startFrame = save.readInt32BE(MATCH_INIT_SIZE + 4)
    const slots = save.subarray(MATCH_INIT_SIZE + SAVESTATE_V1_SIZE)
    const inputs = { hmn: firstRecording(slots, startFrame), cpu: firstRecording(slots.subarray(SLOTS * SLOT_SIZE), startFrame) }
    return inputs.hmn.length || inputs.cpu.length ? inputs : null
  } catch {
    return null
  }
}

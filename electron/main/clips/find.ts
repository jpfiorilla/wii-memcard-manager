/**
 * Where you pressed D-pad right in a replay, and the stretch of the game each press keeps. It reads the button straight
 * out of the file, because going through hundreds of replays with slippi-js would take minutes. Pure, so it is unit-tested.
 */

/** `player` is the port, from 0. `frame` counts like Slippi, from -123. */
export type Press = { player: number; frame: number }
export type Presses = { right: Press[]; down: Press[]; last: number }
export type Span = { from: number; to: number; press: number }

/** Generous on purpose: too much is better than cutting off what it was for. */
const BEFORE = 20 * 60
const AFTER = 3 * 60
/** Most presses of right are a thumb rolling off down, which always comes within a few frames. */
const ROLL = 10
/** Everyone is on the stage by then, just before "Go". */
export const FIRST = -39

const EVENT_SIZES = 0x35
const PRE_FRAME = 0x37
const RIGHT = 0x0002
const DOWN = 0x0004

export function pressesIn(slp: Buffer): Presses {
  const found: Presses = { right: [], down: [], last: FIRST }
  const raw = slp.indexOf('raw[$U#l')
  if (raw < 0) return found
  const length = slp.readUInt32BE(raw + 8)
  let at = raw + 12
  // Nothing there while the game is still being written.
  const end = length ? Math.min(slp.length, at + length) : slp.length
  if (slp[at] !== EVENT_SIZES) return found
  const sizes = new Map<number, number>()
  for (let i = at + 2; i + 2 < at + 1 + slp[at + 1]; i += 3) sizes.set(slp[i], slp.readUInt16BE(i + 1))
  at += 1 + slp[at + 1]
  const held = [0, 0, 0, 0]
  while (at < end) {
    const size = sizes.get(slp[at])
    if (size === undefined || at + size >= end + 1) break
    const isFollower = slp[at + 6] !== 0
    if (slp[at] === PRE_FRAME && !isFollower) {
      const frame = slp.readInt32BE(at + 1)
      const player = slp[at + 5]
      const buttons = slp.readUInt16BE(at + 0x31)
      const pressed = buttons & ~held[player]
      if (pressed & RIGHT) found.right.push({ player, frame })
      if (pressed & DOWN) found.down.push({ player, frame })
      held[player] = buttons
      found.last = frame
    }
    at += 1 + size
  }
  return found
}

/** What a press at that frame keeps. */
export const spanAt = (press: number, last: number): Span => ({ from: Math.max(FIRST, press - BEFORE), to: Math.min(last, press + AFTER), press })

/** What each of your presses keeps. Ones that would overlap are one longer clip. */
export function spansOf({ right, down, last }: Presses, you: number): Span[] {
  const yours = (list: Press[]) => list.filter((p) => p.player === you).map((p) => p.frame)
  const downs = yours(down)
  const spans: Span[] = []
  for (const press of yours(right)) {
    if (downs.some((d) => Math.abs(d - press) <= ROLL)) continue
    const { from, to } = spanAt(press, last)
    const before = spans.at(-1)
    if (before && from <= before.to) before.to = to
    else if (to > from) spans.push({ from, to, press })
  }
  return spans
}

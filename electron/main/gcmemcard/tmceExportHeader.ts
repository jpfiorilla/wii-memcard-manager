/**
 * Decode the TM:CE (GTME) recording export header from a .gci file.
 *
 * TM:CE writes recordings as Melee-obfuscated save blocks. The first save block starts at
 * GCI offset 0x1EB0 and is 400 bytes: a 16-byte checksum, 16 bytes of block metadata, then
 * the start of the replay buffer, which begins with TM:CE's `ExportHeader`
 * (src/lab_common.h): version, screenshot dims, hmn/cpu character + costume, stage, date,
 * and the 32-byte name shown in TM:CE's load menu.
 *
 * Obfuscation + checksum ported from AlexanderHarrison/tm_replay (MIT), which mirrors
 * Melee's MemoryCard_Deobfuscate (0x803B302C in GTME01.map).
 */

const FIRST_BLOCK_OFFSET = 0x1eb0
const FIRST_BLOCK_SIZE = 400
const HEADER_OFFSET_IN_BLOCK = 32

/** The name in TM:CE's list, within ExportHeader. */
const NAME_OFFSET = 23
const NAME_SIZE = 32
/** The save's second comment line, which the Wii's memory card screen shows; the comment has its own checksum. */
const COMMENT_NAME_OFFSET = 0x60
const COMMENT_START = 0x40
const COMMENT_CHECKSUM_OFFSET = 0x1e80

const ENCODE_LUT = [0x26, 0xff, 0xe8, 0xef, 0x42, 0xd6, 0x01, 0x54, 0x14, 0xa3, 0x80, 0xfd, 0x6e]

// [mask, shift] per bit for each of the 7 permutations (positive = left shift, negative = right).
const PERMUTATIONS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[0x01, 0], [0x02, 1], [0x04, 2], [0x08, 3], [0x10, -3], [0x20, -2], [0x40, -1], [0x80, 0]],
  [[0x01, 1], [0x02, 6], [0x04, 0], [0x08, -3], [0x10, 1], [0x20, -1], [0x40, -3], [0x80, -1]],
  [[0x01, 2], [0x02, 2], [0x04, 4], [0x08, 1], [0x10, 3], [0x20, -4], [0x40, -6], [0x80, -2]],
  [[0x01, 4], [0x02, -1], [0x04, 3], [0x08, -2], [0x10, -1], [0x20, 1], [0x40, 1], [0x80, -5]],
  [[0x01, 3], [0x02, 4], [0x04, -1], [0x08, 4], [0x10, 2], [0x20, -3], [0x40, -2], [0x80, -7]],
  [[0x01, 5], [0x02, 5], [0x04, 5], [0x08, 0], [0x10, -2], [0x20, -5], [0x40, -5], [0x80, -3]],
  [[0x01, 6], [0x02, 0], [0x04, -2], [0x08, 2], [0x10, 0], [0x20, 2], [0x40, -4], [0x80, -4]],
]

function deobfuscateByte(prev: number, cur: number): number {
  let out = 0
  for (const [mask, shift] of PERMUTATIONS[prev % 7]) {
    out |= shift >= 0 ? (cur & mask) << shift : (cur & mask) >> -shift
  }
  return ((out & 0xff) ^ ENCODE_LUT[prev % 13] ^ prev) & 0xff
}

/** Undoes deobfuscateByte: the byte that decodes to `plain` when it follows `prev`. */
function obfuscateByte(prev: number, plain: number): number {
  const mixed = plain ^ prev ^ ENCODE_LUT[prev % 13]
  let out = 0
  for (const [mask, shift] of PERMUTATIONS[prev % 7]) {
    const moved = shift >= 0 ? mask << shift : mask >> -shift
    if (mixed & moved) out |= mask
  }
  return out
}

/** Melee's save checksum: 16 running sums, with equal neighbours flipped. */
export function meleeChecksum(data: Uint8Array): Uint8Array {
  const sum = Uint8Array.from([0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef, 0xfe, 0xdc, 0xba, 0x98, 0x76, 0x54, 0x32, 0x10])
  data.forEach((b, i) => (sum[i % 16] += b))
  for (let i = 1; i < 16; i++) if (sum[i - 1] === sum[i]) sum[i] ^= 0xff
  return sum
}

/** Checksum and encode one plain save block in place, the reverse of decodeMeleeSaveBlock. */
export function encodeMeleeSaveBlock(block: Uint8Array): void {
  block.set(meleeChecksum(block.subarray(16)), 0)
  for (let i = 16; i < block.length; i++) block[i] = obfuscateByte(block[i - 1], block[i])
}

/** Decode one save block in place; returns true if Melee's checksum matches. */
export function decodeMeleeSaveBlock(block: Uint8Array): boolean {
  let prev = block[15]
  for (let i = 16; i < block.length; i++) {
    const raw = block[i]
    block[i] = deobfuscateByte(prev, raw)
    prev = raw
  }
  return meleeChecksum(block.subarray(16)).every((b, i) => b === block[i])
}

/** Melee external character IDs (CKIND_* in MexTK fighter.h). */
export const CKIND_NAMES = [
  'Captain Falcon', 'DK', 'Fox', 'Game & Watch', 'Kirby', 'Bowser', 'Link', 'Luigi', 'Mario',
  'Marth', 'Mewtwo', 'Ness', 'Peach', 'Pikachu', 'Ice Climbers', 'Jigglypuff', 'Samus', 'Yoshi',
  'Zelda', 'Sheik', 'Falco', 'Young Link', 'Dr. Mario', 'Roy', 'Pichu', 'Ganondorf',
] as const

export const CKIND_MARTH = 9

/** Folder names of the stock icons in public/charactericons/, in CKIND order. */
export const CKIND_ICON_SLUGS = [
  'captain-falcon', 'donkey-kong', 'fox', 'game-and-watch', 'kirby', 'bowser', 'link', 'luigi', 'mario',
  'marth', 'mewtwo', 'ness', 'peach', 'pikachu', 'ice-climbers', 'jigglypuff', 'samus', 'yoshi',
  'zelda', 'sheik', 'falco', 'young-link', 'dr-mario', 'roy', 'pichu', 'ganondorf',
] as const

export function ckindName(id: number): string | null {
  return CKIND_NAMES[id] ?? null
}

const NICKNAMES: Record<string, string> = {
  falcon: 'captainfalcon', cf: 'captainfalcon', donkeykong: 'dk', gnw: 'gamewatch', gw: 'gamewatch', gameandwatch: 'gamewatch', mrgameandwatch: 'gamewatch', mrgamewatch: 'gamewatch',
  ics: 'iceclimbers', icies: 'iceclimbers', puff: 'jigglypuff', pika: 'pikachu', ylink: 'younglink', yl: 'younglink', doc: 'drmario', drmario: 'drmario', ganon: 'ganondorf',
}

const plainName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/** "Dr. Mario", "dk", "Captain Falcon" and such to a character id; null when it's nobody. */
export function ckindFromName(raw: string): number | null {
  const n = plainName(raw)
  const wanted = NICKNAMES[n] ?? n
  const at = CKIND_NAMES.findIndex((c) => plainName(c) === wanted)
  return at < 0 ? null : at
}

export type TmceExportHeader = {
  version: number
  hmn: number
  hmnCostume: number
  cpu: number
  cpuCostume: number
  stageExternal: number
  stageInternal: number
  /** Local time the recording was exported on the console. */
  date: { year: number; month: number; day: number; hour: number; minute: number; second: number }
  /** Name shown in TM:CE's load menu. */
  name: string
}

/** Returns null for non-TM:CE files, truncated files, or a failed checksum. */
export function decodeTmceExportHeader(gci: Uint8Array): TmceExportHeader | null {
  if (gci.length < FIRST_BLOCK_OFFSET + FIRST_BLOCK_SIZE) return null
  const gameCode = String.fromCharCode(gci[0], gci[1], gci[2], gci[3])
  if (gameCode !== 'GTME') return null

  const block = Uint8Array.from(gci.subarray(FIRST_BLOCK_OFFSET, FIRST_BLOCK_OFFSET + FIRST_BLOCK_SIZE))
  if (!decodeMeleeSaveBlock(block)) return null

  const h = block.subarray(HEADER_OFFSET_IN_BLOCK)
  const u16 = (o: number) => (h[o] << 8) | h[o + 1]
  const version = u16(0)
  const hmn = h[8]
  const cpu = h[10]
  if (version === 0 || hmn >= CKIND_NAMES.length || cpu >= CKIND_NAMES.length) return null

  let end = NAME_OFFSET
  while (end < NAME_OFFSET + NAME_SIZE && h[end] !== 0) end++
  const name = Buffer.from(h.subarray(NAME_OFFSET, end)).toString('latin1')

  return {
    version,
    hmn,
    hmnCostume: h[9],
    cpu,
    cpuCostume: h[11],
    stageExternal: u16(12),
    stageInternal: u16(14),
    date: { month: h[16], day: h[17], year: u16(18), hour: h[20], minute: h[21], second: h[22] },
    name,
  }
}

export const TMCE_NAME_MAX = NAME_SIZE - 1

/** What TM:CE's on-screen keyboard can type: letters, digits, spaces and - , . ! % ^ ( ). Null if nothing is left. */
export function sanitizeTmceName(raw: string): string | null {
  const name = raw.replace(/[^A-Za-z0-9 \-,.!%^()]/g, '').replace(/ +/g, ' ').trim().slice(0, TMCE_NAME_MAX).trim()
  return name || null
}

/**
 * A copy of a TM:CE recording with another name, everywhere the name is kept: the export header
 * TM:CE's list reads, and the save's comment. Every other byte it decodes to stays the same.
 * Null when `gci` isn't a TM:CE recording.
 */
export function renameTmceRecording(gci: Uint8Array, name: string): Buffer | null {
  if (!decodeTmceExportHeader(gci) || sanitizeTmceName(name) !== name) return null
  const out = Buffer.from(gci)
  const field = Buffer.alloc(NAME_SIZE)
  field.write(name, 'latin1')

  const block = out.subarray(FIRST_BLOCK_OFFSET, FIRST_BLOCK_OFFSET + FIRST_BLOCK_SIZE)
  decodeMeleeSaveBlock(block)
  field.copy(block, HEADER_OFFSET_IN_BLOCK + NAME_OFFSET)
  encodeMeleeSaveBlock(block)

  field.copy(out, COMMENT_NAME_OFFSET)
  out.set(meleeChecksum(out.subarray(COMMENT_START, COMMENT_CHECKSUM_OFFSET)), COMMENT_CHECKSUM_OFFSET)
  return decodeTmceExportHeader(out)?.name === name ? out : null
}

/**
 * The character the player is practicing against: the CPU when the human is `mainCharacter`,
 * the human when the CPU is `mainCharacter` (recording taken from the other side), else the CPU.
 */
export function opponentOf(h: Pick<TmceExportHeader, 'hmn' | 'cpu'>, mainCharacter: number | null): number {
  return h[opponentSide(h, mainCharacter)]
}

export function opponentSide(h: Pick<TmceExportHeader, 'hmn' | 'cpu'>, mainCharacter: number | null): 'hmn' | 'cpu' {
  return h.cpu === mainCharacter && h.hmn !== mainCharacter ? 'hmn' : 'cpu'
}

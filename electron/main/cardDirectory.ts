/**
 * Which saves a memory card holds, read from just its directory (the first 5 blocks, which is all
 * TM Sync uploads), and which recordings the Mac sent that are gone from the Wii's copy. Pure, so
 * it is unit-tested; deletedOnWii.ts does the file moves.
 */
import { BLOCK_SIZE, DENTRY_SIZE, DIRLEN, MC_FST_BLOCKS } from './gcmemcard/constants'
import { verifyDirectoryChecksum, verifyHeaderChecksum } from './gcmemcard/checksum'
import { dentryGameCodeString, filenameString, isDentryEmpty } from './gcmemcard/dentry'

export type CardSave = { gameCode: string; saveName: string }

const isRecording = (s: CardSave) => s.saveName.startsWith('TMREC')
const key = (s: CardSave) => `${s.gameCode}/${s.saveName}`

/** The saves in a card's directory, or null if the directory can't be trusted. */
export function savesInCardDirectory(buf: Buffer): CardSave[] | null {
  if (buf.length < MC_FST_BLOCKS * BLOCK_SIZE) return null
  if (!verifyHeaderChecksum(Buffer.from(buf.subarray(0, BLOCK_SIZE)))) return null
  const dirs = [1, 2]
    .map((b) => Buffer.from(buf.subarray(b * BLOCK_SIZE, (b + 1) * BLOCK_SIZE)))
    .filter((d) => verifyDirectoryChecksum(d))
  if (!dirs.length) return null
  const dir = dirs.reduce((a, b) => (b.readUInt16BE(0x1ffa) > a.readUInt16BE(0x1ffa) ? b : a))
  const saves: CardSave[] = []
  for (let i = 0; i < DIRLEN; i++) {
    const d = Buffer.from(dir.subarray(i * DENTRY_SIZE, (i + 1) * DENTRY_SIZE))
    if (isDentryEmpty(d)) continue
    saves.push({ gameCode: dentryGameCodeString(d), saveName: filenameString(d) })
  }
  return saves
}

export type DeletedOnWii = { deleted: CardSave[] } | { refused: string }

/**
 * Recordings that were on the card the Mac sent but aren't on the Wii's card now. Refuses when
 * the Wii's card looks replaced or wiped rather than edited, so a formatted or swapped SD card
 * never empties the recordings folder.
 */
export function findDeletedOnWii(sent: CardSave[], onWii: CardSave[]): DeletedOnWii {
  const sentRecordings = sent.filter(isRecording)
  const there = new Set(onWii.map(key))
  const deleted = sentRecordings.filter((s) => !there.has(key(s)))
  if (!deleted.length) return { deleted }
  const keptAny = sent.some((s) => there.has(key(s)))
  if (!keptAny) return { refused: "the Wii's card has none of the saves the Mac sent; it looks replaced, not edited" }
  if (deleted.length > 5 && deleted.length > sentRecordings.length / 2)
    return { refused: `${deleted.length} of ${sentRecordings.length} recordings are gone at once; that looks like a wiped card` }
  return { deleted }
}

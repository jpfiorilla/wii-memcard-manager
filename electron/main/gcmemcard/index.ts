import fs from 'node:fs/promises'
import path from 'node:path'
import type { MemcardResultCode } from './constants'
import { gcTimestampSecondsFromUnixMs } from './gcTime'
import { parseGciFile } from './gci'
import type { MemcardImage } from './memcardImage'
import { prepareDentryForImport } from './gciWriteMiddleware'
import type { GciFilenameSanitizeStyle } from './gciWriteMiddleware'

export { MemcardImage } from './memcardImage'
function resultMessage(code: MemcardResultCode): string {
  switch (code) {
    case 'SUCCESS':
      return 'Import succeeded'
    case 'OPENFAIL':
      return 'Could not open file'
    case 'OUTOFBLOCKS':
      return 'Not enough free blocks on memory card'
    case 'OUTOFDIRENTRIES':
      return 'Directory is full (127 files)'
    case 'LENGTHFAIL':
      return 'GCI payload length does not match block count'
    case 'INVALIDFILESIZE':
      return 'Invalid file size'
    case 'TITLEPRESENT':
      return 'Same save (game code + filename) already exists on card'
    case 'NOTFOUND':
      return 'Save not found on card'
    case 'NOMEMCARD':
      return 'Invalid memory card'
    case 'FAIL':
      return 'Import failed'
    default:
      return 'Import failed'
  }
}

export type ImportIntoRawOptions = {
  /** When GCI dentry m_time is 0, use this GC seconds-since-2000 (otherwise current time). */
  mTimeGcSeconds?: number
  /**
   * Normalize the dentry filename before writing. `none` leaves bytes as in the file.
   * Changing names can break some games if save data references the dentry string.
   */
  gciFilenameSanitize?: GciFilenameSanitizeStyle
}

/**
 * Import GCIs in order (caller should pass newest-first). Imports until the card runs out of
 * directory slots or blocks; skips duplicate titles; stops when no more saves fit.
 * Use for auto-batch builds so one oversized or duplicate file does not abort the whole card.
 */
export async function importGcisIntoMemcardGreedy(
  card: MemcardImage,
  gciPaths: string[],
  opts?: ImportIntoRawOptions,
): Promise<
  | { ok: true; importedPaths: string[]; warnings: string[] }
  | { ok: false; error: string }
> {
  if (gciPaths.length === 0) {
    return { ok: true, importedPaths: [], warnings: [] }
  }

  const resolved: ImportIntoRawOptions = {
    mTimeGcSeconds:
      opts?.mTimeGcSeconds !== undefined
        ? opts.mTimeGcSeconds
        : gcTimestampSecondsFromUnixMs(Date.now()),
    gciFilenameSanitize: opts?.gciFilenameSanitize,
  }

  const importedPaths: string[] = []
  const warnings: string[] = []

  for (const gciPath of gciPaths) {
    let gciBuf: Buffer
    try {
      gciBuf = await fs.readFile(gciPath)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      return { ok: false, error: `${path.basename(gciPath)}: ${msg}` }
    }

    const gci = parseGciFile(gciBuf)
    if (!gci.ok) {
      return { ok: false, error: `${path.basename(gciPath)}: ${gci.error}` }
    }

    const dentry = prepareDentryForImport(gci.value.dentry, resolved)
    const code = card.importSave(dentry, gci.value.blocks, resolved)
    if (code === 'SUCCESS') {
      importedPaths.push(gciPath)
      continue
    }
    if (code === 'OUTOFBLOCKS' || code === 'OUTOFDIRENTRIES') {
      warnings.push(
        `${path.basename(gciPath)}: ${resultMessage(code)} (card full — remaining files not added)`,
      )
      break
    }
    if (code === 'TITLEPRESENT') {
      warnings.push(`${path.basename(gciPath)}: ${resultMessage(code)} (skipped)`)
      continue
    }
    return { ok: false, error: `${path.basename(gciPath)}: ${resultMessage(code)}` }
  }

  if (importedPaths.length === 0) {
    const hint =
      warnings.length > 0
        ? warnings.join(' ')
        : 'No saves could be imported onto an empty card'
    return { ok: false, error: hint }
  }

  return { ok: true, importedPaths, warnings }
}

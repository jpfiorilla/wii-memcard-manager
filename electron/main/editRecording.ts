/**
 * Changes to one recording file: renaming it (inside the save, so TM:CE shows the new name, and the
 * file to match) and putting back one that was just deleted. Dates are kept, because Latest and the
 * order on the card go by them.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { decodeTmceExportHeader, renameTmceRecording, sanitizeTmceName } from './gcmemcard/tmceExportHeader'

export type TrashedRecording = { data: Buffer; atime: Date; mtime: Date }

const exists = (p: string) => fs.access(p).then(() => true, () => false)

async function freePath(dir: string, stem: string): Promise<string> {
  for (let i = 1; ; i++) {
    const candidate = path.join(dir, `${stem}${i === 1 ? '' : ` (${i})`}.gci`)
    if (!(await exists(candidate))) return candidate
  }
}

/** Written beside the target (hidden, so the folder watch skips it) and swapped in, so it's never half-written. */
async function writeKeepingDates(file: string, r: TrashedRecording) {
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.tmp`)
  try {
    await fs.writeFile(tmp, r.data)
    await fs.utimes(tmp, r.atime, r.mtime)
    await fs.rename(tmp, file)
  } catch (e) {
    await fs.unlink(tmp).catch(() => null)
    throw e
  }
}

export async function snapshotRecording(file: string): Promise<TrashedRecording> {
  const { atime, mtime } = await fs.stat(file)
  return { data: await fs.readFile(file), atime, mtime }
}

/** Returns where it went: the same path unless something else is there now. */
export async function restoreRecording(file: string, r: TrashedRecording): Promise<string> {
  const dest = (await exists(file)) ? await freePath(path.dirname(file), path.basename(file, path.extname(file))) : file
  await fs.mkdir(path.dirname(dest), { recursive: true })
  await writeKeepingDates(dest, r)
  return dest
}

/** "fox DL 1.14 - 2026.12.22" keeps its date: only the part that was the old name changes. */
export function renamedStem(stem: string, oldName: string, newName: string): string {
  if (!oldName || !stem.startsWith(oldName) || newName.startsWith('.')) return stem
  return newName + stem.slice(oldName.length)
}

export async function renameRecordingFile(file: string, rawName: string) {
  const name = sanitizeTmceName(rawName)
  if (!name) throw new Error('a name needs at least one letter or number')
  const snapshot = await snapshotRecording(file)
  const oldName = decodeTmceExportHeader(snapshot.data)?.name.trim() ?? ''
  const after = renameTmceRecording(snapshot.data, name)
  if (!after) throw new Error("it isn't a TM:CE savestate")
  await writeKeepingDates(file, { ...snapshot, data: after })

  const stem = path.basename(file, path.extname(file))
  const nextStem = renamedStem(stem, oldName, name)
  let dest = file
  if (nextStem !== stem) {
    const isCaseOnly = nextStem.toLowerCase() === stem.toLowerCase()
    dest = isCaseOnly ? path.join(path.dirname(file), `${nextStem}.gci`) : await freePath(path.dirname(file), nextStem)
    await fs.rename(file, dest)
  }
  return { path: dest, name, before: snapshot.data, after }
}

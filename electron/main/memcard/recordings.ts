/** Renaming and deleting scenarios. */
import path from 'node:path'
import { log } from '../log'
import { readUserSettings } from '../userSettings'
import { isPathInsideRoot } from '../sdTransfer'
import { renameRecordingFile } from '../editRecording'
import { forgetIndexed } from '../recordingLibrary'
import { carryMotion } from '../preview'
import { trashChanged } from '../trash/changed'
import { moveToTrash } from '../trash/store'
import { playlistsChanged } from './broadcast'
import { scheduleAutoBatch } from './build'

/** Only .gci files inside the recordings folder may be changed from the window. */
async function recordingIn(filePath: string): Promise<{ gciFolder: string; resolved: string }> {
  const { gciFolder } = await readUserSettings()
  const resolved = path.resolve(filePath)
  if (!gciFolder || !isPathInsideRoot(gciFolder, resolved) || path.extname(resolved).toLowerCase() !== '.gci') {
    throw new Error("it isn't in the scenarios folder")
  }
  return { gciFolder, resolved }
}

export async function renameRecording(
  filePath: string,
  rawName: string,
): Promise<{ ok: true; path: string; name: string } | { ok: false; error: string }> {
  try {
    const { gciFolder, resolved } = await recordingIn(filePath)
    const r = await renameRecordingFile(resolved, rawName)
    await carryMotion(r.before, r.after)
    await forgetIndexed(resolved)
    await forgetIndexed(r.path)
    log.info(`[recordings] renamed: ${resolved} -> ${r.path} ("${r.name}")`)
    playlistsChanged()
    scheduleAutoBatch(gciFolder)
    return { ok: true, path: r.path, name: r.name }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

/** Moves a scenario to the Trash and rebuilds the card without it. Resolves to what it's called in there. */
export async function trashRecording(filePath: string): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  try {
    const { gciFolder, resolved } = await recordingIn(filePath)
    const at = await moveToTrash(resolved)
    log.info(`[recordings] moved to the Trash: ${resolved}`)
    playlistsChanged()
    trashChanged()
    scheduleAutoBatch(gciFolder)
    return { ok: true, path: at }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

/** Renaming, deleting and putting back scenarios. */
import { shell } from 'electron'
import path from 'node:path'
import { log } from '../log'
import { readUserSettings } from '../userSettings'
import { isPathInsideRoot } from '../sdTransfer'
import { renameRecordingFile, restoreRecording, snapshotRecording, type TrashedRecording } from '../editRecording'
import { forgetIndexed } from '../recordingLibrary'
import { carryMotion } from '../preview'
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

/** What was deleted since the app started, so Undo doesn't have to find it in the Trash. */
const trashed = new Map<string, TrashedRecording>()

export async function putBackRecording(filePath: string): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  try {
    const { gciFolder, resolved } = await recordingIn(filePath)
    const snapshot = trashed.get(resolved)
    if (!snapshot) return { ok: false, error: "it's still in the Trash" }
    const restored = await restoreRecording(resolved, snapshot)
    trashed.delete(resolved)
    log.info(`[recordings] put back: ${restored}`)
    playlistsChanged()
    scheduleAutoBatch(gciFolder)
    return { ok: true, path: restored }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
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

/**
 * Moves a recording (.gci in the GCI folder) to the Trash, so it can still be put back from there,
 * then rebuilds the card without it. Only files inside the GCI folder are accepted.
 */
export async function trashRecording(filePath: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { gciFolder, resolved } = await recordingIn(filePath)
    const snapshot = await snapshotRecording(resolved)
    await shell.trashItem(resolved)
    trashed.set(resolved, snapshot)
    log.info(`[recordings] moved to Trash: ${resolved}`)
    playlistsChanged()
    scheduleAutoBatch(gciFolder)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

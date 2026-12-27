/**
 * Moves something from Scenarios to Clips or the other way, for when you pressed the wrong side of the D-pad. What comes out
 * is what the other button would have made. The original is kept, so converting it back is the real one again, and Undo is
 * the same as converting it back.
 */
import fs from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { ipcMain } from 'electron'
import type { Config } from './clipper/config'
import { makeSavestates } from './clipper/savestates'
import { readOpponents } from './clipper/scenarioPlayers'
import { readTurns, saveTurns } from './chat/store'
import { turnsFrom } from './chat/trimmed'
import { changed as clipsChanged } from './clips'
import { asRecording, clipIdOf, momentIn } from './clips/ids'
import { idOf, makeClipAt } from './clips/make'
import { addClip, clipBefore, clipWith, editClip, originalFile, setDeleted, type Clip } from './clips/store'
import { renameRecordingFile, restoreRecording, snapshotRecording } from './editRecording'
import { filenameString } from './gcmemcard/dentry'
import { parseGciFile } from './gcmemcard/gci'
import { decodeTmceExportHeader, sanitizeTmceName } from './gcmemcard/tmceExportHeader'
import { readLibrary } from './memcard'
import { playlistsChanged } from './memcard/broadcast'
import { scheduleAutoBatch } from './memcard/build'
import { carryMotion, hasMotion, readScenarioFile, replaysFor } from './preview'
import { motionFromFrames, readReplayFrames } from './preview/motion'
import { readSavestate } from './preview/readSavestate'
import { track } from './usage'
import { readUserSettings } from './userSettings'

export type Converted = { done: { path: string; name: string }[]; error?: string }

const recordingAt = async (gciPath: string) => (await readLibrary())?.recordings.find((r) => r.path === gciPath)

/** The chat goes along. The old one stays where it was, for when it's converted back. */
async function carryChat(from: string, to: string, by: number) {
  const turns = await readTurns(from)
  if (turns.length || (await readTurns(to)).length) await saveTurns(to, turnsFrom(turns, by))
}

async function toClip(gciPath: string, config: Config | null): Promise<Clip> {
  const recording = await recordingAt(gciPath)
  const file = recording && (await readScenarioFile(gciPath))
  if (!recording || !file) throw new Error("it can't be read")
  const { save } = file
  const press = save.frame + save.length
  let clip = await clipBefore(recording.id)
  if (clip) await setDeleted([clip.id], false)
  else {
    for (const replay of config ? await replaysFor(recording.id, gciPath) : []) {
      if (!motionFromFrames(readReplayFrames(replay), save)) continue
      clip = (await makeClipAt(replay, config!, press, save.frame)) ?? undefined
      if (clip) break
    }
  }
  if (!clip) {
    // The replay is gone, so it's only as long as the scenario was.
    if (!file.motion) throw new Error('it has no replay')
    clip = {
      id: idOf('scenario', recording.id),
      name: recording.name,
      replay: '',
      from: save.frame,
      to: save.frame + file.motion.frames.length - 1,
      press,
      at: momentIn(recording.id, press) ?? recording.mtimeMs,
      opponent: save.cpu[0].ckind,
      opponentCostume: file.cpuCostume,
    }
    await addClip(clip, {
      base: { stage: save.stage, hmn: save.hmn[0].ckind, cpu: save.cpu[0].ckind, hmnCostume: file.hmnCostume, cpuCostume: file.cpuCostume },
      motion: file.motion,
      inputs: file.inputs ?? { hmn: [], cpu: [] },
    })
  }
  const { data, atime, mtime } = await snapshotRecording(gciPath)
  await fs.writeFile(originalFile(clip.id), data)
  const against = readOpponents()(recording.id)
  await editClip(clip.id, { name: recording.name, was: { path: gciPath, atime: +atime, mtime: +mtime, ...(clip.trim && { trim: clip.trim }) }, became: undefined, ...(against && { against }) })
  await carryChat(recording.id, asRecording(clip).id, save.frame - clip.from)
  // Only now that there's a copy.
  await fs.unlink(gciPath)
  return (await clipWith(clip.id))!
}

const isSame = (a: Clip['trim'], b: Clip['trim']) => a?.from === b?.from && a?.to === b?.to

/** Its file as it was, unless it's been trimmed differently since. */
async function original({ id, was, trim }: Clip): Promise<string | null> {
  if (!was || !isSame(was.trim, trim) || !existsSync(originalFile(id))) return null
  return restoreRecording(was.path, { data: await fs.readFile(originalFile(id)), atime: new Date(was.atime), mtime: new Date(was.mtime) })
}

async function toScenario(clip: Clip, gciFolder: string, config: Config | null): Promise<string> {
  let file = await original(clip)
  if (!file) {
    if (!config) throw new Error("Auto-Improover isn't set up")
    if (!existsSync(clip.replay)) throw new Error('its replay is gone')
    const { from, trim, press } = clip
    // Trimmed, it's what you left of it. Otherwise it's what D-pad down would have made.
    const span = trim ? { at: from + trim.to - 1, frames: trim.to - trim.from - 1 } : { at: press, frames: config.savestates.frames }
    const { results, skipped } = await makeSavestates(clip.replay, gciFolder, config, { ...span, named: press })
    file = results.find((r) => r.file)?.file ?? null
    if (!file) throw new Error(results.find((r) => r.error)?.error ?? skipped ?? 'nothing came out')
  }
  const gci = await fs.readFile(file)
  const parsed = parseGciFile(gci)
  const save = readSavestate(gci)
  if (!parsed.ok || !save) throw new Error("it can't be read")
  const id = filenameString(parsed.value.dentry)
  const name = sanitizeTmceName(clip.name)
  if (name && name !== decodeTmceExportHeader(gci)?.name.trim()) {
    const renamed = await renameRecordingFile(file, name)
    await carryMotion(renamed.before, renamed.after)
    file = renamed.path
  }
  await carryChat(asRecording(clip).id, id, clip.from - save.frame)
  await editClip(clip.id, { became: id })
  await setDeleted([clip.id], true)
  return file
}

/** Why each of them can't be converted, or null when it can. */
async function whyNot(paths: string[], config: Config | null): Promise<(string | null)[]> {
  const { gciFolder } = await readUserSettings()
  return Promise.all(
    paths.map(async (p) => {
      const id = clipIdOf(p)
      if (id) {
        const clip = await clipWith(id)
        if (!gciFolder) return 'Pick a scenarios folder first'
        if (clip?.was && isSame(clip.was.trim, clip.trim)) return null
        return !clip || !existsSync(clip.replay) ? 'Its replay is gone' : config ? null : "Auto-Improover isn't set up"
      }
      const recording = await recordingAt(p)
      if (!recording) return "It isn't in the scenarios folder"
      return (await clipBefore(recording.id)) || (await hasMotion(p)) || (config && (await replaysFor(recording.id, p)).length) ? null : 'It has no replay'
    }),
  )
}

async function convert(paths: string[], to: 'clips' | 'scenarios', config: Config | null): Promise<Converted> {
  const { gciFolder } = await readUserSettings()
  if (!gciFolder) return { done: [], error: 'Pick a scenarios folder first' }
  const done: Converted['done'] = []
  let error: string | undefined
  for (const p of paths) {
    try {
      if (to === 'clips') {
        const clip = asRecording(await toClip(p, config))
        done.push({ path: clip.path, name: clip.name })
      } else {
        const clip = await clipWith(clipIdOf(p) ?? '')
        if (!clip) throw new Error("it isn't here any more")
        done.push({ path: await toScenario(clip, gciFolder, config), name: clip.name })
      }
    } catch (e) {
      console.warn(`[convert] ${path.basename(p)}`, e)
      error ??= e instanceof Error ? e.message : String(e)
    }
  }
  if (done.length) {
    track('flow', to === 'clips' ? 'Converted to clips' : 'Converted to scenarios', `${done.length}`)
    clipsChanged()
    playlistsChanged()
    // The watch isn't always told about files in a synced folder.
    scheduleAutoBatch(gciFolder)
  }
  return { done, ...(error && { error }) }
}

/** One at a time, so nothing is converted twice at once. */
let last: Promise<unknown> = Promise.resolve()

export function registerConvertIpc(getConfig: () => Config | null) {
  ipcMain.handle('convert:whyNot', (_e, paths: string[]) => whyNot(paths, getConfig()))
  ipcMain.handle('convert:to', (_e, paths: string[], to: 'clips' | 'scenarios') => {
    const mine = last.then(() => convert(paths, to, getConfig()))
    last = mine.catch(() => null)
    return mine
  })
}

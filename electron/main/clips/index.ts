/**
 * Clips: press D-pad right in a game, and what just happened is kept. They play in the window like scenarios do.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { BrowserWindow, ipcMain } from 'electron'
import type { Config } from '../clipper/config'
import { makeSavestates } from '../clipper/savestates'
import { listReplays } from '../clipper/watcher'
import { playlistsChanged } from '../memcard/broadcast'
import { scheduleAutoBatch } from '../memcard/build'
import { artStore } from '../preview'
import { track } from '../usage'
import { readUserSettings } from '../userSettings'
import { asRecording, clipIdOf } from './ids'
import { makeClips, makePunishes } from './make'
import { clipWith, dropDeleted, dropPunishes, hasEnoughPunishes, readClipMotion, readClips, renameClip, setDeleted, setTrim, wasLookedAt, wasPunished, type Clip } from './store'

export function changed() {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send('clips:changed')
}

/** One replay at a time, so the same one is never looked through twice at once. */
let last: Promise<unknown> = Promise.resolve()

/** Clips of the punishes you missed, without pressing anything. Paused: they buried the clips you kept yourself. */
const FINDS_PUNISHES = false

type Look = { wasDone: (replay: string, size: number) => Promise<boolean>; make: (replay: string, config: Config) => Promise<Clip[]>; done: string }
const CLIPS: Look = { wasDone: wasLookedAt, make: makeClips, done: 'D-pad right clips made' }
const PUNISHES: Look = { wasDone: wasPunished, make: (replay, config) => makePunishes(replay, config, artStore()), done: 'Missed punishes found' }

/** Never throws. */
function lookFor({ wasDone, make, done }: Look, replay: string, config: Config): Promise<Clip[]> {
  const mine = last.then(async () => {
    try {
      const { size } = await fs.stat(replay)
      if (await wasDone(replay, size)) return []
      const made = await make(replay, config)
      if (made.length) {
        track('flow', done, `${made.length}`)
        console.log(`[clips] ${made.map((c) => c.name).join(', ')} from ${path.basename(replay)}`)
        changed()
      }
      return made
    } catch (e) {
      console.warn(`[clips] ${path.basename(replay)}: ${e instanceof Error ? e.message : String(e)}`)
      return []
    }
  })
  last = mine
  return mine
}

/** The clips you kept in a finished game. */
export const clipsFrom = (replay: string, config: Config) => lookFor(CLIPS, replay, config)
/** What you could have punished in it. */
export const punishesFrom = async (replay: string, config: Config) => (FINDS_PUNISHES ? lookFor(PUNISHES, replay, config) : [])

/** Going through a whole game holds up the window for a moment, so there's room to breathe between two. */
const BETWEEN_MS = 1500

/** Games from before there were clips, or played while the app was closed. */
export async function catchUp(config: Config) {
  await dropDeleted()
  const settledBefore = Date.now() - config.stalledSeconds * 1000
  const settled: { replay: string; size: number }[] = []
  // Newest first, since those are the ones you'd look for.
  for (const replay of listReplays(config.watchDir).reverse()) {
    const st = await fs.stat(replay).catch(() => null)
    if (!st || st.mtimeMs >= settledBefore) continue
    settled.push({ replay, size: st.size })
    await clipsFrom(replay, config)
  }
  if (!FINDS_PUNISHES) return
  for (const { replay, size } of settled) {
    if (await hasEnoughPunishes()) return
    if (await wasPunished(replay, size)) continue
    await new Promise((resolve) => setTimeout(resolve, BETWEEN_MS))
    await punishesFrom(replay, config)
  }
}

/** A scenario starts this long before the hit on shield, and goes on this long after they could act again. */
const LEAD = 120
const TAIL = 60

/** Makes scenarios of missed punishes, which the folder watch puts on the card. */
async function toCard(paths: string[], config: Config | null): Promise<{ made: number; error?: string }> {
  const { gciFolder } = await readUserSettings()
  if (!config) return { made: 0, error: 'Auto-Improover is not set up' }
  if (!gciFolder) return { made: 0, error: 'Pick a scenarios folder first' }
  let made = 0
  let error: string | undefined
  for (const id of idsIn(paths)) {
    const clip = await clipWith(id)
    if (!clip?.punish) continue
    const { hit, until } = clip.punish
    try {
      await fs.access(clip.replay).catch(() => Promise.reject(new Error('The replay is gone')))
      const { results, skipped } = await makeSavestates(clip.replay, gciFolder, config, { at: Math.min(until + TAIL, clip.to), frames: until + TAIL - (hit - LEAD), named: clip.press })
      made += results.filter((r) => r.file).length
      error ??= results.find((r) => r.error)?.error ?? skipped
    } catch (e) {
      error ??= e instanceof Error ? e.message : String(e)
    }
  }
  if (made) {
    track('flow', 'Missed punishes put on the card', `${made}`)
    // The watch isn't always told about files in a synced folder.
    scheduleAutoBatch(gciFolder)
    playlistsChanged()
  }
  return { made, ...(error && { error }) }
}

const idsIn = (paths: string[]) => paths.flatMap((p) => clipIdOf(p) ?? [])

export function registerClipsIpc(getConfig: () => Config | null) {
  const ready = FINDS_PUNISHES ? null : dropPunishes()
  ipcMain.handle('clips:list', async () => {
    await ready
    return (await readClips()).map(asRecording)
  })
  ipcMain.handle('clips:rename', (_e, at: string, name: string) => renameClip(clipIdOf(at) ?? '', String(name).trim()).then(changed))
  ipcMain.handle('clips:delete', (_e, paths: string[]) => setDeleted(idsIn(paths), true).then(changed))
  ipcMain.handle('clips:trim', async (_e, at: string, trim: { from: number; to: number } | null) => {
    const id = clipIdOf(at) ?? ''
    const count = (await readClipMotion(id, true)).motion.frames.length
    const isAll = !trim || (trim.from <= 0 && trim.to >= count)
    if (trim && !isAll && !(trim.from >= 0 && trim.to <= count && trim.to - trim.from > 1)) return
    track('flow', isAll ? 'Clip put back whole' : 'Clip trimmed')
    await setTrim(id, isAll ? null : { from: trim.from, to: trim.to })
    changed()
  })
  ipcMain.handle('clips:toCard', (_e, paths: string[]) => toCard(paths, getConfig()))
  ipcMain.handle('clips:restore', (_e, paths: string[]) => setDeleted(idsIn(paths), false).then(changed))
}

/**
 * "Make savestates from replays": run the D-pad-down savestate step over a folder of old .slp
 * replays, the same as if each game had just finished on the Wii. New .gci files go into the GCI
 * folder, where the folder watch puts them on the card. Replays already done are skipped (see
 * replayBatch.ts), so pointing it at ~/Slippi/Spectate again only picks up what's new.
 */
import fs from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow, ipcMain } from 'electron'
import { readUserSettings } from '../userSettings'
import { track } from '../usage'
import { listReplays } from './watcher'
import { makeSavestates, readLedger } from './savestates'
import { planBatch } from './replayBatch'
import type { Config } from './config'

export type BatchScan = {
  folder: string
  total: number
  done: number
  todo: number
  /** Why it can't run (no GCI folder, no connect code); null when ready. */
  blocker: string | null
}

export type BatchProgress = {
  running: boolean
  folder: string
  games: number
  processed: number
  current: string | null
  made: { name: string; game: string }[]
  /** Presses that couldn't become savestates (e.g. mid special move), and games that failed. */
  skipped: { game: string; frame?: number; error: string }[]
  gamesWithPresses: number
  cancelled: boolean
}

const stateFile = () => path.join(app.getPath('userData'), 'savestate-batch.json')

function lastFolder(config: Config | null): string {
  try {
    const f = (JSON.parse(fs.readFileSync(stateFile(), 'utf8')) as { folder?: string }).folder
    if (f && fs.existsSync(f)) return f
  } catch {
    /* first run */
  }
  return config?.watchDir ?? path.join(app.getPath('home'), 'Slippi')
}

function rememberFolder(folder: string) {
  try {
    fs.writeFileSync(stateFile(), JSON.stringify({ folder }))
  } catch {
    /* only a convenience */
  }
}

/** Every .gci file name under the GCI folder, subfolders and archive included. */
function gciNames(gciFolder: string): string[] {
  try {
    return fs
      .readdirSync(gciFolder, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && e.name.toLowerCase().endsWith('.gci'))
      .map((e) => e.name)
  } catch {
    return []
  }
}

async function plan(folder: string, redo: boolean, config: Config | null) {
  const { gciFolder } = await readUserSettings()
  let blocker: string | null = null
  if (!config) blocker = 'Clip settings could not be read (menu bar → Edit Clip Settings…).'
  else if (!config.me.connectCodes.filter(Boolean).length)
    blocker = 'Add your connect code to me.connectCodes in clip settings (menu bar → Edit Clip Settings…) so the app knows which player is you.'
  else if (!gciFolder) blocker = 'Choose your recordings folder first.'
  // A game still being written (or just finished) is the live pipeline's to handle.
  const settledBefore = Date.now() - (config?.stalledSeconds ?? 120) * 1000
  const replays = listReplays(folder).flatMap((p) => {
    try {
      const st = fs.statSync(p)
      return st.mtimeMs < settledBefore ? [{ path: p, size: st.size }] : []
    } catch {
      return []
    }
  })
  return { gciFolder, blocker, ...planBatch(replays, readLedger(), gciFolder ? gciNames(gciFolder) : [], redo) }
}

let progress: BatchProgress | null = null
let cancelRequested = false

function emit() {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send('savestates:progress', progress)
}

async function run(folder: string, redo: boolean, config: Config, p: { gciFolder: string; todo: string[] }) {
  rememberFolder(folder)
  cancelRequested = false
  progress = {
    running: true,
    folder,
    games: p.todo.length,
    processed: 0,
    current: null,
    made: [],
    skipped: [],
    gamesWithPresses: 0,
    cancelled: false,
  }
  emit()
  track('flow', 'Savestates from replays: run', `${p.todo.length} games${redo ? ', redo' : ''}`)
  console.log(`[savestates] making savestates for ${p.todo.length} replay(s) in ${folder}`)
  for (const replay of p.todo) {
    if (cancelRequested) {
      progress.cancelled = true
      break
    }
    const game = path.basename(replay, '.slp')
    progress.current = game
    emit()
    try {
      const results = await makeSavestates(replay, p.gciFolder, config)
      if (results.length) progress.gamesWithPresses++
      for (const r of results) {
        if (r.file && r.name) progress.made.push({ name: r.name, game })
        else progress.skipped.push({ game, frame: r.frame - 123, error: r.error ?? 'unknown error' })
      }
    } catch (e) {
      progress.skipped.push({ game, error: e instanceof Error ? e.message : String(e) })
    }
    progress.processed++
    emit()
  }
  progress.running = false
  progress.current = null
  emit()
  track('flow', 'Savestates from replays: made', `${progress.made.length} from ${progress.gamesWithPresses} games`)
  console.log(`[savestates] done: ${progress.made.length} made, ${progress.skipped.length} skipped`)
}

export function registerBatchSavestatesIpc(getConfig: () => Config | null) {
  ipcMain.handle('savestates:defaultFolder', () => lastFolder(getConfig()))
  ipcMain.handle('savestates:scan', async (_e, folder: string, redo: boolean): Promise<BatchScan> => {
    const p = await plan(folder, Boolean(redo), getConfig())
    return { folder, total: p.total, done: p.done, todo: p.todo.length, blocker: p.blocker }
  })
  ipcMain.handle('savestates:run', async (_e, folder: string, redo: boolean) => {
    if (progress?.running) return { ok: false, error: 'Already making savestates.' }
    const config = getConfig()
    const p = await plan(folder, Boolean(redo), config)
    if (p.blocker || !config || !p.gciFolder) return { ok: false, error: p.blocker ?? 'Choose your recordings folder first.' }
    if (!p.todo.length) return { ok: false, error: 'No new replays in that folder.' }
    // Runs in the background; the window follows along through savestates:progress.
    run(folder, Boolean(redo), config, { gciFolder: p.gciFolder, todo: p.todo }).catch((e) => {
      const error = e instanceof Error ? e.message : String(e)
      console.error(`[savestates] batch failed: ${error}`)
      if (progress) {
        progress.running = false
        emit()
      }
    })
    return { ok: true }
  })
  ipcMain.handle('savestates:cancel', () => {
    cancelRequested = true
  })
  ipcMain.handle('savestates:getProgress', () => progress)
}

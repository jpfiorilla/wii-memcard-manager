/**
 * "Savestates from replays": run the Auto-Improover savestate step over replays you already have,
 * the same as if each game had just finished on the Wii. The app remembers a base replays folder;
 * you pick a subfolder under it (a tournament, a set) and whether to include its subfolders.
 * New .gci files go into the GCI folder, where the folder watch puts them on the card. Replays
 * already done are skipped (see replayBatch.ts).
 */
import { during } from '../activity'
import { clipsFrom } from '../clips'
import fs from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow, ipcMain } from 'electron'
import { readUserSettings } from '../userSettings'
import { track } from '../usage'
import { readLedger } from './ledger'
import { knownTags, learnTagsFrom, tagFolders } from './scenarioPlayers'
import { makeSavestates } from './savestates'
import { planBatch } from './replayBatch'
import type { Config } from './config'

export type BatchSetup = { base: string; sub: string; includeSubfolders: boolean }
/** `tag`: yours in brackets, kept in clipper.json. */
export type BatchSetupWithTag = BatchSetup & { tag: string }

export type FolderNode = {
  /** Path relative to the base folder; '' is the base itself. */
  rel: string
  name: string
  depth: number
  /** Replays directly in this folder, and in it plus every subfolder. */
  direct: number
  total: number
}

export type BatchRequest = BatchSetup & { redo: boolean }

export type BatchScan = {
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
  /** Games with no savestates because they weren't yours, or it couldn't tell which player was you. */
  notYours: { game: string; reason: string }[]
  cancelled: boolean
}

const MAX_TREE_DEPTH = 4
const stateFile = () => path.join(app.getPath('userData'), 'savestate-batch.json')
const isSkippedDir = (name: string) => name.startsWith('.')
const isReplay = (name: string) => name.toLowerCase().endsWith('.slp') && !name.startsWith('.')

function subdirs(dir: string): string[] {
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !isSkippedDir(e.name))
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  } catch {
    return []
  }
}

/** The mirror folder, or its one console-nickname folder when that's all it holds. */
function defaultBase(config: Config | null): string {
  const watchDir = config?.watchDir ?? path.join(app.getPath('home'), 'Slippi', 'Spectate')
  const inside = subdirs(watchDir)
  return inside.length === 1 ? path.join(watchDir, inside[0]) : watchDir
}

function readSetup(config: Config | null): BatchSetup {
  try {
    const saved = JSON.parse(fs.readFileSync(stateFile(), 'utf8')) as Partial<BatchSetup>
    if (saved.base && fs.existsSync(saved.base)) {
      const sub = saved.sub && fs.existsSync(path.join(saved.base, saved.sub)) ? saved.sub : ''
      return { base: saved.base, sub, includeSubfolders: saved.includeSubfolders ?? true }
    }
  } catch {
    /* first run */
  }
  return { base: defaultBase(config), sub: '', includeSubfolders: true }
}

function writeSetup(setup: BatchSetup) {
  try {
    fs.writeFileSync(stateFile(), JSON.stringify(setup))
  } catch (e) {
    console.warn('[savestates] could not save savestate-batch.json', e)
  }
}

function countReplays(dir: string): number {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && isReplay(e.name)).length
  } catch {
    return 0
  }
}

/** The base folder and its subfolders, depth first, each with how many replays it holds. */
function folderTree(base: string): FolderNode[] {
  const out: FolderNode[] = []
  const walk = (dir: string, rel: string, depth: number): number => {
    const direct = countReplays(dir)
    const node: FolderNode = { rel, name: rel ? path.basename(rel) : path.basename(base), depth, direct, total: direct }
    out.push(node)
    if (depth < MAX_TREE_DEPTH) {
      for (const name of subdirs(dir)) node.total += walk(path.join(dir, name), path.join(rel, name), depth + 1)
    }
    return node.total
  }
  walk(base, '', 0)
  return out
}

function listReplays(dir: string, includeSubfolders: boolean): string[] {
  try {
    return fs
      .readdirSync(dir, { recursive: includeSubfolders, withFileTypes: true })
      .filter((e) => e.isFile() && isReplay(e.name))
      .map((e) => path.join(e.parentPath, e.name))
  } catch {
    return []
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

function blockerFor(config: Config | null, gciFolder: string | null): string | null {
  if (!config) return 'Clip settings could not be read (menu bar → Edit Clip Settings…).'
  if (!gciFolder) return 'Choose your scenarios folder first.'
  return null
}

async function plan(req: BatchRequest, config: Config | null) {
  const { gciFolder } = await readUserSettings()
  const folder = path.join(req.base, req.sub)
  const settledBefore = Date.now() - (config?.stalledSeconds ?? 120) * 1000
  const replays = listReplays(folder, req.includeSubfolders).flatMap((p) => {
    try {
      const st = fs.statSync(p)
      return st.mtimeMs < settledBefore ? [{ path: p, size: st.size }] : []
    } catch {
      return []
    }
  })
  const batch = planBatch(replays, readLedger(), gciFolder ? gciNames(gciFolder) : [], req.redo)
  return { folder, gciFolder, blocker: blockerFor(config, gciFolder), ...batch }
}

let progress: BatchProgress | null = null
let isCancelRequested = false

function emit() {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send('savestates:progress', progress)
}

type RunParams = { folder: string; gciFolder: string; todo: string[]; config: Config; redo: boolean }

async function run({ folder, gciFolder, todo, config, redo }: RunParams) {
  isCancelRequested = false
  const state: BatchProgress = {
    running: true,
    folder,
    games: todo.length,
    processed: 0,
    current: null,
    made: [],
    skipped: [],
    gamesWithPresses: 0,
    notYours: [],
    cancelled: false,
  }
  progress = state
  emit()
  track('flow', 'Savestates from replays: run', `${todo.length} games${redo ? ', redo' : ''}`)
  console.log(`[savestates] making savestates for ${todo.length} replay(s) in ${folder}`)
  for (const replay of todo) {
    if (isCancelRequested) {
      state.cancelled = true
      break
    }
    const game = path.basename(replay, '.slp')
    state.current = game
    emit()
    try {
      const { results, skipped } = await makeSavestates(replay, gciFolder, config)
      await clipsFrom(replay, config)
      if (skipped === 'you are not in this game' || skipped === "couldn't tell which player is you") state.notYours.push({ game, reason: skipped })
      if (results.length) state.gamesWithPresses++
      for (const r of results) {
        if (r.file && r.name) state.made.push({ name: r.name, game })
        else state.skipped.push({ game, frame: r.frame - 123, error: r.error ?? 'unknown error' })
      }
    } catch (e) {
      state.skipped.push({ game, error: e instanceof Error ? e.message : String(e) })
    }
    state.processed++
    emit()
  }
  state.running = false
  state.current = null
  emit()
  track('flow', 'Savestates from replays: made', `${state.made.length} from ${state.gamesWithPresses} games`)
  console.log(`[savestates] done: ${state.made.length} made, ${state.skipped.length} skipped`)
}

export function registerBatchSavestatesIpc(getConfig: () => Config | null, setTag: (tag: string) => void) {
  const withTag = (s: BatchSetup): BatchSetupWithTag => ({ ...s, tag: getConfig()?.me.tag ?? '' })
  ipcMain.handle('savestates:getSetup', () => withTag(readSetup(getConfig())))
  ipcMain.handle('savestates:knownTags', () => knownTags(readSetup(getConfig()).base))
  ipcMain.handle('savestates:tagFolders', () => tagFolders())
  ipcMain.handle('savestates:learnTags', (_e, folder: string) => during('Looking for tags in your replays', () => learnTagsFrom(folder)))
  // So they're known before anyone asks.
  void knownTags(readSetup(getConfig()).base)
  ipcMain.handle('savestates:setTag', (_e, tag: string) => setTag(String(tag).trim()))
  ipcMain.handle('savestates:setBase', (_e, base: string): BatchSetupWithTag => {
    const setup = { ...readSetup(getConfig()), base, sub: '' }
    writeSetup(setup)
    void learnTagsFrom(base)
    return withTag(setup)
  })
  ipcMain.handle('savestates:tree', (_e, base: string) => folderTree(base))
  ipcMain.handle('savestates:scan', async (_e, req: BatchRequest): Promise<BatchScan> => {
    const p = await plan(req, getConfig())
    return { total: p.total, done: p.done, todo: p.todo.length, blocker: p.blocker }
  })
  ipcMain.handle('savestates:run', async (_e, req: BatchRequest) => {
    if (progress?.running) return { ok: false, error: 'Already making scenarios.' }
    const config = getConfig()
    const p = await plan(req, config)
    if (p.blocker || !config || !p.gciFolder) return { ok: false, error: p.blocker ?? 'Choose your scenarios folder first.' }
    if (!p.todo.length) return { ok: false, error: 'No new replays in that folder.' }
    writeSetup({ base: req.base, sub: req.sub, includeSubfolders: req.includeSubfolders })
    const params: RunParams = { folder: p.folder, gciFolder: p.gciFolder, todo: p.todo, config, redo: req.redo }
    during('Making scenarios from your replays', () => run(params)).catch((e) => {
      console.error(`[savestates] batch failed: ${e instanceof Error ? e.message : String(e)}`)
      if (progress) {
        progress.running = false
        emit()
      }
    })
    return { ok: true }
  })
  ipcMain.handle('savestates:cancel', () => {
    isCancelRequested = true
  })
  ipcMain.handle('savestates:getProgress', () => progress)
}

import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { readOpponents, setOpponentTag } from './clipper/scenarioPlayers'
import type { PlayerNames } from './clipper/whoPlayed'
import { log } from './log'
import { beginActivity, during } from './activity'
import fs from 'node:fs/promises'
import path from 'node:path'
import chokidar, { type FSWatcher } from 'chokidar'
import {
  describeGciDentry,
  importGciIntoRaw,
  importGcisIntoRaw,
  parseGciFile,
  scanGciFolderAgainstRaw,
  syncFolderSelectionToRaw,
} from './gcmemcard'
import { BUILD_GAMES, CARD_SIZE_MB, batchStep, resolveStagingDir, runGciBatchBuild } from './gciBatchPipeline'
import { captureHeadersFromSavesDir, patchCardFile } from './cardHeaders'
import { pointTmSyncAtThisMac } from './tmSyncConfig'
import { syncTmSyncOnCard } from './tmSyncInstall'
import { mergeUserSettings, readUserSettings, type MemcardUserSettings } from './userSettings'
import { track } from './usage'
import { peekPendingSdAll, removePendingByLocalPath } from './pendingSdQueue'
import { showMemcardNotification } from './notifications'
import { copyLocalRawToSdSaves, isPathInsideRoot } from './sdTransfer'
import { startVolumeWatcherMacos, stopVolumeWatcher } from './volumeWatcher'
import { getWiiSyncStatus, onCardDelivered, reconfigureWiiSync } from './wiiSync'
import { renameRecordingFile, restoreRecording, snapshotRecording, type TrashedRecording } from './editRecording'
import { EventEmitter } from 'node:events'
import { randomUUID } from 'node:crypto'
import { forgetIndexed, scanLibrary } from './recordingLibrary'
import { carryMotion } from './preview'
import { applyWiiCardDirectory, rememberDeliveredCard } from './deletedOnWii'
import { etagFor } from './wiiSyncServer'
import { setAfterWiiDeletions } from './wiiSync'
import {
  DEFAULT_PLAYLIST,
  playlistName,
  playlistShuffles,
  resolvePlaylistId,
  sanitizeCustomPlaylist,
  selectRecordings,
  summarizePlaylists,
  withScenarios,
  type CustomPlaylist,
  type PlaylistSummary,
} from './playlists'
import { ckindName } from './gcmemcard/tmceExportHeader'

export type MemcardFolderEvent = {
  rootDir: string
  eventKind: string
  filePath: string
}

const watchers = new Map<string, FSWatcher>()
const folderUiTimers = new Map<string, ReturnType<typeof setTimeout>>()
const batchBuildTimers = new Map<string, ReturnType<typeof setTimeout>>()
const FOLDER_UI_DEBOUNCE_MS = 400

let batchBuildRunning = false
/** When a folder event fires while a batch is in progress, we coalesce into one rerun after it finishes. */
const pendingBatchRoots = new Set<string>()

/** Renderer events that are worth keeping in the log file (everything except UI chatter). */
const LOGGED_CHANNELS = /batch-built|batch-build-error|sd-transfer|wii-sync-(request|delivered)/

function broadcast(channel: string, payload: unknown) {
  const quiet =
    channel === 'memcard:batch-built' &&
    (payload as { outputs?: unknown[]; errors?: unknown[] })?.outputs?.length === 0 &&
    (payload as { errors?: unknown[] })?.errors?.length === 0
  if (LOGGED_CHANNELS.test(channel) && !quiet) {
    const isError = /error/.test(channel)
    ;(isError ? log.warn : log.info)(`[${channel.replace('memcard:', '')}]`, payload)
    track('flow', channel.replace('memcard:', ''))
  }
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send(channel, payload)
  }
}

function debouncedEmitFolder(rootDir: string, payload: MemcardFolderEvent) {
  const prev = folderUiTimers.get(rootDir)
  if (prev) clearTimeout(prev)
  folderUiTimers.set(
    rootDir,
    setTimeout(() => {
      folderUiTimers.delete(rootDir)
      broadcast('memcard:folder-changed', payload)
    }, FOLDER_UI_DEBOUNCE_MS),
  )
}

let loggedAutoBatchSkip = false
/** Folders with a change the card doesn't have yet: busy from the change until the card is built. */
const endWaiting = new Map<string, () => void>()

function scheduleAutoBatch(rootDir: string, { isRecheck = false } = {}) {
  void (async () => {
    const s = await readUserSettings()
    if (!s.autoBuildRaw || s.gciFolder !== rootDir) {
      if (!loggedAutoBatchSkip) {
        loggedAutoBatchSkip = true
        log.warn(`[batch] not building: autoBuildRaw=${s.autoBuildRaw}, watched=${rootDir}, settings folder=${s.gciFolder}`)
      }
      return
    }
    const prev = batchBuildTimers.get(rootDir)
    if (prev) clearTimeout(prev)
    const ms = Math.max(500, s.gciBatchDebounceMs)
    if (!isRecheck && !endWaiting.has(rootDir)) endWaiting.set(rootDir, beginActivity('Updating the card with your changes'))
    batchBuildTimers.set(
      rootDir,
      setTimeout(() => {
        batchBuildTimers.delete(rootDir)
        const end = endWaiting.get(rootDir)
        endWaiting.delete(rootDir)
        void runBatchAndNotify(rootDir).finally(() => end?.())
      }, ms),
    )
  })()
}

async function runBatchAndNotify(rootDir: string) {
  if (batchBuildRunning) {
    pendingBatchRoots.add(rootDir)
    return
  }
  const s = await readUserSettings()
  if (s.gciFolder !== rootDir || !s.autoBuildRaw) return

  batchBuildRunning = true
  const endActivity = beginActivity('Building the card from your playlist')
  const startedAt = Date.now()
  const watchdog = setInterval(() => {
    log.warn(`[batch] still running after ${Math.round((Date.now() - startedAt) / 1000)} s; current step: ${batchStep}`)
  }, 60_000)
  try {
    const r = await runGciBatchBuild(s)
    if (r.ok && r.organized?.length) {
      log.info(`[organize] moved ${r.organized.length} older recordings:`)
      track('flow', 'auto-organize recordings', `${r.organized.length} moved`)
      for (const m of r.organized) log.info(`  ${path.basename(m.from)} -> ${m.opponent}/`)
    }
    if (!r.ok) {
      broadcast('memcard:batch-build-error', { error: r.error })
      return
    }
    broadcast('memcard:batch-built', { outputs: r.outputs, errors: r.errors })
    if (r.outputs.length || r.organized?.length) playlistsChanged()
    await processPendingSdOnAllVolumes({ notifyEachCopy: false })
    await notifyAfterBatchPipelineMacos(r.outputs, r.errors)
  } catch (e) {
    log.error('[batch] build failed', e)
  } finally {
    clearInterval(watchdog)
    endActivity()
    batchBuildRunning = false
    const hadPending = pendingBatchRoots.size > 0
    pendingBatchRoots.clear()
    if (hadPending) {
      const latest = await readUserSettings()
      if (latest.gciFolder && latest.autoBuildRaw) {
        await runBatchAndNotify(latest.gciFolder)
      }
    }
  }
}

async function processSdTransfersForSavesDir(
  savesDir: string,
  s: MemcardUserSettings,
  opts?: { notifyEachCopy?: boolean; mountPath?: string },
) {
  if (!s.autoCopyToSd) return
  const notifyEachCopy = opts?.notifyEachCopy !== false

  const items = await peekPendingSdAll()
  if (items.length === 0) return

  for (const item of items) {
    try {
      await fs.access(item.localPath)
    } catch {
      await removePendingByLocalPath(item.localPath)
      broadcast('memcard:sd-transfer-error', {
        error: 'Staging file missing; removed from queue',
        localPath: item.localPath,
      })
      continue
    }

    if (s.confirmBeforeSdCopy) {
      const win = BrowserWindow.getFocusedWindow()
      const boxOpts = {
        type: 'question' as const,
        message: `Copy ${item.fileName} to the SD card?`,
        detail: `From:\n${item.localPath}\n\nTo:\n${path.join(savesDir, item.fileName)}`,
        buttons: ['Copy', 'Skip'],
        defaultId: 0,
        cancelId: 1,
      }
      const { response } = win ? await dialog.showMessageBox(win, boxOpts) : await dialog.showMessageBox(boxOpts)
      if (response === 1) continue
    }

    const r = await copyLocalRawToSdSaves({
      localPath: item.localPath,
      savesDir,
      destFileName: item.fileName,
      notify: notifyEachCopy && process.platform === 'darwin',
    })
    if (r.ok) {
      await removePendingByLocalPath(item.localPath)
      if (opts?.mountPath) await markCardDeliveredBySd(opts.mountPath, item.localPath, item.fileName)
      broadcast('memcard:sd-transfer-done', { destPath: r.destPath, localPath: item.localPath })
    } else {
      broadcast('memcard:sd-transfer-error', { error: r.error, localPath: item.localPath })
    }
  }
}

/** Copy pending staging .raw files to any mounted SD that exposes `nintendont/saves` (or configured path). */
const loggedTmSyncSkips = new Set<string>()
async function processPendingSdOnAllVolumes(opts?: { notifyEachCopy?: boolean }) {
  if (process.platform !== 'darwin') return
  const s = await readUserSettings()
  const names = await fs.readdir('/Volumes').catch(() => [])
  for (const name of names) {
    if (name.startsWith('.')) continue
    const mountPath = path.join('/Volumes', name)
    const savesDir = path.join(mountPath, s.nintendontSavesRelativePath)
    try {
      const st = await fs.stat(savesDir)
      if (!st.isDirectory()) continue
    } catch {
      continue
    }
    if (!isPathInsideRoot(mountPath, savesDir)) continue
    // Install / update TM Sync on this card from the copy bundled in the app, then point it at
    // this Mac (no IP addresses to type in).
    if (s.wiiSyncEnabled) {
      try {
        const r = await syncTmSyncOnCard(mountPath)
        if (r.action === 'installed' || r.action === 'updated') {
          const what = r.action === 'installed' ? `installed TM Sync ${r.version}` : `updated TM Sync ${r.from} -> ${r.version}`
          log.info(`[tm-sync-install] ${mountPath}: ${what}`)
          void showMemcardNotification('TM Sync', `${what} on ${path.basename(mountPath)}. Launch it from the Homebrew Channel.`)
        } else if (r.action === 'skipped' && !loggedTmSyncSkips.has(`${mountPath}:${r.reason}`)) {
          loggedTmSyncSkips.add(`${mountPath}:${r.reason}`)
          log.info(`[tm-sync-install] ${mountPath}: skipped (${r.reason})`)
        }
      } catch (e) {
        log.warn('[tm-sync-install] could not install TM Sync', e)
      }
      try {
        await pointTmSyncAtThisMac(mountPath, s.wiiSyncPort)
      } catch (e) {
        log.warn('[tm-sync-config] could not update config.ini', e)
      }
    }
    // Learn the Wii card's header (serial) so built cards mount as this console's card.
    const captured = await captureHeadersFromSavesDir(savesDir, BUILD_GAMES, CARD_SIZE_MB)
    for (const game of captured) {
      await patchCardFile(game, path.join(resolveStagingDir(s), `${game}.raw`))
    }
    if (await checkSdCardForWiiDeletions(mountPath, savesDir)) {
      // The rebuilt card goes onto the SD card when the batch finishes (it calls back in here).
      await rebuildNow()
      return
    }
    if (!s.autoCopyToSd) continue
    await processSdTransfersForSavesDir(savesDir, s, { ...opts, mountPath })
  }
}

const TM_SYNC_ETAG = (mountPath: string, fileName: string) =>
  path.join(mountPath, 'apps', 'tm-sync', fileName.replace(/\.raw$/i, '.etag'))

/**
 * The Wii's card on an SD card in this Mac: recordings deleted on the Wii since it got that card
 * move into "Deleted on Wii/". True when something moved, so the card needs rebuilding first.
 */
async function checkSdCardForWiiDeletions(mountPath: string, savesDir: string): Promise<boolean> {
  try {
    const etag = (await fs.readFile(TM_SYNC_ETAG(mountPath, 'GTME.raw'), 'utf8')).split(/\r?\n/)[0]
    const fh = await fs.open(path.join(savesDir, 'GTME.raw'), 'r')
    const dir = Buffer.alloc(5 * 8192)
    await fh.read(dir, 0, dir.length, 0)
    await fh.close()
    const r = await applyWiiCardDirectory(dir, etag)
    if ('skipped' in r) log.info(`[wii-deletions] SD card ${path.basename(mountPath)}: ${r.skipped}`)
    return 'moved' in r && r.moved.length > 0
  } catch {
    return false
  }
}

/** A card copied onto the SD card counts as the Wii's card: remember it, and tell TM Sync it has it. */
async function markCardDeliveredBySd(mountPath: string, localPath: string, fileName: string) {
  try {
    const buf = await fs.readFile(localPath)
    const etag = etagFor(buf)
    await rememberDeliveredCard(etag, buf)
    const etagFile = TM_SYNC_ETAG(mountPath, fileName)
    await fs.access(path.dirname(etagFile))
    await fs.writeFile(etagFile, `"${etag}"`)
  } catch {
    /* no TM Sync on this card */
  }
}

async function notifySdVolumeMountedMacos(latest: MemcardUserSettings, volName: string) {
  if (process.platform !== 'darwin') return
  const savesRel = latest.nintendontSavesRelativePath
  if (!latest.autoCopyToSd) {
    await showMemcardNotification(
      'SD volume detected',
      `${volName} — ${savesRel} found. Auto-copy to SD is off (change in Settings to transfer).`,
    )
    return
  }
  const pending = await peekPendingSdAll()
  if (pending.length === 0) {
    await showMemcardNotification(
      'SD card synced',
      `${volName} — ${savesRel} found. No pending files; already up to date.`,
    )
    return
  }
  await showMemcardNotification(
    'SD volume ready',
    `${volName} — copying ${pending.length} pending file(s) to the card…`,
  )
}

async function notifyVolumeUnmountedMacos(mountPath: string) {
  if (process.platform !== 'darwin') return
  await showMemcardNotification('Volume ejected', `${path.basename(mountPath)} was unmounted.`)
}

async function notifyAfterBatchPipelineMacos(
  outputs: { path: string; gameCode: string }[],
  errors: string[],
) {
  if (process.platform !== 'darwin') return
  if (errors.length > 0) {
    const msg = errors.slice(0, 3).join(' · ')
    await showMemcardNotification('Batch build: issues', msg + (errors.length > 3 ? '…' : ''))
  }
  if (outputs.length === 0) return

  const s = await readUserSettings()
  const codes = outputs.map((o) => o.gameCode).join(', ')
  const pending = await peekPendingSdAll()

  if (!s.autoCopyToSd) {
    await showMemcardNotification(
      'Staging .raw built',
      `${codes} — saved to staging. Turn on auto-copy to SD in Settings to copy to the card.`,
    )
    return
  }
  if (pending.length === 0) {
    await showMemcardNotification(
      'Memory card ready',
      `${codes} — copied to SD (nintendont/saves).`,
    )
    return
  }
  await showMemcardNotification(
    'Staging .raw built',
    `${codes} — ${pending.length} file(s) still queued (insert SD or check ${s.nintendontSavesRelativePath}).`,
  )
}

function reconfigureVolumeWatcher() {
  stopVolumeWatcher()
  void (async () => {
    const s = await readUserSettings()
    startVolumeWatcherMacos({
      nintendontSavesRelativePath: s.nintendontSavesRelativePath,
      onMount: async (info) => {
        if (!isPathInsideRoot(info.mountPath, info.savesDir)) return
        broadcast('memcard:volume-mounted', {
          mountPath: info.mountPath,
          savesDir: info.savesDir,
        })
        const latest = await readUserSettings()
        const volName = path.basename(info.mountPath)
        await notifySdVolumeMountedMacos(latest, volName)
        await during('Copying the card to the SD card', () => processSdTransfersForSavesDir(info.savesDir, latest))
      },
      onUnmount: (mountPath) => {
        broadcast('memcard:volume-unmounted', { mountPath })
        void notifyVolumeUnmountedMacos(mountPath)
      },
    })
  })()
}

export async function startFolderWatch(rootDir: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!rootDir) return { ok: false, error: 'No path' }
  const existing = watchers.get(rootDir)
  if (existing) {
    await existing.close()
    watchers.delete(rootDir)
  }
  const w = chokidar.watch(rootDir, {
    ignoreInitial: true,
    ignored: (p) => path.basename(p).startsWith('.'),
    awaitWriteFinish: { stabilityThreshold: 300, pollInterval: 100 },
  })
  w.on('all', (eventKind, filePath) => {
    debouncedEmitFolder(rootDir, { rootDir, eventKind, filePath })
    scheduleAutoBatch(rootDir)
  })
  watchers.set(rootDir, w)
  log.info(`[watch] watching ${rootDir}`)
  // Pick up anything that arrived while the app wasn't running.
  scheduleAutoBatch(rootDir)
  ensurePeriodicRecheck()
  return { ok: true }
}

/**
 * File events from cloud-synced folders (Google Drive) aren't always delivered, so also re-check
 * the watched folder every minute. It's a stat-only pass unless something is actually new.
 */
const RECHECK_MS = 60_000
let recheckTimer: ReturnType<typeof setInterval> | null = null
function ensurePeriodicRecheck() {
  if (recheckTimer) return
  recheckTimer = setInterval(() => {
    for (const rootDir of watchers.keys()) scheduleAutoBatch(rootDir, { isRecheck: true })
  }, RECHECK_MS)
}

export async function resumeMemcardSession() {
  const s = await readUserSettings()
  log.info('[settings]', {
    gciFolder: s.gciFolder,
    rawPath: s.rawPath,
    folderWatchEnabled: s.folderWatchEnabled,
    autoBuildRaw: s.autoBuildRaw,
    stagingDir: s.stagingDir,
    maxReplaysPerCard: s.maxReplaysPerCard,
    autoOrganizeGcis: s.autoOrganizeGcis,
    mainCharacter: s.mainCharacter,
    mainCostume: s.mainCostume,
    wiiSyncEnabled: s.wiiSyncEnabled,
    wiiSyncPort: s.wiiSyncPort,
    activePlaylist: s.activePlaylist,
    customPlaylists: s.customPlaylists.length,
    includeArchive: s.includeArchive,
  })
  registerReshuffleOnSync()
  setAfterWiiDeletions(rebuildAndWait)
  if (s.gciFolder && s.folderWatchEnabled) {
    await startFolderWatch(s.gciFolder)
  }
  reconfigureVolumeWatcher()
  await reconfigureWiiSync(broadcast)
  await during('Checking for an SD card', () => processPendingSdOnAllVolumes())
}

export async function backupRawBeforeWrite(
  targetRawPath: string,
): Promise<{ skipped: true } | { ok: true; backupPath: string } | { ok: false; error: string }> {
  try {
    const stat = await fs.stat(targetRawPath).catch(() => null)
    if (!stat?.isFile()) {
      return { skipped: true }
    }
    const dir = path.dirname(targetRawPath)
    const ext = path.extname(targetRawPath) || '.raw'
    const base = path.basename(targetRawPath, ext)
    const backupsDir = path.join(dir, 'backups')
    await fs.mkdir(backupsDir, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const backupPath = path.join(backupsDir, `${base}-${stamp}${ext}`)
    await fs.copyFile(targetRawPath, backupPath)
    return { ok: true, backupPath }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { ok: false, error: msg }
  }
}

// ---------------------------------------------------------------- playlists

export type PlaylistView = {
  folder: string | null
  active: string
  activeName: string
  shuffles: boolean
  playlists: PlaylistSummary[]
  /** Recordings the active playlist puts on the card, in card order. */
  card: { id: string; against?: PlayerNames; path: string; name: string; opponent: number | null; opponentCostume?: number; mtimeMs: number }[]
  gameSaves: number
  recordingCount: number
  archiveCount: number
  includeArchive: boolean
  cap: number
}

const playlistEvents = new EventEmitter()
/** The tray menu listens so its checkmark follows changes made in the window (and vice versa). */
export function onPlaylistsChanged(fn: () => void): void {
  playlistEvents.on('changed', fn)
}
function playlistsChanged() {
  playlistEvents.emit('changed')
  broadcast('memcard:playlists-changed', {})
}

async function rebuildNow() {
  const s = await readUserSettings()
  if (s.gciFolder) await runBatchAndNotify(s.gciFolder)
}

/** Rebuild and wait for it, including a build that was already running (it queues another). */
async function rebuildAndWait(maxMs = 30_000) {
  await rebuildNow()
  const until = Date.now() + maxMs
  while (batchBuildRunning && Date.now() < until) await new Promise((r) => setTimeout(r, 250))
}

export async function getPlaylistView(): Promise<PlaylistView> {
  const s = await readUserSettings()
  const cap = Math.max(1, s.maxReplaysPerCard)
  const active = resolvePlaylistId(s.activePlaylist, s.customPlaylists)
  const base = {
    folder: s.gciFolder,
    active,
    activeName: playlistName(active, s.customPlaylists, ckindName),
    shuffles: playlistShuffles(active, s.customPlaylists),
    includeArchive: s.includeArchive,
    cap,
  }
  if (!s.gciFolder) {
    return { ...base, playlists: summarizePlaylists([], s.customPlaylists, cap, ckindName), card: [], gameSaves: 0, recordingCount: 0, archiveCount: 0 }
  }
  const lib = await scanLibrary(s.gciFolder, {
    includeArchive: s.includeArchive,
    mainCharacter: s.mainCharacter,
    gameCode: 'GTME',
  })
  const picked = selectRecordings(lib.recordings, active, s.customPlaylists, cap, s.shuffleSeed)
  const against = readOpponents()
  return {
    ...base,
    playlists: summarizePlaylists(lib.recordings, s.customPlaylists, cap, ckindName),
    card: picked.map((r) => ({ id: r.id, against: against(r.id), path: r.path, name: r.name, opponent: r.opponent, opponentCostume: r.opponentCostume, mtimeMs: r.mtimeMs })),
    gameSaves: lib.gameSaves.length,
    recordingCount: lib.recordings.length,
    archiveCount: lib.archiveCount,
  }
}

export async function setActivePlaylist(id: string): Promise<void> {
  const s = await readUserSettings()
  const resolved = resolvePlaylistId(id, s.customPlaylists)
  log.info(`[playlist] now "${playlistName(resolved, s.customPlaylists, ckindName)}" (${resolved})`)
  const customPlaylists = s.customPlaylists.map((c) => (c.id === resolved ? { ...c, usedAt: Date.now() } : c))
  await mergeUserSettings({ activePlaylist: resolved, customPlaylists })
  playlistsChanged()
  void rebuildNow()
}

export async function savePlaylist(raw: Partial<CustomPlaylist>): Promise<{ ok: true; playlist: CustomPlaylist } | { ok: false; error: string }> {
  const s = await readUserSettings()
  const p = sanitizeCustomPlaylist({ ...raw, id: raw.id || `yours:${randomUUID().slice(0, 8)}`, usedAt: Date.now() })
  if (!p) return { ok: false, error: 'A playlist needs a name.' }
  const exists = s.customPlaylists.some((c) => c.id === p.id)
  const customPlaylists = exists ? s.customPlaylists.map((c) => (c.id === p.id ? p : c)) : [...s.customPlaylists, p]
  await mergeUserSettings({ customPlaylists })
  log.info(`[playlist] ${exists ? 'updated' : 'created'} "${p.name}" (${p.id})`, p)
  playlistsChanged()
  if (s.activePlaylist === p.id) void rebuildNow()
  return { ok: true, playlist: p }
}

/** Puts scenarios in a hand-picked playlist or takes them out. */
export async function setInPlaylist(id: string, scenarios: string[], isIn: boolean) {
  const p = (await readUserSettings()).customPlaylists.find((c) => c.id === id)
  if (!p?.scenarios) return { ok: false as const, error: "That playlist isn't there anymore." }
  return savePlaylist(withScenarios(p, scenarios, isIn))
}

export async function deletePlaylist(id: string): Promise<void> {
  const s = await readUserSettings()
  const wasActive = s.activePlaylist === id
  await mergeUserSettings({
    customPlaylists: s.customPlaylists.filter((c) => c.id !== id),
    ...(wasActive ? { activePlaylist: DEFAULT_PLAYLIST } : {}),
  })
  log.info(`[playlist] deleted ${id}${wasActive ? '; back to Latest' : ''}`)
  playlistsChanged()
  if (wasActive) void rebuildNow()
}

/** Short list for the menu bar: Recent, the three biggest matchups, Yours, and the active one. */
export async function trayPlaylists(): Promise<{ id: string; name: string; opponent?: number; checked: boolean }[]> {
  const v = await getPlaylistView()
  const recent = v.playlists.filter((p) => p.group === 'recent')
  const matchups = v.playlists.filter((p) => p.group === 'matchup').slice(0, 3)
  const yours = v.playlists.filter((p) => p.group === 'yours')
  const list = [...recent, ...matchups, ...yours]
  if (!list.some((p) => p.id === v.active)) {
    const a = v.playlists.find((p) => p.id === v.active)
    if (a) list.push(a)
  }
  return list.map((p) => ({ id: p.id, name: p.name, opponent: p.opponent, checked: p.id === v.active }))
}

let reshuffleRegistered = false
function registerReshuffleOnSync() {
  if (reshuffleRegistered) return
  reshuffleRegistered = true
  onCardDelivered(() => {
    void (async () => {
      const s = await readUserSettings()
      if (!playlistShuffles(s.activePlaylist, s.customPlaylists)) return
      await mergeUserSettings({ shuffleSeed: s.shuffleSeed + 1 })
      log.info('[playlist] Wii synced a shuffled card; building a new mix for next time')
      track('flow', 'reshuffle after Wii sync')
      playlistsChanged()
      await rebuildNow()
    })()
  })
}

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

async function undoTrash(filePath: string): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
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

async function renameRecording(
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
async function trashRecording(filePath: string): Promise<{ ok: true } | { ok: false; error: string }> {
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

export function registerMemcardIpc() {
  ipcMain.handle('memcard:trashRecording', async (_e, filePath: string) => trashRecording(filePath))
  ipcMain.handle('memcard:undoTrash', async (_e, filePath: string) => undoTrash(filePath))
  ipcMain.handle('memcard:renameRecording', async (_e, filePath: string, name: string) => renameRecording(filePath, name))
  ipcMain.handle('memcard:getPlaylistView', async () => getPlaylistView())
  ipcMain.handle('memcard:setActivePlaylist', async (_e, id: string) => setActivePlaylist(id))
  ipcMain.handle('memcard:savePlaylist', async (_e, p: Partial<CustomPlaylist>) => savePlaylist(p))
  ipcMain.handle('memcard:setOpponentTag', (_e, scenarios: string[], tag: string) => {
    for (const id of scenarios) setOpponentTag(String(id), String(tag).trim())
    playlistsChanged()
  })
  ipcMain.handle('memcard:setInPlaylist', async (_e, id: string, scenarios: string[], isIn: boolean) => setInPlaylist(id, scenarios.map(String), isIn === true))
  ipcMain.handle('memcard:deletePlaylist', async (_e, id: string) => deletePlaylist(id))

  ipcMain.handle('memcard:pickDirectory', async (event, defaultPath?: string | null) => {
    const win =
      BrowserWindow.fromWebContents(event.sender) ?? BrowserWindow.getFocusedWindow()
    if (!win) return null
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: defaultPath || undefined,
    })
    if (canceled || !filePaths[0]) return null
    return filePaths[0]
  })

  ipcMain.handle('memcard:pickFile', async (event, filters?: { name: string; extensions: string[] }[]) => {
    const win =
      BrowserWindow.fromWebContents(event.sender) ?? BrowserWindow.getFocusedWindow()
    if (!win) return null
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: filters?.length ? filters : [{ name: 'Memory card', extensions: ['raw', 'gcp'] }],
    })
    if (canceled || !filePaths[0]) return null
    return filePaths[0]
  })

  ipcMain.handle('memcard:startWatch', async (_event, rootDir: string) => {
    return startFolderWatch(rootDir)
  })

  ipcMain.handle('memcard:stopWatch', async (_event, rootDir: string) => {
    const w = watchers.get(rootDir)
    if (w) {
      await w.close()
      watchers.delete(rootDir)
    }
    const t = folderUiTimers.get(rootDir)
    if (t) clearTimeout(t)
    folderUiTimers.delete(rootDir)
    const bt = batchBuildTimers.get(rootDir)
    if (bt) clearTimeout(bt)
    batchBuildTimers.delete(rootDir)
    return { ok: true as const }
  })

  ipcMain.handle('memcard:backupBeforeWrite', async (_event, targetRawPath: string) => {
    return backupRawBeforeWrite(targetRawPath)
  })

  ipcMain.handle('memcard:getUserSettings', async () => readUserSettings())

  // The card the window compares against: the user's pick if it exists, else the auto-built one.
  ipcMain.handle('memcard:resolveTargetCard', async () => {
    const s = await readUserSettings()
    const staged = path.join(resolveStagingDir(s), 'GTME.raw')
    if (s.rawPath && s.rawPath !== staged) {
      const ok = await fs.stat(s.rawPath).then((st) => st.isFile()).catch(() => false)
      if (ok) return { path: s.rawPath, auto: false }
      log.info(`[target] saved card ${s.rawPath} is missing; using auto-built ${staged}`)
    }
    return { path: staged, auto: true }
  })

  ipcMain.handle('memcard:getWiiSyncStatus', async () => getWiiSyncStatus())

  ipcMain.handle('memcard:mergeUserSettings', async (_event, partial: Partial<MemcardUserSettings>) => {
    const next = await mergeUserSettings(partial)
    reconfigureVolumeWatcher()
    if (partial.wiiSyncEnabled !== undefined || partial.wiiSyncPort !== undefined) {
      await reconfigureWiiSync(broadcast)
    }
    if (
      partial.includeArchive !== undefined ||
      partial.maxReplaysPerCard !== undefined ||
      partial.mainCharacter !== undefined ||
      partial.gciFolder !== undefined
    ) {
      playlistsChanged()
      void rebuildNow()
    }
    await processPendingSdOnAllVolumes()
    return next
  })

  ipcMain.handle(
    'memcard:importGci',
    async (_event, args: { rawPath: string; gciPath: string }) => {
      const { rawPath, gciPath } = args
      if (!rawPath || !gciPath) {
        return { ok: false as const, error: 'Missing raw or GCI path' }
      }
      const backup = await backupRawBeforeWrite(rawPath)
      if ('ok' in backup && backup.ok === false) {
        return { ok: false as const, error: backup.error }
      }
      if ('skipped' in backup && backup.skipped) {
        return {
          ok: false as const,
          error: 'Target .raw does not exist; choose an existing memory card file first.',
        }
      }
      const s = await readUserSettings()
      return importGciIntoRaw(rawPath, gciPath, { gciFilenameSanitize: s.gciFilenameSanitize })
    },
  )

  ipcMain.handle(
    'memcard:scanGciFolder',
    async (_event, args: { rawPath: string; gciFolder: string }) => {
      const { rawPath, gciFolder } = args
      if (!rawPath || !gciFolder) {
        return { ok: false as const, error: 'Missing .raw path or GCI folder' }
      }
      return scanGciFolderAgainstRaw(rawPath, gciFolder)
    },
  )

  ipcMain.handle(
    'memcard:importGcis',
    async (_event, args: { rawPath: string; gciPaths: string[] }) => {
      const { rawPath, gciPaths } = args
      if (!rawPath || !gciPaths?.length) {
        return { ok: false as const, error: 'Missing target .raw or GCI list' }
      }
      const backup = await backupRawBeforeWrite(rawPath)
      if ('ok' in backup && backup.ok === false) {
        return { ok: false as const, error: backup.error }
      }
      if ('skipped' in backup && backup.skipped) {
        return {
          ok: false as const,
          error: 'Target .raw does not exist; choose an existing memory card file first.',
        }
      }
      const s = await readUserSettings()
      return importGcisIntoRaw(rawPath, gciPaths, { gciFilenameSanitize: s.gciFilenameSanitize })
    },
  )

  ipcMain.handle('memcard:describeGci', async (_event, gciPath: string) => {
    if (!gciPath) {
      return { ok: false as const, error: 'Missing GCI path' }
    }
    let buf: Buffer
    try {
      buf = await fs.readFile(gciPath)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      return { ok: false as const, error: msg }
    }
    const gci = parseGciFile(buf)
    if (!gci.ok) {
      return { ok: false as const, error: gci.error }
    }
    return { ok: true as const, description: describeGciDentry(gci.value.dentry) }
  })

  ipcMain.handle(
    'memcard:syncFolderSelection',
    async (
      _event,
      args: { rawPath: string; gciPathsToAdd: string[]; gciPathsToRemove: string[] },
    ) => {
      const { rawPath, gciPathsToAdd, gciPathsToRemove } = args
      if (!rawPath) {
        return { ok: false as const, error: 'Missing target .raw' }
      }
      if (
        (!gciPathsToAdd || gciPathsToAdd.length === 0) &&
        (!gciPathsToRemove || gciPathsToRemove.length === 0)
      ) {
        return { ok: false as const, error: 'Nothing to apply' }
      }
      const backup = await backupRawBeforeWrite(rawPath)
      if ('ok' in backup && backup.ok === false) {
        return { ok: false as const, error: backup.error }
      }
      if ('skipped' in backup && backup.skipped) {
        return {
          ok: false as const,
          error: 'Target .raw does not exist; choose an existing memory card file first.',
        }
      }
      return syncFolderSelectionToRaw(rawPath, {
        gciPathsToAdd: gciPathsToAdd ?? [],
        gciPathsToRemove: gciPathsToRemove ?? [],
      })
    },
  )
}

/**
 * Wii mirror + automatic clipping, formerly the standalone slp-autoclip tool. Mirrors the Wii's
 * SlippWii games to .slp files (instead of Slippi Launcher's Console Mirror), keeps the Mac awake
 * while the Wii is on, and clips kill combos from each game when it ends. Settings live in
 * clipper.json in the app's data folder; editing it restarts the clipper (never mid-game).
 */
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow, ipcMain, shell, type MenuItemConstructorOptions } from 'electron'
import { DEFAULT_CONFIG, loadConfig, setConfigValue, type Config } from './config'
import { isRecording, startMirror, type MirrorStatus } from './mirror'
import { watch } from './watcher'
import { play } from './play'
import type { Clip } from './detect'
import { say, sayProblem } from '../messages'
import { readUserSettings } from '../userSettings'
import { makeSavestates } from './savestates'
import { registerBatchSavestatesIpc } from './batchSavestates'
import { track } from '../usage'
import { beginActivity, during } from '../activity'
import { catchUp, clipsFrom, punishesFrom } from '../clips'
import { catchUpOnGames, gameEnded } from '../games'
import { asRecording } from '../clips/ids'

export type ClipperStatus = 'off' | MirrorStatus | 'not set up'

const CATCH_UP_AFTER_MS = 5000

const events = new EventEmitter()
let status: ClipperStatus = 'off'
let config: Config | null = null
let stopFns: Array<() => void> = []
let configWatcher: fs.FSWatcher | null = null
let pendingRestart: NodeJS.Timeout | null = null

export const clipperConfigPath = () => path.join(app.getPath('userData'), 'clipper.json')

export function onClipperChanged(fn: () => void) {
  events.on('changed', fn)
}

let endGame: (() => void) | null = null

function setStatus(s: ClipperStatus) {
  if (s === status) return
  endGame?.()
  endGame = s === 'recording' ? beginActivity("Saving the game you're playing on the Wii") : null
  if (s === 'recording') track('flow', 'Game mirrored from the Wii')
  status = s
  events.emit('changed')
}

function stop() {
  for (const fn of stopFns.splice(0)) fn()
}

function start() {
  stop()
  try {
    config = loadConfig(clipperConfigPath())
  } catch (e) {
    console.error(`[clipper] could not read ${clipperConfigPath()}`, e)
    config = null
    setStatus('not set up')
    return
  }
  if (!config.enabled) {
    setStatus('off')
    return
  }
  stopFns.push(watch(config, (result) => {
    track('flow', 'Game analyzed for clips', `${result.clips.length} clips`)
    if (result.clips.length) {
      track('flow', 'Kill combo clipped', `${result.clips.length}`)
      events.emit('changed')
    }
    void sayWhatCameOf(result.path)
  }))
  if (config.mirror?.ip) {
    setStatus('waiting')
    stopFns.push(startMirror(config, (s) => setStatus(s)))
  } else {
    // Clipping still runs if something else (e.g. Slippi Launcher) writes the replays.
    console.log('[clipper] no mirror.ip in clipper.json - clipping only, not mirroring')
    setStatus('not set up')
  }
}

/** Both kinds in one message, so a game never says two things at once. */
async function sayWhatCameOf(replay: string) {
  if (config) void gameEnded(replay, config)
  const [scenarios, clips] = await Promise.all([savestatesFor(replay), clipsFor(replay)])
  if (scenarios.length || clips.length) await say({ about: 'saved', scenarios, clips })
}

type Saved = { path: string; name: string }

/** D-pad right presses in a finished game become clips, and so do the punishes you missed. */
async function clipsFor(replay: string): Promise<Saved[]> {
  if (!config) return []
  const made = await clipsFrom(replay, config)
  void punishesFrom(replay, config)
  return made.map((c) => ({ path: asRecording(c).path, name: c.name }))
}

/** D-pad-down presses in a finished game become savestates in the GCI folder (the folder watch puts them on the card). */
async function savestatesFor(replay: string): Promise<Saved[]> {
  const current = config
  if (!current?.savestates.enabled) return []
  const name = path.basename(replay)
  try {
    const { gciFolder } = await readUserSettings()
    if (!gciFolder) {
      console.warn(`[clipper] savestates: no GCI folder chosen in the app, skipping ${name}`)
      return []
    }
    const { results, skipped } = await during('Making scenarios from your last game', () => makeSavestates(replay, gciFolder, current))
    if (skipped) console.log(`[clipper] savestates: nothing from ${name} (${skipped})`)
    const made = results.filter((r) => r.file)
    for (const r of results) {
      if (r.file) console.log(`[clipper] savestate: ${path.basename(r.file)} (frame ${r.frame - 123})`)
      else console.warn(`[clipper] savestate at frame ${r.frame - 123} of ${name} skipped: ${r.error}`)
    }
    if (results.length) track('flow', 'D-pad down savestates generated', `${made.length} of ${results.length}`)
    const failed = results.filter((r) => !r.file)
    if (failed.length) void sayProblem(`Could not save ${failed.length} scenario${failed.length === 1 ? '' : 's'}`, failed[0].error)
    return made.map((r) => ({ path: r.file!, name: r.name ?? path.basename(r.file!, '.gci') }))
  } catch (e) {
    console.error(`[clipper] savestates for ${name} failed: ${e instanceof Error ? e.message : String(e)}`)
    return []
  }
}

/** What the window shows: the savestates switch and the mirror's status. */
export function clipperState() {
  return {
    savestates: Boolean(config?.savestates.enabled),
    seconds: Math.round((config?.savestates.frames ?? DEFAULT_CONFIG.savestates.frames) / 6) / 10,
    mirror: status,
  }
}

/** Null until it's set up. */
export const clipperConfig = () => config

export function registerClipperIpc() {
  registerBatchSavestatesIpc(
    () => config,
    (tag) => {
      if (!config || (config.me.tag ?? '') === tag) return
      config = { ...config, me: { ...config.me, tag } }
      setConfigValue(clipperConfigPath(), 'me', config.me)
    },
  )
  ipcMain.handle('clipper:getState', () => clipperState())
  ipcMain.handle('clipper:setSavestates', (_e, enabled: boolean) => {
    if (config) setConfigValue(clipperConfigPath(), 'savestates', { ...config.savestates, enabled: Boolean(enabled) })
    return clipperState()
  })
  ipcMain.handle('clipper:setSavestateSeconds', (_e, seconds: number) => {
    const frames = Math.round(Math.min(20, Math.max(2, Number(seconds))) * 60)
    if (config && Number.isFinite(frames)) {
      config = { ...config, savestates: { ...config.savestates, frames } }
      setConfigValue(clipperConfigPath(), 'savestates', config.savestates)
    }
    return clipperState()
  })
  events.on('changed', () => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('clipper:changed', clipperState())
  })
}

/** Settings that only change savestates apply at once; anything else restarts the mirror. */
function applySettingsChange() {
  if (config) {
    try {
      const next = loadConfig(clipperConfigPath())
      const rest = (c: Config) => JSON.stringify({ ...c, savestates: undefined })
      if (rest(next) === rest(config)) {
        config = next
        console.log(`[clipper] savestates ${config.savestates.enabled ? 'on' : 'off'}`)
        events.emit('changed')
        return
      }
    } catch {
      /* unreadable mid-write; the full restart below reports it */
    }
  }
  restartWhenIdle()
}

/** Restart with the edited settings, waiting for any game in progress to finish first. */
function restartWhenIdle() {
  if (pendingRestart) return
  const tryRestart = () => {
    if (isRecording()) {
      pendingRestart = setTimeout(tryRestart, 2000)
      return
    }
    pendingRestart = null
    console.log('[clipper] settings changed - restarting')
    start()
    events.emit('changed')
  }
  pendingRestart = setTimeout(tryRestart, 500)
}

export function startClipper() {
  start()
  try {
    configWatcher = fs.watch(path.dirname(clipperConfigPath()), (_e, name) => {
      if (name === path.basename(clipperConfigPath())) applySettingsChange()
    })
  } catch (e) {
    console.warn('[clipper] could not watch clipper.json for changes', e)
  }
  // Once the window has had its turn.
  setTimeout(() => {
    if (!config) return
    void catchUp(config).then(() => config && catchUpOnGames(config))
  }, CATCH_UP_AFTER_MS)
  app.on('before-quit', () => {
    configWatcher?.close()
    stop()
  })
}

export function setClipperEnabled(enabled: boolean) {
  // Writing the file triggers the watcher, which restarts the clipper with the new value.
  setConfigValue(clipperConfigPath(), 'enabled', enabled)
}

const STATUS_LABEL: Record<ClipperStatus, string> = {
  off: 'Wii mirror: off',
  waiting: 'Wii mirror: waiting for the Wii',
  connected: 'Wii mirror: connected',
  recording: 'Wii mirror: recording a game',
  'not set up': 'Wii mirror: set mirror.ip in clip settings',
}

/** Clips from the most recent day you played. */
function latestDayClips(outputDir: string): { day: string; clips: Clip[] } | null {
  if (!fs.existsSync(outputDir)) return null
  const days = fs.readdirSync(outputDir).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()
  for (const day of days.reverse()) {
    try {
      const clips = JSON.parse(fs.readFileSync(path.join(outputDir, day, 'clips.json'), 'utf8')) as Clip[]
      if (clips.length) return { day, clips }
    } catch {
      /* no clips that day */
    }
  }
  return null
}

function playClips(args: string[]) {
  if (!config) return
  try {
    console.log(`[clipper] ${play(config, args)}`)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error(`[clipper] ${msg}`)
    void sayProblem('Could not play clips', msg)
  }
}

/** Menu bar items for the mirror and clips, rebuilt whenever onClipperChanged fires. */
export function clipperMenuItems(): MenuItemConstructorOptions[] {
  const latest = config ? latestDayClips(config.outputDir) : null
  const enabled = Boolean(config?.enabled)
  return [
    { label: STATUS_LABEL[status], enabled: false },
    {
      label: 'Mirror the Wii and Clip Games',
      type: 'checkbox',
      checked: enabled,
      click: (item) => setClipperEnabled(item.checked),
    },
    {
      label: 'Auto-Improover',
      type: 'checkbox',
      checked: Boolean(config?.savestates.enabled),
      enabled: Boolean(config),
      click: (item) => config && setConfigValue(clipperConfigPath(), 'savestates', { ...config.savestates, enabled: item.checked }),
    },
    {
      id: 'Play Latest Clips',
      label: latest ? `Play Latest Clips (${latest.clips.length}, ${latest.day})` : 'Play Latest Clips',
      enabled: Boolean(latest),
      click: () => playClips([]),
    },
    { label: 'Play All Clips', enabled: Boolean(latest), click: () => playClips(['--all']) },
    {
      label: 'Open Clips Folder',
      enabled: Boolean(config && fs.existsSync(config.outputDir)),
      click: () => config && void shell.openPath(config.outputDir),
    },
    { label: 'Edit Clip Settings…', click: () => void shell.openPath(clipperConfigPath()) },
    { type: 'separator' },
  ]
}

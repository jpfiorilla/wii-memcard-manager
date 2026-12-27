/** Keeps the app up to date: looks for a new release, downloads it, and installs it when he says so. */
import fs from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { during, unfinishedWork } from '../activity'
import { log } from '../log'
import { track } from '../usage'
import { appFrom, download, removeAll, swapAfterQuit, unpack, unpacked } from './install'
import { newestRelease, type Release } from './release'

export type UpdateState = {
  status: 'latest' | 'checking' | 'downloading' | 'ready' | 'failed'
  /** The new one, once there is one. */
  version?: string
  notes?: string
  /** What went wrong. */
  error?: string
  /** 0 to 1. */
  progress?: number
}

const RELEASES = 'https://api.github.com/repos/jpfiorilla/wii-memcard-manager/releases?per_page=20'
const FIRST_LOOK_MS = 20_000
const LOOK_EVERY_MS = 30 * 60 * 1000

const dir = () => path.join(app.getPath('userData'), 'updates')
let state: UpdateState = { status: 'latest' }
let ready: { version: string; file: string } | null = null
let looking: Promise<void> | null = null

function set(next: UpdateState) {
  state = next
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send('updates:changed', state)
}

/** Whether this copy can be replaced: installed, and somewhere it's allowed to write. */
function canInstall(): boolean {
  if (!app.isPackaged) return false
  if (process.platform === 'win32') return true
  if (process.platform !== 'darwin') return false
  const here = appFrom(process.execPath)
  // macOS runs an app that was never moved out of Downloads from a read-only copy.
  if (here.includes('/AppTranslocation/')) return false
  try {
    fs.accessSync(path.dirname(here), fs.constants.W_OK)
    return true
  } catch {
    return false
  }
}

async function prepare(release: Release) {
  const { version, notes } = release
  ready = null
  if (process.platform === 'darwin') {
    // Downloaded before the app was last closed.
    const app = await unpacked(path.join(dir(), 'new'), version).catch(() => null)
    if (app) {
      ready = { version, file: app }
      return set({ status: 'ready', version, notes })
    }
  }
  await removeAll(dir())
  const file = path.join(dir(), process.platform === 'win32' ? `Wii Memcard Manager ${version}.exe` : 'app.zip')
  let shown = 0
  set({ status: 'downloading', version, notes, progress: 0 })
  const get = () =>
    download(release, file, (progress) => {
      if (progress - shown < 0.05) return
      shown = progress
      set({ status: 'downloading', version, notes, progress })
    })
  await during(`Downloading ${version}`, get, true)
  ready = { version, file: process.platform === 'darwin' ? await unpack(file, path.join(dir(), 'new'), version) : file }
  if (process.platform === 'darwin') await fs.promises.rm(file, { force: true })
  set({ status: 'ready', version, notes })
  track('flow', 'Update downloaded')
}

async function look() {
  if (!canInstall()) return
  if (!ready) set({ status: 'checking' })
  let release: Release | null = null
  try {
    const reply = await fetch(RELEASES, { headers: { accept: 'application/vnd.github+json' } })
    if (!reply.ok) throw new Error(`GitHub answered ${reply.status}`)
    release = newestRelease(await reply.json(), ready?.version ?? app.getVersion(), process.platform)
    if (release) await prepare(release)
    else if (!ready) set({ status: 'latest' })
  } catch (e) {
    log.warn('[updates]', e)
    // One that's already here is still good without an answer from GitHub.
    if (!ready) set({ status: 'failed', version: release?.version, error: e instanceof Error ? e.message : String(e) })
  }
}
const lookOnce = () => (looking ??= look().finally(() => (looking = null)))

/** Quits and comes back as the new version. Says no while something would be cut off. */
async function install(): Promise<{ ok: true } | { ok: false; error: string }> {
  const busy = unfinishedWork()
  if (busy) return { ok: false, error: `Not yet: ${busy[0].toLowerCase()}${busy.slice(1)}` }
  if (!ready) return { ok: false, error: "There's no update ready" }
  track('flow', 'Update installed')
  if (process.platform === 'win32') {
    const error = await shell.openPath(ready.file)
    if (error) return { ok: false, error }
  } else {
    swapAfterQuit(ready.file, appFrom(process.execPath), path.join(dir(), 'previous.app'))
  }
  app.quit()
  return { ok: true }
}

export function registerUpdatesIpc() {
  ipcMain.handle('updates:get', () => ({ ...state, canUpdate: canInstall() }))
  // Only when you ask. It counts as reading, so restarting to update doesn't wait for it.
  ipcMain.handle('updates:check', () => during('Checking for updates', lookOnce, true))
  ipcMain.handle('updates:install', () => install())
}

export function startUpdates() {
  if (!canInstall()) return
  setTimeout(() => void lookOnce(), FIRST_LOOK_MS)
  setInterval(() => void lookOnce(), LOOK_EVERY_MS)
}

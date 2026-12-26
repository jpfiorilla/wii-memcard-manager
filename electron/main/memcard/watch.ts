/** Watching the scenarios folder. */
import path from 'node:path'
import chokidar, { type FSWatcher } from 'chokidar'
import { log } from '../log'
import { broadcast } from './broadcast'
import { scheduleAutoBatch, cancelAutoBatch } from './build'

type MemcardFolderEvent = {
  rootDir: string
  eventKind: string
  filePath: string
}

const watchers = new Map<string, FSWatcher>()
const folderUiTimers = new Map<string, ReturnType<typeof setTimeout>>()
const FOLDER_UI_DEBOUNCE_MS = 400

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

export async function stopFolderWatch(rootDir: string) {
  const w = watchers.get(rootDir)
  if (w) {
    await w.close()
    watchers.delete(rootDir)
  }
  const t = folderUiTimers.get(rootDir)
  if (t) clearTimeout(t)
  folderUiTimers.delete(rootDir)
  cancelAutoBatch(rootDir)
}

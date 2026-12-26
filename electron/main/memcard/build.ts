/** Building the card: when something changes, and what happens after. */
import path from 'node:path'
import { log } from '../log'
import { beginActivity } from '../activity'
import { batchStep, runGciBatchBuild } from '../gciBatchPipeline'
import { readUserSettings } from '../userSettings'
import { track } from '../usage'
import { peekPendingSdAll } from '../pendingSdQueue'
import { showMemcardNotification } from '../notifications'
import { broadcast, playlistsChanged } from './broadcast'
import { copyToSdCards } from './sdCard'

const batchBuildTimers = new Map<string, ReturnType<typeof setTimeout>>()
let batchBuildRunning = false
/** When a folder event fires while a batch is in progress, we coalesce into one rerun after it finishes. */
const pendingBatchRoots = new Set<string>()

let loggedAutoBatchSkip = false
/** Folders with a change the card doesn't have yet: busy from the change until the card is built. */
const endWaiting = new Map<string, () => void>()

/** Builds the card once the folder has been quiet for a bit. */
export function scheduleAutoBatch(rootDir: string, { isRecheck = false } = {}) {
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

export function cancelAutoBatch(rootDir: string) {
  const bt = batchBuildTimers.get(rootDir)
  if (bt) clearTimeout(bt)
  batchBuildTimers.delete(rootDir)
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
    // Queues another build, since this one is still running.
    if ((await copyToSdCards({ notifyEachCopy: false })).needsRebuild) await rebuildNow()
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

async function notifyAfterBatchPipelineMacos(
  outputs: { path: string; gameCode: string }[],
  errors: string[],
) {
  if (process.platform !== 'darwin') return
  if (errors.length > 0) {
    const msg = errors.slice(0, 3).join(' · ')
    await showMemcardNotification('Problems building the memory card', msg + (errors.length > 3 ? '…' : ''))
  }
  if (outputs.length === 0) return

  const s = await readUserSettings()
  const pending = await peekPendingSdAll()

  if (!s.autoCopyToSd) {
    await showMemcardNotification(
      'Memory card ready',
      'Waiting for the next TM Sync.',
    )
    return
  }
  if (pending.length === 0) {
    await showMemcardNotification(
      'Memory card ready',
      'Copied to SD card.',
    )
    return
  }
  await showMemcardNotification(
    'Memory card ready',
    'Copies over when an SD card is in, or with the next TM Sync.',
  )
}

export async function rebuildNow() {
  const s = await readUserSettings()
  if (s.gciFolder) await runBatchAndNotify(s.gciFolder)
}

/** Rebuild and wait for it, including a build that was already running (it queues another). */
export async function rebuildAndWait(maxMs = 30_000) {
  await rebuildNow()
  const until = Date.now() + maxMs
  while (batchBuildRunning && Date.now() < until) await new Promise((r) => setTimeout(r, 250))
}

/** Brings any SD card in this Mac up to date. */
export async function checkSdCards() {
  if ((await copyToSdCards()).needsRebuild) await rebuildNow()
}

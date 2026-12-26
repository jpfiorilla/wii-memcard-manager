/** SD cards in this Mac: copying the card to them, TM Sync, and what was deleted on the Wii. */
import { BrowserWindow, dialog } from 'electron'
import fs from 'node:fs/promises'
import path from 'node:path'
import { log } from '../log'
import { during } from '../activity'
import { BUILD_GAMES, CARD_SIZE_MB, resolveStagingDir } from '../gciBatchPipeline'
import { captureHeadersFromSavesDir, patchCardFile } from '../cardHeaders'
import { pointTmSyncAtThisMac } from '../tmSyncConfig'
import { syncTmSyncOnCard } from '../tmSyncInstall'
import { readUserSettings, type MemcardUserSettings } from '../userSettings'
import { peekPendingSdAll, removePendingByLocalPath } from '../pendingSdQueue'
import { showMemcardNotification } from '../notifications'
import { copyLocalRawToSdSaves, isPathInsideRoot } from '../sdTransfer'
import { startVolumeWatcherMacos, stopVolumeWatcher } from '../volumeWatcher'
import { applyWiiCardDirectory, rememberDeliveredCard } from '../deletedOnWii'
import { etagFor } from '../wiiSyncServer'
import { broadcast } from './broadcast'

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

const loggedTmSyncSkips = new Set<string>()
/**
 * Copy pending staging .raw files to any mounted SD that exposes `nintendont/saves` (or configured path).
 * When scenarios were deleted on the Wii it stops there: the card has to be rebuilt first, and that copies it.
 */
export async function copyToSdCards(opts?: { notifyEachCopy?: boolean }): Promise<{ needsRebuild: boolean }> {
  if (process.platform !== 'darwin') return { needsRebuild: false }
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
      return { needsRebuild: true }
    }
    if (!s.autoCopyToSd) continue
    await processSdTransfersForSavesDir(savesDir, s, { ...opts, mountPath })
  }
  return { needsRebuild: false }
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
  if (!latest.autoCopyToSd) {
    await showMemcardNotification(
      'SD card ready',
      `${volName}. Automatic copying is off.`,
    )
    return
  }
  const pending = await peekPendingSdAll()
  if (pending.length === 0) {
    await showMemcardNotification(
      'SD card ready',
      `${volName} is already up to date.`,
    )
    return
  }
  await showMemcardNotification(
    'SD card ready',
    `Copying the latest memory card to ${volName}.`,
  )
}

async function notifyVolumeUnmountedMacos(mountPath: string) {
  if (process.platform !== 'darwin') return
  await showMemcardNotification('SD card ejected', path.basename(mountPath))
}

export function reconfigureVolumeWatcher() {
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

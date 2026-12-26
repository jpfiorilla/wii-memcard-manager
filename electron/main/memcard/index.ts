/** The memory card: starts everything at launch, and answers the window. */
import { BrowserWindow, dialog, ipcMain } from 'electron'
import { setOpponentTag } from '../clipper/scenarioPlayers'
import { log } from '../log'
import { during } from '../activity'
import { mergeUserSettings, readUserSettings, type MemcardUserSettings } from '../userSettings'
import { getWiiSyncStatus, reconfigureWiiSync, setAfterWiiDeletions } from '../wiiSync'
import type { CustomPlaylist } from '../playlists'
import { broadcast, onPlaylistsChanged, playlistsChanged } from './broadcast'
import { rebuildNow, rebuildAndWait, checkSdCards } from './build'
import { reconfigureVolumeWatcher } from './sdCard'
import { startFolderWatch, stopFolderWatch } from './watch'
import { getPlaylistView, setActivePlaylist, savePlaylist, setInPlaylist, deletePlaylist, registerReshuffleOnSync } from './playlistActions'
import { putBackRecording, renameRecording, trashRecording } from './recordings'

export { onPlaylistsChanged } from './broadcast'
export * from './playlistActions'
export * from './recordings'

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
  await during('Checking for an SD card', checkSdCards)
}

export function registerMemcardIpc() {
  ipcMain.handle('memcard:trashRecording', async (_e, filePath: string) => trashRecording(filePath))
  ipcMain.handle('memcard:undoTrash', async (_e, filePath: string) => putBackRecording(filePath))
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

  ipcMain.handle('memcard:startWatch', async (_event, rootDir: string) => {
    return startFolderWatch(rootDir)
  })

  ipcMain.handle('memcard:stopWatch', async (_event, rootDir: string) => {
    await stopFolderWatch(rootDir)
    return { ok: true as const }
  })

  ipcMain.handle('memcard:getUserSettings', async () => readUserSettings())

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
    await checkSdCards()
    return next
  })
}

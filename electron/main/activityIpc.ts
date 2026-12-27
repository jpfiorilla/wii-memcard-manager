import { BrowserWindow, ipcMain } from 'electron'
import { currentActivity, during, onActivityChanged } from './activity'

/**
 * Not work: waiting for you to pick a file, or handing over something already known. Restarting to update isn't either, or
 * it would wait for itself. Answering a question says so itself.
 */
const NOT_WORK = /^(usage:|messages:|activity:|updates:|chat:|assistant:|open-win$|check-update$|memcard:pick|preview:beginExport$|preview:endExport$|preview:showExport$|memcard:getUserSettings$|memcard:getWiiSyncStatus$|clipper:getState$|savestates:getProgress$)/

/** Only looks, so there's nothing to lose if the app closes. */
const READING = /^(memcard:getPlaylistView|trash:list|preview:get|savestates:(tree|scan|getSetup|knownTags|tagFolders|learnTags))$/

const WORDS: Record<string, string> = {
  'memcard:getPlaylistView': 'Reading your scenarios folder',
  'memcard:renameRecording': 'Renaming a scenario',
  'memcard:trashRecording': 'Deleting a scenario',
  'trash:putBack': 'Putting back what you deleted',
  'trash:delete': 'Deleting for good',
  'preview:get': 'Loading scenario previews',
  'savestates:tree': 'Looking through your replay folders',
  'savestates:scan': 'Checking which replays still need scenarios',
}

/**
 * Counts every request from the window as work while it runs, so new ones are covered on their own.
 * Must run before any handler is registered.
 */
export function registerActivityIpc() {
  const original = ipcMain.handle.bind(ipcMain)
  ipcMain.handle = ((channel: string, listener: Parameters<typeof ipcMain.handle>[1]) =>
    original(
      channel,
      NOT_WORK.test(channel)
        ? listener
        : (event, ...args) => during(WORDS[channel] ?? 'Saving your changes', () => listener(event, ...args), READING.test(channel)),
    )) as typeof ipcMain.handle

  ipcMain.handle('activity:get', () => currentActivity())
  onActivityChanged((what) => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('activity:changed', what)
  })
}

import { BrowserWindow } from 'electron'

export function trashChanged() {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send('trash:changed')
}

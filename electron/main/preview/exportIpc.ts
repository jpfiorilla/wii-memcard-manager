/** Saving a scenario as a video. The window makes it; this puts it in Downloads. */
import fs from 'node:fs/promises'
import path from 'node:path'
import { app, ipcMain, shell } from 'electron'
import { beginActivity } from '../activity'

let endActivity = () => {}
let lastExport: string | null = null

/** Writes a new file, numbering it like Finder does when there's already one by that name. */
export async function writeNew(folder: string, name: string, data: Uint8Array): Promise<string> {
  const base = name.replace(/[/\\:*?"<>|]/g, ' ').trim() || 'scenario'
  for (let n = 1; ; n++) {
    const file = path.join(folder, `${base}${n > 1 ? ` ${n}` : ''}.mp4`)
    try {
      await fs.writeFile(file, data, { flag: 'wx' })
      return file
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
    }
  }
}

export function registerExportIpc() {
  ipcMain.handle('preview:beginExport', () => {
    endActivity()
    endActivity = beginActivity('Exporting a video')
  })

  /** Without a video when making it didn't work. */
  ipcMain.handle('preview:endExport', async (_e, name: string, video?: Uint8Array) => {
    try {
      if (video) lastExport = await writeNew(app.getPath('downloads'), String(name), video)
      return { ok: true }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) }
    } finally {
      endActivity()
    }
  })

  ipcMain.handle('preview:showExport', () => {
    if (lastExport) shell.showItemInFolder(lastExport)
  })
}

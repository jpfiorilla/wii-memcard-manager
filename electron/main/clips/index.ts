/**
 * Clips: press D-pad right in a game, and what just happened is kept. They play in the window like scenarios do, but never
 * go on the memory card.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { BrowserWindow, ipcMain } from 'electron'
import type { Config } from '../clipper/config'
import { listReplays } from '../clipper/watcher'
import { track } from '../usage'
import { asRecording, clipIdOf } from './ids'
import { makeClips } from './make'
import { dropDeleted, readClips, renameClip, setDeleted, wasLookedAt, type Clip } from './store'

function changed() {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send('clips:changed')
}

/** One replay at a time, so the same one is never looked through twice at once. */
let last: Promise<unknown> = Promise.resolve()

/** The clips in a finished game. Never throws. */
export function clipsFrom(replay: string, config: Config): Promise<Clip[]> {
  const mine = last.then(async () => {
    try {
      const { size } = await fs.stat(replay)
      if (await wasLookedAt(replay, size)) return []
      const made = await makeClips(replay, config)
      if (made.length) {
        track('flow', 'D-pad right clips made', `${made.length}`)
        console.log(`[clips] ${made.map((c) => c.name).join(', ')} from ${path.basename(replay)}`)
        changed()
      }
      return made
    } catch (e) {
      console.warn(`[clips] ${path.basename(replay)}: ${e instanceof Error ? e.message : String(e)}`)
      return []
    }
  })
  last = mine
  return mine
}

/** Games from before there were clips, or played while the app was closed. */
export async function catchUp(config: Config) {
  await dropDeleted()
  const settledBefore = Date.now() - config.stalledSeconds * 1000
  // Newest first, since those are the ones you'd look for.
  for (const replay of listReplays(config.watchDir).reverse()) {
    const st = await fs.stat(replay).catch(() => null)
    if (st && st.mtimeMs < settledBefore) await clipsFrom(replay, config)
  }
}

const idsIn = (paths: string[]) => paths.flatMap((p) => clipIdOf(p) ?? [])

export function registerClipsIpc() {
  ipcMain.handle('clips:list', async () => (await readClips()).map(asRecording))
  ipcMain.handle('clips:rename', (_e, at: string, name: string) => renameClip(clipIdOf(at) ?? '', String(name).trim()).then(changed))
  ipcMain.handle('clips:delete', (_e, paths: string[]) => setDeleted(idsIn(paths), true).then(changed))
  ipcMain.handle('clips:restore', (_e, paths: string[]) => setDeleted(idsIn(paths), false).then(changed))
}

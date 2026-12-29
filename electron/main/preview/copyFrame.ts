import { ClipboardItem, clipboard, ipcMain, type Rectangle } from 'electron'

/** Puts that part of the window on the clipboard, as sharp as it is on the screen. */
export function registerCopyFrameIpc() {
  ipcMain.handle('preview:copyFrame', async ({ sender }, at: Rectangle) => {
    try {
      const zoom = sender.getZoomFactor()
      const [left, top, right, bottom] = [at.x, at.y, at.x + at.width, at.y + at.height].map((n) => Math.round(n * zoom))
      const picture = await sender.capturePage({ x: left, y: top, width: right - left, height: bottom - top })
      if (picture.isEmpty()) throw new Error("The window couldn't be captured")
      await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(picture.toPNG())], { type: 'image/png' }) })])
      return { ok: true }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) }
    }
  })
}

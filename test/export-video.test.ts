import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: {}, ipcMain: {}, shell: {} }))
const { writeNew } = await import('../electron/main/preview/exportIpc')

it('never replaces a video, and leaves out what a file name can’t have', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'export-'))
  const names = []
  for (const name of ['roy BF 0.15', 'roy BF 0.15', 'a/b:c']) names.push(path.basename(await writeNew(dir, name, new Uint8Array([1]))))
  expect(names).toEqual(['roy BF 0.15.mp4', 'roy BF 0.15 2.mp4', 'a b c.mp4'])
  fs.rmSync(dir, { recursive: true })
})

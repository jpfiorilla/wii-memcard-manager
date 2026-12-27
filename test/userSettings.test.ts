import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, it, vi } from 'vitest'

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'settings-'))
vi.mock('electron', () => ({ app: { getPath: () => userData } }))
const { mergeUserSettings, readUserSettings } = await import('../electron/main/userSettings')
const { enqueuePendingSd, peekPendingSdAll, removePendingByLocalPath } = await import('../electron/main/pendingSdQueue')

const playlist = (n: number) => ({ id: `yours:${n}`, name: `${n}`, matchups: [], order: 'newest' as const, count: 25 })

it('loses nothing when many things change at once, and can always be read meanwhile', async () => {
  await mergeUserSettings({ gciFolder: '/scenarios' })
  const read: (string | null)[] = []
  await Promise.all([
    ...Array.from({ length: 20 }, (_, n) => mergeUserSettings((now) => ({ customPlaylists: [...now.customPlaylists, playlist(n)] }))),
    ...Array.from({ length: 20 }, async () => read.push((await readUserSettings()).gciFolder)),
    mergeUserSettings({ mainCharacter: 9 }),
  ])
  expect(await readUserSettings()).toMatchObject({ gciFolder: '/scenarios', mainCharacter: 9, customPlaylists: Array.from({ length: 20 }, (_, n) => ({ name: `${n}` })) })
  expect(new Set(read)).toEqual(new Set(['/scenarios']))
  expect(fs.readdirSync(userData)).toEqual(['memcard-user-settings.json'])
})

it('drops settings that are gone, and leaves out what is undefined', async () => {
  const file = path.join(userData, 'memcard-user-settings.json')
  fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf8')), rawPath: '/old.raw' }))
  await mergeUserSettings({ gciFolder: undefined, mainCharacter: null })
  expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toMatchObject({ gciFolder: '/scenarios', mainCharacter: null })
  expect(fs.readFileSync(file, 'utf8')).not.toContain('rawPath')
})

it('keeps the line for the SD card straight', async () => {
  const card = (n: number) => ({ localPath: `/${n}.raw`, fileName: `${n}.raw` })
  await Promise.all([1, 2, 3].map((n) => enqueuePendingSd(card(n))).concat(removePendingByLocalPath('/2.raw')))
  expect((await peekPendingSdAll()).map((c) => c.fileName)).toEqual(['1.raw', '3.raw'])
})

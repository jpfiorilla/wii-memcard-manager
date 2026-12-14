import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-'))
vi.mock('electron', () => ({
  app: { getPath: () => dir, getVersion: () => '9.9.9', on: () => {} },
  ipcMain: { handle: () => {}, on: () => {} },
}))

const usage = await import('../electron/main/usage')

describe('usage metrics', () => {
  it('counts uses, lists never-used items, and writes the report', () => {
    usage.markSeen('click', ['Settings', 'Playlists > New playlist'])
    usage.track('click', 'Settings')
    usage.track('click', 'Settings')
    usage.track('flow', 'Kill combo clipped', '2')
    usage.flush()

    const summary = JSON.parse(fs.readFileSync(path.join(dir, 'usage', 'summary.json'), 'utf8'))
    expect(summary.items['click:Settings'].count).toBe(2)
    expect(summary.items['click:Playlists > New playlist'].count).toBe(0)

    const report = fs.readFileSync(usage.usageReportPath(), 'utf8')
    expect(report).toMatch(/Never used[\s\S]*Playlists > New playlist/)
    expect(report).toMatch(/2 {2}Settings/)

    const events = fs.readdirSync(path.join(dir, 'usage')).find((f) => f.startsWith('events-'))!
    expect(fs.readFileSync(path.join(dir, 'usage', events), 'utf8').trim().split('\n')).toHaveLength(3)
  })

  it('wraps menu clicks with stable ids', () => {
    let clicked = false
    const [item] = usage.instrumentMenu([{ label: 'Play Latest Clips (3, 2026-12-13)', click: () => (clicked = true) }])
    item.click!({ checked: false } as never, undefined, {} as never)
    usage.flush()
    const summary = JSON.parse(fs.readFileSync(path.join(dir, 'usage', 'summary.json'), 'utf8'))
    expect(clicked).toBe(true)
    expect(summary.items['menu:Play Latest Clips'].count).toBe(1)
  })
})

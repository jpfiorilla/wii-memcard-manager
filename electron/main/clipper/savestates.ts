/**
 * D-pad-down savestates: after a game ends, every time you pressed the clip button (D-pad down by
 * default) becomes a TM-CE savestate .gci of the seconds before the press, written into the app's
 * GCI folder. The folder watch then rebuilds the card, so the next TM Sync puts it on the Wii.
 * The .gci itself is written by the bundled slp-savestates helper (native/slp-savestates, built on
 * Aitch's tm_replay, the library Melee Improover uses).
 */
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
import type { Config } from './config'

export type SavestateResult = { frame: number; file?: string; name?: string; error?: string }

const exeName = process.platform === 'win32' ? 'slp-savestates.exe' : 'slp-savestates'

export function savestateHelperPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'slp-savestates', exeName)
    : path.join(process.env.APP_ROOT ?? '', 'build', 'slp-savestates', exeName)
}

/**
 * Writes a savestate for each clip-button press by you in `replay` into `gciFolder`. Resolves to
 * one entry per press (with an error for presses tm_replay couldn't export, e.g. mid special move).
 */
export function makeSavestates(replay: string, gciFolder: string, config: Config): Promise<SavestateResult[]> {
  const s = config.savestates
  const code = config.me.connectCodes[0]
  if (!code) return Promise.reject(new Error('set me.connectCodes in clip settings so the app knows which player is you'))
  const helper = savestateHelperPath()
  if (!fs.existsSync(helper)) return Promise.reject(new Error(`savestate helper missing at ${helper}`))
  const args = ['--slp', replay, '--out', gciFolder, '--code', code, '--frames', String(s.frames), '--slots', String(s.slots), '--button', s.button]
  return new Promise((resolve, reject) => {
    execFile(helper, args, { timeout: 60_000 }, (err, stdout, stderr) => {
      if (err) {
        const msg = stderr.trim() || err.message
        // A game you're not in (e.g. a friend on your Wii) has nothing to save.
        if (/is not in this game|not a 1v1 game/.test(msg)) return resolve([])
        return reject(new Error(msg))
      }
      const results: SavestateResult[] = []
      for (const line of stdout.split('\n')) {
        if (!line.trim()) continue
        try {
          results.push(JSON.parse(line) as SavestateResult)
        } catch {
          /* ignore stray output */
        }
      }
      resolve(results)
    })
  })
}

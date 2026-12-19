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
import type { Ledger } from './replayBatch'

export type SavestateResult = { frame: number; file?: string; name?: string; error?: string }

const exeName = process.platform === 'win32' ? 'slp-savestates.exe' : 'slp-savestates'

export function savestateHelperPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'slp-savestates', exeName)
    : path.join(process.env.APP_ROOT ?? '', 'build', 'slp-savestates', exeName)
}

const ledgerFile = () => path.join(app.getPath('userData'), 'savestate-ledger.json')

/** Which replays have had their savestates made (see replayBatch.ts). */
export function readLedger(): Ledger {
  try {
    return JSON.parse(fs.readFileSync(ledgerFile(), 'utf8')) as Ledger
  } catch {
    return {}
  }
}

function recordInLedger(replay: string, made: number) {
  try {
    const ledger = readLedger()
    ledger[replay] = { size: fs.statSync(replay).size, made, at: new Date().toISOString() }
    const tmp = `${ledgerFile()}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(ledger))
    fs.renameSync(tmp, ledgerFile())
  } catch (e) {
    console.warn('[clipper] could not update savestate-ledger.json', e)
  }
}

function runHelper(args: string[]): Promise<{ ok: true; stdout: string } | { ok: false; msg: string }> {
  return new Promise((resolve) => {
    execFile(savestateHelperPath(), args, { timeout: 60_000 }, (err, stdout, stderr) => {
      if (err) resolve({ ok: false, msg: stderr.trim() || err.message })
      else resolve({ ok: true, stdout })
    })
  })
}

/**
 * Writes a savestate for each clip-button press by you in `replay` into `gciFolder`. Resolves to
 * one entry per press (with an error for presses tm_replay couldn't export, e.g. mid special move).
 * Each of your connect codes is tried in turn. The new files get the game's time as their
 * modified time, so savestates from old replays sort by when the game was played, not when they
 * were made (the Latest playlist and the folder organizer go by it).
 */
export async function makeSavestates(replay: string, gciFolder: string, config: Config): Promise<SavestateResult[]> {
  const s = config.savestates
  const codes = config.me.connectCodes.filter((c) => c.length > 0)
  if (!codes.length) throw new Error('set me.connectCodes in clip settings so the app knows which player is you')
  const helper = savestateHelperPath()
  if (!fs.existsSync(helper)) throw new Error(`savestate helper missing at ${helper}`)
  for (const code of codes) {
    const args = ['--slp', replay, '--out', gciFolder, '--code', code, '--frames', String(s.frames), '--slots', String(s.slots), '--button', s.button]
    const r = await runHelper(args)
    if (!r.ok) {
      // A game you're not in (e.g. a friend on your Wii) has nothing to save.
      if (/is not in this game/.test(r.msg)) continue
      if (/not a 1v1 game/.test(r.msg)) break
      throw new Error(r.msg)
    }
    const results: SavestateResult[] = []
    for (const line of r.stdout.split('\n')) {
      if (!line.trim()) continue
      try {
        results.push(JSON.parse(line) as SavestateResult)
      } catch {
        /* ignore stray output */
      }
    }
    const playedAt = fs.statSync(replay).mtime
    await Promise.all(results.map((res) => (res.file ? fs.promises.utimes(res.file, new Date(), playedAt).catch(() => {}) : null)))
    recordInLedger(replay, results.filter((x) => x.file).length)
    return results
  }
  recordInLedger(replay, 0)
  return []
}

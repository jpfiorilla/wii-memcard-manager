import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
import type { Ledger } from './replayBatch'

const ledgerFile = () => path.join(app.getPath('userData'), 'savestate-ledger.json')

/** Which replays have had their savestates made (see replayBatch.ts). */
export function readLedger(): Ledger {
  try {
    return JSON.parse(fs.readFileSync(ledgerFile(), 'utf8')) as Ledger
  } catch {
    return {}
  }
}

export function recordInLedger(replay: string, made: number) {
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

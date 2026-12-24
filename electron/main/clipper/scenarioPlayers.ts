import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
import { filenameString } from '../gcmemcard/dentry'
import { parseGciFile } from '../gcmemcard/gci'
import type { WhoPlayed } from './whoPlayed'

/** By the save's own id (`Recording.id`), so it survives renaming and filing. */
export type ScenarioPlayers = Record<string, WhoPlayed & { replay: string }>

const playersFile = () => path.join(app.getPath('userData'), 'scenario-players.json')

/** Remembers who played in the game these scenarios were made from. Never throws. */
export function rememberPlayers(gciPaths: string[], who: WhoPlayed | null, replay: string) {
  if (!who || !gciPaths.length) return
  try {
    const file = playersFile()
    const all: ScenarioPlayers = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as ScenarioPlayers) : {}
    for (const gciPath of gciPaths) {
      const gci = parseGciFile(fs.readFileSync(gciPath))
      if (gci.ok) all[filenameString(gci.value.dentry)] = { ...who, replay: path.basename(replay) }
    }
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(all))
    fs.renameSync(`${file}.tmp`, file)
  } catch (e) {
    console.warn(`[clipper] could not keep who played in ${path.basename(replay)}`, e)
  }
}

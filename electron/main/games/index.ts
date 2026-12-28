/** Whole games, from the replays in the folder the app watches: which are yours, how they went, and making things out of them. */
import fs from 'node:fs/promises'
import path from 'node:path'
import { setImmediate } from 'node:timers/promises'
import { BrowserWindow, ipcMain, shell } from 'electron'
import { stageShort } from '../assistant/stages'
import { during } from '../activity'
import type { Config } from '../clipper/config'
import { localTime } from '../clipper/localTime'
import { findMeFast, makeSavestates } from '../clipper/savestates'
import { listReplays } from '../clipper/watcher'
import { changed as clipsChanged } from '../clips'
import { FIRST, pressesIn } from '../clips/find'
import { asRecording as clipAsRecording } from '../clips/ids'
import { idOf, makeClipAt, makeClipOf } from '../clips/make'
import { shortName } from '../clips/names'
import { playlistsChanged } from '../memcard/broadcast'
import { scheduleAutoBatch } from '../memcard/build'
import { track } from '../usage'
import { readUserSettings } from '../userSettings'
import { asRecording, gameIdOf } from './ids'
import { readOpenings } from './openings'
import { courseOf } from './read'
import { gameWith, keep, readGames, save, tidy, wasRead, type Game } from './store'

function changed() {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send('games:changed')
}

/** Shorter than this with nobody dying, it was a handwarmer or a mistake on the stage select. */
const SHORTEST = 30 * 60

export async function readGame(replay: string, slp: Buffer, config: Config): Promise<Game | null> {
  const me = await findMeFast(replay, config, () => {
    const { down } = pressesIn(slp)
    return (port) => down.filter((p) => p.player === port).length
  })
  const course = me && courseOf(slp, me.you.playerIndex, me.them.playerIndex)
  if (!me || !course || (course.length < SHORTEST && !course.stocks.some((s) => s.isLost))) return null
  const side = (p: typeof me.you) => ({ port: p.playerIndex, ckind: p.characterId ?? 0, costume: p.characterColor ?? 0 })
  const day = me.startAt && localTime(me.startAt)?.slice(0, 10)
  return {
    ...course,
    id: idOf(replay, 'game'),
    replay,
    name: [shortName(me.them.characterId ?? 0), stageShort(me.stage), day].filter(Boolean).join(' '),
    at: me.startAt ? Date.parse(me.startAt) : (await fs.stat(replay)).mtimeMs - (course.length / 60) * 1000,
    stage: me.stage,
    you: side(me.you),
    them: side(me.them),
    ...(me.against && { against: me.against }),
  }
}

/** True when there's something new to say. Never throws. */
async function look(replay: string, config: Config): Promise<boolean> {
  try {
    const { size } = await fs.stat(replay)
    if (await wasRead(replay, size)) return false
    const game = await readGame(replay, await fs.readFile(replay), config)
    await keep(replay, { size, game })
    return game !== null
  } catch (e) {
    console.warn(`[games] ${path.basename(replay)}: ${e instanceof Error ? e.message : String(e)}`)
    return false
  }
}

/** A game that just ended. */
export async function gameEnded(replay: string, config: Config) {
  if (!(await look(replay, config))) return
  await save()
  changed()
}

/** So the first ones show up right away, and it isn't sent hundreds of times. */
const SAY_EVERY = 25

let isCatchingUp = false
/** Every other game in the folder, newest first. */
export async function catchUpOnGames(config: Config) {
  if (isCatchingUp) return
  isCatchingUp = true
  try {
    const replays = listReplays(config.watchDir).reverse()
    const there = new Set(replays)
    // A folder that isn't there right now, like one on a drive, doesn't mean the games are gone.
    await tidy(JSON.stringify([config.me, (await readUserSettings()).mainCharacter]), (r) => !replays.length || there.has(r))
    const settledBefore = Date.now() - config.stalledSeconds * 1000
    let found = 0
    for (const replay of replays) {
      const st = await fs.stat(replay).catch(() => null)
      if (!st || st.mtimeMs >= settledBefore) continue
      if ((await look(replay, config)) && ++found % SAY_EVERY === 1) changed()
      // The window gets a turn between two.
      await setImmediate()
    }
    await save()
    changed()
  } finally {
    isCatchingUp = false
  }
}

type Made = { ok: true; to: 'scenarios' | 'clips'; path: string; name: string } | { ok: false; error: string }
/** Counted from 0, `to` left out, the way the player counts. */
type Part = { from: number; to: number }

async function make(to: 'scenarios' | 'clips', at: string, frame: number, part: Part | null, config: Config | null): Promise<Made> {
  const game = await gameWith(gameIdOf(at) ?? '')
  if (!config || !game) return { ok: false, error: 'Auto-Improover is not set up' }
  try {
    await fs.access(game.replay).catch(() => Promise.reject(new Error('The replay is gone')))
    const [now, from, last] = [frame, part?.from ?? 0, (part?.to ?? 1) - 1].map((f) => f + FIRST)
    if (to === 'clips') {
      const clip = part ? await makeClipOf(game.replay, config, from, last) : await makeClipAt(game.replay, config, now, now)
      if (!clip) return { ok: false, error: "There's nothing to keep there" }
      clipsChanged()
      track('flow', 'Clip made from a game', part ? 'a part' : 'a stock')
      return { ok: true, to, path: clipAsRecording(clip).path, name: clip.name }
    }
    const { gciFolder } = await readUserSettings()
    if (!gciFolder) return { ok: false, error: 'Pick a scenarios folder first' }
    const end = part ? last : now
    const { results, skipped } = await during('Making a scenario', () => makeSavestates(game.replay, gciFolder, config, { at: end, frames: part ? last - from : config.savestates.frames, named: end }))
    const made = results.find((r) => r.file)
    if (!made) return { ok: false, error: results.find((r) => r.error)?.error ?? skipped ?? 'It could not be made' }
    track('flow', 'Scenario made from a game', part ? 'a part' : 'a frame')
    scheduleAutoBatch(gciFolder)
    playlistsChanged()
    return { ok: true, to, path: made.file!, name: made.name ?? path.basename(made.file!, '.gci') }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

export function registerGamesIpc(getConfig: () => Config | null) {
  ipcMain.handle('games:list', async () => (await readGames()).map(asRecording))
  ipcMain.handle('games:make', (_e, to: 'scenarios' | 'clips', at: string, frame: number, part: Part | null) => make(to, at, frame, part, getConfig()))
  ipcMain.handle('games:openings', async (_e, at: string) => {
    const game = await gameWith(gameIdOf(at) ?? '')
    try {
      if (!game) throw new Error('The replay is gone')
      await fs.access(game.replay).catch(() => Promise.reject(new Error('The replay is gone')))
      return { ok: true, ...readOpenings(game.replay, game.stage, game.you.port, game.them.port) }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) }
    }
  })
  ipcMain.handle('games:showReplay', async (_e, at: string) => {
    const game = await gameWith(gameIdOf(at) ?? '')
    if (game) shell.showItemInFolder(game.replay)
  })
}

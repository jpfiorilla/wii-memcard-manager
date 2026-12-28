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
import { recordInLedger } from './ledger'
import { rememberMotion } from '../preview'
import { characters } from '@slippi/slippi-js'
import { SlippiGame } from '@slippi/slippi-js/node'
import { identifyMe, type ReplayPlayer } from './identify'
import { localTime } from './localTime'
import { readUserSettings } from '../userSettings'
import { readTags, tagsWithYou } from './playerTags'
import { rememberPlayers } from './scenarioPlayers'
import { whoPlayed, type PlayerNames, type WhoPlayed } from './whoPlayed'

export type SavestateResult = { frame: number; file?: string; name?: string; error?: string }

const exeName = process.platform === 'win32' ? 'slp-savestates.exe' : 'slp-savestates'

export function savestateHelperPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'slp-savestates', exeName)
    : path.join(process.env.APP_ROOT ?? '', 'build', 'slp-savestates', exeName)
}

function runHelper(args: string[]): Promise<{ ok: true; stdout: string } | { ok: false; msg: string }> {
  return new Promise((resolve) => {
    execFile(savestateHelperPath(), args, { timeout: 60_000 }, (err, stdout, stderr) => {
      if (err) resolve({ ok: false, msg: stderr.trim() || err.message })
      else resolve({ ok: true, stdout })
    })
  })
}

/** The same without going through every frame, for reading many at once. `pressesOf` counts a port's D-pad down. */
export async function findMeFast(replay: string, config: Config, pressesOf: () => (port: number) => number) {
  const game = new SlippiGame(replay)
  const settings = game.getSettings()
  const players = settings?.players ?? []
  if (!settings || players.length !== 2) return null
  const tags = readTags(replay, players)
  const { mainCharacter, mainCostume } = await readUserSettings()
  const presses = pressesOf()
  const read = players.map((p): ReplayPlayer => asReplayPlayer(p, tags, presses(p.playerIndex)))
  const me = identifyMe(read, config.me, mainCharacter === null ? undefined : characters.getCharacterName(mainCharacter), mainCostume)
  if ('error' in me) return null
  const metadata = game.getMetadata()
  const names = whoPlayed(players, metadata?.players, me.playerIndex, tagsWithYou(tags, me.playerIndex, config.me.tag))
  return { you: players.find((p) => p.playerIndex === me.playerIndex)!, them: players.find((p) => p.playerIndex !== me.playerIndex)!, stage: settings.stageId ?? 0, startAt: metadata?.startAt ?? null, against: names?.opponent }
}

type SettingsPlayer = { playerIndex: number; characterId?: number | null; characterColor?: number | null; nametag?: string | null; connectCode?: string | null }
const asReplayPlayer = (p: SettingsPlayer, tags: Record<number, string>, presses: number): ReplayPlayer => ({
  playerIndex: p.playerIndex,
  character: p.characterId == null ? '' : characters.getCharacterName(p.characterId),
  costume: p.characterColor ?? 0,
  tag: tags[p.playerIndex] ?? '',
  nametag: p.nametag ?? '',
  connectCode: p.connectCode ?? '',
  presses,
})

const BUTTON_BITS: Record<Config['savestates']['button'], number> = {
  'dpad-left': 0x0001,
  'dpad-right': 0x0002,
  'dpad-down': 0x0004,
}

/** The two players in a replay, with how often each pressed the clip button, and when it was played. */
function readReplay(replay: string, button: Config['savestates']['button'], myTag: string | undefined): {
  players: ReplayPlayer[]
  startAt: string | null
  whoPlayed: (you: number) => WhoPlayed | null
} {
  const game = new SlippiGame(replay)
  const players = game.getSettings()?.players ?? []
  const frames = game.getFrames()
  const last = game.getLatestFrame()?.frame ?? -123
  const bit = BUTTON_BITS[button]
  const tags = readTags(replay, players)
  const read = players.map((p) => {
    let presses = 0
    let wasDown = false
    for (let i = -123; i <= last; i++) {
      const isDown = ((frames[i]?.players?.[p.playerIndex]?.pre?.physicalButtons ?? 0) & bit) !== 0
      if (isDown && !wasDown) presses++
      wasDown = isDown
    }
    return asReplayPlayer(p, tags, presses)
  })
  const metadata = game.getMetadata()
  return { players: read, startAt: metadata?.startAt ?? null, whoPlayed: (you) => whoPlayed(players, metadata?.players, you, tagsWithYou(tags, you, myTag)) }
}

/** The day a savestate was made, for its file name. TM-CE and file names both rule out "/". */
const stampFor = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

type Me = { playerIndex: number; startAt: string | null; whoPlayed: WhoPlayed | null; against?: PlayerNames } | { error: string }

/** Which player in a replay is you, and who you played. */
export async function findMe(replay: string, button: Config['savestates']['button'], config: Config): Promise<Me> {
  const { players, startAt, whoPlayed } = readReplay(replay, button, config.me.tag)
  const { mainCharacter, mainCostume } = await readUserSettings()
  const me = identifyMe(players, config.me, mainCharacter === null ? undefined : characters.getCharacterName(mainCharacter), mainCostume)
  if ('error' in me) return me
  const who = whoPlayed(me.playerIndex)
  return { ...me, startAt, whoPlayed: who, against: who?.opponent }
}

export type SavestateOutcome = {
  results: SavestateResult[]
  /** Why the game had nothing to save for you (not your game, no presses); undefined when it did. */
  skipped?: string
}

/**
 * Writes a savestate for each clip-button press by you in `replay` into `gciFolder`: one result
 * per press, with an error for presses tm_replay couldn't export (e.g. mid special move). Which
 * player is you comes from identify.ts, so offline games without connect codes work too. Files
 * `only` makes one that ends on a frame of your choice instead, named after another, both counted like Slippi. Files
 * are named after the savestate and the day they were made ("falco FoD 2.22 - 2026-12-18.gci").
 */
export async function makeSavestates(replay: string, gciFolder: string, config: Config, only?: { at: number; frames: number; named: number }): Promise<SavestateOutcome> {
  const s = config.savestates
  const helper = savestateHelperPath()
  if (!fs.existsSync(helper)) throw new Error(`scenario maker missing at ${helper}`)
  const me = await findMe(replay, s.button, config)
  if ('error' in me) {
    if (!only) recordInLedger(replay, 0)
    return { results: [], skipped: me.error }
  }
  const args = [
    '--slp', replay, '--out', gciFolder, '--port', String(me.playerIndex),
    '--frames', String(only?.frames ?? s.frames), '--slots', String(s.slots), '--button', s.button, '--stamp', stampFor(new Date()),
  ]
  if (only) args.push('--at', String(only.at), '--named', String(only.named))
  const playedAt = me.startAt && localTime(me.startAt)
  if (playedAt) args.push('--time', playedAt)
  const r = await runHelper(args)
  if (!r.ok) throw new Error(r.msg)
  const results: SavestateResult[] = []
  for (const line of r.stdout.split('\n')) {
    if (!line.trim()) continue
    try {
      results.push(JSON.parse(line) as SavestateResult)
    } catch {
      /* ignore stray output */
    }
  }
  const files = results.flatMap((x) => (x.file ? [x.file] : []))
  // The ledger is for which games had their presses made already.
  if (!only) recordInLedger(replay, files.length)
  rememberPlayers(files, me.whoPlayed, replay)
  await rememberMotion(files, replay)
  return { results, skipped: results.length ? undefined : 'no clip button presses' }
}

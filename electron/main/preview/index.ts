/**
 * Previews of what a savestate is: a still of its first moment for any .gci, and a loop when the
 * replay it came from is known. Movement is kept in <userData>/previews/, keyed by the .gci's
 * contents so renaming or filing it away doesn't lose it.
 */
import crypto from 'node:crypto'
import { existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { app, ipcMain } from 'electron'
import { decodeTmceExportHeader } from '../gcmemcard/tmceExportHeader'
import { readUserSettings } from '../userSettings'
import { sharing } from '../shared'
import { isTrashed, trashedFile } from '../trash/store'
import { track } from '../usage'
import { writeWhole } from '../wholeFile'
import { readLedger } from '../clipper/ledger'
import { replayNameOf } from '../clipper/scenarioPlayers'
import { clipIdOf } from '../clips/ids'
import { clipWith, readClipMotion } from '../clips/store'
import { gameIdOf } from '../games/ids'
import { sceneOfGame } from '../games/scene'
import { gameWith } from '../games/store'
import { ArtStore } from './art'
import { readInputs } from './inputs'
import { FALLS, lacksStage, motionFromFrames, readReplayFrames, withStage, type Motion } from './motion'
import { hasMovingParts } from './movingStages'
import { readSavestate, type Savestate } from './readSavestate'
import { likelyReplays } from './likelyReplays'
import { buildScene, type Scene } from './scene'
import { registerCopyFrameIpc } from './copyFrame'
import { ghostOf, type Who } from './whatIf'
import { isMove, type Ghost } from '../../../src/components/preview/tries'

type PreviewResult = { ok: true; scene: Scene } | { ok: false; error: string }

const motionDir = () => path.join(app.getPath('userData'), 'previews')
const motionFile = (gci: Uint8Array) =>
  path.join(motionDir(), `${crypto.createHash('sha1').update(gci).digest('hex')}.json`)

let art: ArtStore | null = null
export const artStore = () => (art ??= new ArtStore(path.join(app.getPath('userData'), 'preview-art')))

const saveMotion = (file: string, motion: Motion) => writeWhole(file, JSON.stringify(motion))

/** Called right after savestates are made from `replay`, while it's certainly still there. Never throws. */
export async function rememberMotion(gciPaths: string[], replay: string) {
  if (!gciPaths.length) return
  try {
    const frames = readReplayFrames(replay)
    for (const gciPath of gciPaths) {
      const gci = await fs.readFile(gciPath)
      const save = readSavestate(gci)
      const motion = save && motionFromFrames(frames, save)
      if (motion) await saveMotion(motionFile(gci), motion)
      else console.warn(`[preview] no movement found for ${path.basename(gciPath)} in ${path.basename(replay)}`)
    }
  } catch (e) {
    console.warn(`[preview] could not keep movement from ${path.basename(replay)}`, e)
  }
}

/** Keep a savestate's movement when its contents change but the moment in it doesn't (a rename). */
export async function carryMotion(before: Uint8Array, after: Uint8Array) {
  await fs.copyFile(motionFile(before), motionFile(after)).catch(() => null)
}

/** Savestates already looked up this run without finding their replay. */
const noReplay = new Set<string>()

const finding = sharing<Motion | null>()
const findMotion = (gci: Buffer, gciPath: string, save: Savestate) => finding(motionFile(gci), () => lookForMotion(motionFile(gci), gciPath, save))

async function lookForMotion(file: string, gciPath: string, save: Savestate): Promise<Motion | null> {
  let kept: Motion | null = null
  try {
    kept = JSON.parse(await fs.readFile(file, 'utf8')) as Motion
    if (kept.hasLCancels && kept.hasFalls === FALLS) {
      if (!lacksStage(kept, save.stage)) return kept
      const whole = withStage(kept, save.stage, save.frame, null)
      if (whole !== kept) {
        await saveMotion(file, whole)
        return whole
      }
    }
    // Kept before there was all of this, so read its replay again if it's still there.
  } catch {
    /* made before previews existed, or by hand */
  }
  if (noReplay.has(file)) return kept
  const madeAt = (await fs.stat(gciPath)).mtimeMs
  for (const replay of likelyReplays(readLedger(), madeAt)) {
    try {
      const motion = motionFromFrames(readReplayFrames(replay), save)
      if (!motion) continue
      await saveMotion(file, motion)
      return motion
    } catch {
      /* replay moved or unreadable */
    }
  }
  noReplay.add(file)
  return kept
}

/** Replays that could be the one it's from. The first is the one it was made from, when that was written down. */
export async function replaysFor(id: string, gciPath: string): Promise<string[]> {
  const ledger = readLedger()
  const name = replayNameOf(id)
  const known = Object.keys(ledger).filter((replay) => path.basename(replay) === name)
  return [...new Set([...known, ...likelyReplays(ledger, (await fs.stat(gciPath)).mtimeMs)])].filter((replay) => existsSync(replay))
}
/** Whether its movement is kept here. */
export const hasMotion = async (gciPath: string) => existsSync(motionFile(await fs.readFile(gciPath)))

/** Everything that's known about a scenario's file. Null when it can't be read. */
export async function readScenarioFile(gciPath: string) {
  const gci = await fs.readFile(gciPath)
  const save = readSavestate(gci)
  if (!save) return null
  const header = decodeTmceExportHeader(gci)
  return { save, motion: await findMotion(gci, gciPath, save), inputs: readInputs(gci), hmnCostume: header?.hmnCostume ?? 0, cpuCostume: header?.cpuCostume ?? 0 }
}

/** A clip has everything with it already. */
async function sceneOfClip(id: string, still: boolean, isWhole: boolean): Promise<PreviewResult> {
  const { base, motion, inputs } = await readClipMotion(id, isWhole)
  return { ok: true, scene: still ? await buildScene(base, motion.frames.slice(0, 1), artStore()) : await buildScene(base, motion.frames, artStore(), inputs, motion.around) }
}

async function sceneOf(gciPath: string, still: boolean, isWhole = false): Promise<PreviewResult> {
  const clip = clipIdOf(gciPath)
  if (clip) return sceneOfClip(clip, still, isWhole)
  const gameId = gameIdOf(gciPath)
  if (gameId) {
    const game = await gameWith(gameId)
    if (!game || !existsSync(game.replay)) return { ok: false, error: 'The replay is gone' }
    return { ok: true, scene: await sceneOfGame(game, artStore()) }
  }
  const { gciFolder } = await readUserSettings()
  const trashed = isTrashed(gciPath) ? await trashedFile(gciPath) : null
  const resolved = trashed ?? path.resolve(gciPath)
  if (!trashed && (!gciFolder || path.relative(gciFolder, resolved).startsWith('..') || path.extname(resolved).toLowerCase() !== '.gci')) {
    return { ok: false, error: 'Not in the scenarios folder' }
  }
  const gci = await fs.readFile(resolved)
  const save = readSavestate(gci)
  if (!save) return { ok: false, error: "Can't read this scenario" }
  // The savestate doesn't say where the moving parts of a stage were.
  const found = still && !hasMovingParts(save.stage) ? null : await findMotion(gci, resolved, save)
  const motion = still ? null : found
  const frames = motion?.frames ?? [{ hmn: save.hmn, cpu: save.cpu, moved: found?.frames[0].moved }]
  const header = decodeTmceExportHeader(gci)
  const base = {
    stage: save.stage,
    hmn: save.hmn[0].ckind,
    cpu: save.cpu[0].ckind,
    hmnCostume: header?.hmnCostume ?? 0,
    cpuCostume: header?.cpuCostume ?? 0,
  }
  return { ok: true, scene: await buildScene(base, frames, artStore(), motion && readInputs(gci), motion?.around) }
}

/** The whole clip, for talking about it. Null when there's no movement or frame data to go by. */
export async function readClip(gciPath: string): Promise<Scene | null> {
  const r = await sceneOf(gciPath, false)
  return r.ok && r.scene.states ? r.scene : null
}

async function preview(gciPath: string, still: boolean, isWhole: boolean): Promise<PreviewResult> {
  try {
    const r = await sceneOf(gciPath, still, isWhole)
    if (r.ok && !still) track('view', r.scene.frames.length > 1 ? 'Savestate preview: loop' : 'Savestate preview: still')
    return r
  } catch (e) {
    console.warn(`[preview] ${path.basename(gciPath)}: ${e instanceof Error ? e.message : String(e)}`)
    return { ok: false, error: 'Preview unavailable' }
  }
}

/** The last clip something was tried in, since it's usually tried on many frames in a row. */
let tryingIn: { key: string; scene: Promise<Scene | null> } | null = null

async function whatIf(gciPath: string, who: Who, move: string, at: number): Promise<Ghost | null> {
  // Trimming a clip makes it another one.
  const trim = (await clipWith(clipIdOf(gciPath) ?? ''))?.trim
  const key = `${gciPath} ${trim?.from}-${trim?.to}`
  if (tryingIn?.key !== key) tryingIn = { key, scene: readClip(gciPath) }
  try {
    const scene = await tryingIn.scene
    return scene && isMove(move) && at >= 0 && at < scene.frames.length ? await ghostOf(scene, artStore(), who, move, at) : null
  } catch (e) {
    tryingIn = null
    console.warn(`[preview] could not try ${move} in ${path.basename(gciPath)}`, e)
    return null
  }
}

export function registerPreviewIpc() {
  registerCopyFrameIpc()
  ipcMain.handle('preview:whatIf', (_e, gciPath: string, who: Who, move: string, at: number) => whatIf(gciPath, who, move, at))
  ipcMain.handle('preview:get', (_e, gciPath: string, still?: boolean, isWhole?: boolean) => preview(gciPath, still === true, isWhole === true))
}

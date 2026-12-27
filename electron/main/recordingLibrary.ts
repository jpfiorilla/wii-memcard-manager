/**
 * Everything in the recordings folder that can go on a card: TM:CE recordings (root and subfolders
 * like `Falco/`, plus `archive/` when asked) with their opponent, and the game's own save.
 *
 * Reading a .gci from Google Drive is slow, so what each file holds is cached by path + mtime in
 * `recording-index.json`; the once-a-minute re-check then only lists and stats the folder.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { app } from 'electron'
import { dentryGameCodeString, filenameString } from './gcmemcard/dentry'
import { parseGciFile } from './gcmemcard/gci'
import { ckindName, decodeTmceExportHeader, opponentSide } from './gcmemcard/tmceExportHeader'
import { readSavestate, type FighterPose } from './preview/readSavestate'
import type { Recording, StartPose } from './playlists'
import { writeWhole } from './wholeFile'

type Indexed = {
  mtimeMs: number
  gameCode: string | null
  saveName: string
  /** Characters from the TM:CE header (null when unreadable). */
  hmn: number | null
  cpu: number | null
  /** Name in TM:CE's list; missing in indexes written before it was kept. */
  tmName?: string
  /** Missing in indexes written before AI apps could ask about them. */
  about?: { stage: number; date: string | null; hmn: StartPose | null; cpu: StartPose | null } | null
  /** The colors they're in; missing in indexes written before they were kept. */
  costumes?: { hmn: number; cpu: number }
}

export type GameSave = { path: string; mtimeMs: number; saveName: string }

export type Library = {
  recordings: Recording[]
  /** Newest copy of each game save (not a recording); always goes on the card. */
  gameSaves: GameSave[]
  archiveCount: number
}

const MAX_DEPTH = 3
const isArchiveDir = (name: string) => name.toLowerCase() === 'archive'
export const DELETED_ON_WII_DIR = 'Deleted on Wii'
const isSkippedDir = (name: string) =>
  name.startsWith('.') || name.toLowerCase() === 'backups' || name.toLowerCase() === DELETED_ON_WII_DIR.toLowerCase()

let index: Map<string, Indexed> | null = null
let indexDirty = false
const indexFile = () => path.join(app.getPath('userData'), 'recording-index.json')

async function loadIndex(): Promise<Map<string, Indexed>> {
  if (index) return index
  try {
    index = new Map(Object.entries(JSON.parse(await fs.readFile(indexFile(), 'utf-8')) as Record<string, Indexed>))
  } catch {
    index = new Map()
  }
  return index
}

async function saveIndex() {
  if (!index || !indexDirty) return
  indexDirty = false
  try {
    await writeWhole(indexFile(), JSON.stringify(Object.fromEntries(index)))
  } catch (e) {
    console.warn('[library] could not save recording-index.json', e)
  }
}

async function listGcis(dir: string, depth: number, inArchive: boolean, out: { path: string; inArchive: boolean }[]) {
  let entries
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (depth >= MAX_DEPTH || isSkippedDir(e.name)) continue
      await listGcis(p, depth + 1, inArchive || isArchiveDir(e.name), out)
    } else if (e.isFile() && e.name.toLowerCase().endsWith('.gci') && !e.name.startsWith('.')) {
      out.push({ path: p, inArchive })
    }
  }
}

const pose = (p: FighterPose): StartPose => ({
  character: ckindName(p.ckind),
  percent: Math.round(p.percent),
  x: Math.round(p.x),
  y: Math.round(p.y),
})

function readAbout(buf: Buffer): Indexed['about'] {
  const h = decodeTmceExportHeader(buf)
  if (!h) return null
  const two = (n: number) => String(n).padStart(2, '0')
  const save = readSavestate(buf)
  return {
    stage: h.stageExternal,
    date: h.date.month ? `${h.date.year}-${two(h.date.month)}-${two(h.date.day)}` : null,
    hmn: save ? pose(save.hmn[0]) : null,
    cpu: save ? pose(save.cpu[0]) : null,
  }
}

async function describe(file: string, mtimeMs: number): Promise<Indexed> {
  const buf = await fs.readFile(file)
  const parsed = parseGciFile(buf)
  if (!parsed.ok) return { mtimeMs, gameCode: null, saveName: '', hmn: null, cpu: null, tmName: '', about: null, costumes: { hmn: 0, cpu: 0 } }
  const h = decodeTmceExportHeader(buf)
  return {
    mtimeMs,
    gameCode: dentryGameCodeString(parsed.value.dentry),
    saveName: filenameString(parsed.value.dentry),
    hmn: h?.hmn ?? null,
    cpu: h?.cpu ?? null,
    tmName: h?.name.trim() ?? '',
    about: readAbout(buf),
    costumes: { hmn: h?.hmnCostume ?? 0, cpu: h?.cpuCostume ?? 0 },
  }
}

function toRecording(file: string, mtimeMs: number, { saveName, tmName, hmn, cpu, costumes, about }: Indexed, mainCharacter: number | null): Recording {
  const side = hmn === null || cpu === null ? null : opponentSide({ hmn, cpu }, mainCharacter)
  const you = about?.[side === 'hmn' ? 'cpu' : 'hmn']
  const them = about?.[side === 'hmn' ? 'hmn' : 'cpu']
  return {
    id: saveName,
    path: file,
    name: tmName || path.basename(file).replace(/\.gci$/i, ''),
    mtimeMs,
    opponent: side && (side === 'hmn' ? hmn : cpu),
    opponentCostume: side ? costumes?.[side] : undefined,
    stage: about?.stage ?? null,
    date: about?.date ?? null,
    start: you && them ? { you, them } : null,
  }
}

/** One file, wherever it is. Null when it isn't a save. */
export async function readRecording(file: string, mainCharacter: number | null): Promise<Recording | null> {
  const { mtimeMs } = await fs.stat(file)
  const info = await describe(file, mtimeMs)
  return info.gameCode ? toRecording(file, mtimeMs, info, mainCharacter) : null
}

export async function scanLibrary(
  root: string,
  opts: { includeArchive: boolean; mainCharacter: number | null; gameCode: string; onStep?: (s: string) => void },
): Promise<Library> {
  const idx = await loadIndex()
  const found: { path: string; inArchive: boolean }[] = []
  await listGcis(root, 0, false, found)

  const recordings: Recording[] = []
  const saves = new Map<string, GameSave>()
  let archiveCount = 0
  let read = 0
  for (const f of found) {
    let st
    try {
      st = await fs.stat(f.path)
    } catch {
      continue
    }
    let info = idx.get(f.path)
    if (!info || info.mtimeMs !== st.mtimeMs || info.tmName === undefined || info.about === undefined || info.costumes === undefined) {
      opts.onStep?.(`reading ${path.basename(f.path)} (${++read} new)`)
      try {
        info = await describe(f.path, st.mtimeMs)
      } catch {
        continue
      }
      idx.set(f.path, info)
      indexDirty = true
    }
    if (info.gameCode !== opts.gameCode) continue
    if (!info.saveName.startsWith('TMREC')) {
      const prev = saves.get(info.saveName)
      if (!prev || prev.mtimeMs < st.mtimeMs) saves.set(info.saveName, { path: f.path, mtimeMs: st.mtimeMs, saveName: info.saveName })
      continue
    }
    if (f.inArchive) {
      archiveCount++
      if (!opts.includeArchive) continue
    }
    recordings.push(toRecording(f.path, st.mtimeMs, info, opts.mainCharacter))
  }

  // Forget files that are gone so the index doesn't grow forever.
  const present = new Set(found.map((f) => f.path))
  for (const k of idx.keys()) {
    if (!present.has(k) && k.startsWith(root)) {
      idx.delete(k)
      indexDirty = true
    }
  }
  if (read > 0) console.log(`[library] read ${read} new or changed file(s) under ${root}`)
  await saveIndex()
  return { recordings, gameSaves: [...saves.values()], archiveCount }
}

/** Read this file again on the next scan even though its date is the same. */
export async function forgetIndexed(file: string) {
  if ((await loadIndex()).delete(file)) indexDirty = true
}

/** What the last scan learned about each .gci under `root`: its path and its save's identity. */
export async function indexedSaves(root: string): Promise<{ path: string; gameCode: string; saveName: string }[]> {
  const idx = await loadIndex()
  const prefix = root.endsWith(path.sep) ? root : root + path.sep
  return [...idx.entries()].flatMap(([p, info]) =>
    p.startsWith(prefix) && info.gameCode ? [{ path: p, gameCode: info.gameCode, saveName: info.saveName }] : [],
  )
}

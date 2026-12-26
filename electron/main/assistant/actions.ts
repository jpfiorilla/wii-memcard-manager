/** Carries out what an AI app asked for, with the same code the window uses. */
import { BrowserWindow } from 'electron'
import { z } from 'zod'
import { TOOLS, type ToolArgs, type ToolName } from '../../mcp/tools'
import { ckindFromName, ckindName } from '../gcmemcard/tmceExportHeader'
import {
  deletePlaylist,
  getPlaylistView,
  putBackRecording,
  readLibrary,
  renameRecording,
  savePlaylist,
  setActivePlaylist,
  trashRecording,
} from '../memcard'
import { selectRecordings, isCustomPlaylistId, type Recording } from '../playlists'
import { describeClip, lookAt } from '../chat/events'
import { howToAnswerInApp } from '../chat/prompt'
import { describeMoves } from '../chat/tools'
import { addNote, readNotes, readSettings } from '../chat/store'
import { readClip } from '../preview'
import { readUserSettings } from '../userSettings'
import { stageNames, matchesStage } from './stages'

const MAX_LISTED = 100

/** Deleted through here since the app opened: scenario id -> where it was. */
const deleted = new Map<string, { path: string; name: string }>()

const need = <T,>(v: T | undefined | null, error: string): T => {
  if (v === undefined || v === null) throw new Error(error)
  return v
}

const opponentId = (name: string) => need(ckindFromName(name), `There's no Melee character called "${name}".`)

async function library(): Promise<Recording[]> {
  return need(await readLibrary(), "The user hasn't chosen a scenarios folder in the app yet.").recordings
}

/** Finds every id before anything changes, so a wrong one never leaves half the work done. */
function findAll(recs: Recording[], ids: string[]): Recording[] {
  const byId = new Map(recs.map((r) => [r.id, r]))
  const missing = ids.filter((id) => !byId.has(id))
  if (missing.length) throw new Error(`No scenario with id ${missing.join(', ')}. Nothing was changed. Call list_scenarios for current ids.`)
  return ids.map((id) => byId.get(id)!)
}

function assertPlaylist(id: string, known: { id: string }[]) {
  if (!known.some((p) => p.id === id)) throw new Error(`No playlist with id ${id}. Call list_playlists.`)
}

async function clipOf(id: string) {
  const rec = need((await library()).find((r) => r.id === id), `No scenario with id ${id}. Call list_scenarios for current ids.`)
  const scene = need(await readClip(rec.path), `Only the first moment of "${rec.name}" is known, because its replay is gone.`)
  return { name: rec.name, path: rec.path, scene }
}

type Outcome = { id: string; name: string; error?: string }

const actions: { [N in ToolName]: (args: ToolArgs<N>) => Promise<unknown> } = {
  async list_scenarios(a) {
    const all = await library()
    const view = await getPlaylistView()
    const onCard = new Set(view.card.map((r) => r.path))
    let recs = [...all].sort((x, y) => y.mtimeMs - x.mtimeMs)
    if (a.playlist) {
      const s = await readUserSettings()
      assertPlaylist(a.playlist, view.playlists)
      recs = selectRecordings(all, a.playlist, s.customPlaylists, view.cap, s.shuffleSeed)
    }
    if (a.opponent) {
      const want = opponentId(a.opponent)
      recs = recs.filter((r) => r.opponent === want)
    }
    if (a.stage) recs = recs.filter((r) => r.stage != null && matchesStage(r.stage, a.stage!))
    if (a.name_contains) recs = recs.filter((r) => r.name.toLowerCase().includes(a.name_contains!.toLowerCase()))
    if (a.since) recs = recs.filter((r) => r.date != null && r.date >= a.since!)
    if (a.until) recs = recs.filter((r) => r.date != null && r.date <= a.until!)
    const from = a.offset ?? 0
    const page = recs.slice(from, from + (a.limit ?? MAX_LISTED))
    return {
      total: recs.length,
      ...(from + page.length < recs.length ? { next_offset: from + page.length } : {}),
      scenarios: page.map((r) => ({
        id: r.id,
        name: r.name,
        opponent: r.opponent === null ? null : ckindName(r.opponent),
        stage: r.stage == null ? null : stageNames(r.stage),
        date: r.date ?? null,
        on_card: onCard.has(r.path),
        ...(r.start ? { you: r.start.you, them: r.start.them } : {}),
      })),
    }
  },

  async look_at_scenario({ id }) {
    const { name, scene } = await clipOf(id)
    return { id, name, what_happened: describeClip(scene), how_to_answer: howToAnswerInApp() }
  },

  async look_at_frames({ id, from, to }) {
    const { name, scene } = await clipOf(id)
    if (from > scene.frames.length) throw new Error(`"${name}" only has ${scene.frames.length} frames.`)
    return { name, frames: lookAt(scene, from, to) }
  },

  async frame_data({ character, moves }) {
    return { frame_data: describeMoves(character, moves) }
  },

  async show_in_player({ id, from, to = from }) {
    const { name, scene, path } = await clipOf(id)
    if (to < from || to > scene.frames.length) throw new Error(`"${name}" has frames 1 to ${scene.frames.length}.`)
    if (!(await getPlaylistView()).card.some((r) => r.path === path)) throw new Error(`"${name}" isn't in the playlist that's open, so the player can't show it. Say the frame instead.`)
    const [window] = BrowserWindow.getAllWindows()
    if (!window) throw new Error("The app's window is closed. Say the frame instead.")
    window.webContents.send('chat:show', { path, from: from - 1, to })
    return { showing: name, frames: to > from ? `${from}-${to}` : from }
  },

  async read_notes() {
    return { notes: (await readNotes()).map(({ text, date, clips }) => ({ text, date, ...(clips.length ? { seen_in: clips } : {}) })) }
  },

  async add_note({ text }) {
    await addNote(text, [])
    return { saved: text }
  },

  async rename_scenarios({ renames }) {
    const recs = findAll(await library(), renames.map((r) => r.id))
    const done: Outcome[] = []
    for (const [i, { id, name }] of renames.entries()) {
      const r = await renameRecording(recs[i].path, name)
      done.push(r.ok ? { id, name: r.name } : { id, name: recs[i].name, error: r.error })
    }
    return { renamed: done }
  },

  async delete_scenarios({ ids }) {
    const done: Outcome[] = []
    for (const rec of findAll(await library(), [...new Set(ids)])) {
      const r = await trashRecording(rec.path)
      if (r.ok) deleted.set(rec.id, { path: rec.path, name: rec.name })
      done.push({ id: rec.id, name: rec.name, ...(r.ok ? {} : { error: r.error }) })
    }
    return { deleted: done }
  },

  async restore_scenarios({ ids }) {
    const done: Outcome[] = []
    for (const id of ids) {
      const was = deleted.get(id)
      const r = was ? await putBackRecording(was.path) : { ok: false as const, error: "It wasn't deleted here since the app opened. Look in the Trash." }
      if (r.ok) deleted.delete(id)
      done.push({ id, name: was?.name ?? '', ...(r.ok ? {} : { error: r.error }) })
    }
    return { restored: done }
  },

  async list_playlists() {
    const v = await getPlaylistView()
    return {
      on_card: { id: v.active, name: v.activeName, scenarios: v.card.length },
      fits_on_card: v.cap,
      playlists: v.playlists.map((p) => ({ id: p.id, name: p.name, about: p.description, scenarios: p.available, yours: p.group === 'yours' })),
    }
  },

  async save_playlist(a) {
    const { customPlaylists } = await readUserSettings()
    if (a.id) assertPlaylist(a.id, customPlaylists)
    if (a.scenario_ids && (a.opponents?.length || a.shuffle)) throw new Error('Give scenario_ids, or opponents and shuffle, not both.')
    const scenarios = a.scenario_ids && [...new Set(a.scenario_ids)]
    if (scenarios) findAll(await library(), scenarios)
    const { cap } = await getPlaylistView()
    const r = await savePlaylist({
      id: a.id,
      name: a.name,
      matchups: (a.opponents ?? []).map(opponentId),
      order: a.shuffle ? 'shuffle' : 'newest',
      count: a.count ?? cap,
      ...(scenarios ? { scenarios } : {}),
    })
    if (!r.ok) throw new Error(r.error)
    const over = (scenarios?.length ?? 0) - cap
    return { id: r.playlist.id, name: r.playlist.name, ...(over > 0 ? { note: `Only the first ${cap} fit on the card.` } : {}) }
  },

  async delete_playlist({ id }) {
    if (!isCustomPlaylistId(id)) throw new Error('Only playlists the user made can be deleted.')
    assertPlaylist(id, (await readUserSettings()).customPlaylists)
    await deletePlaylist(id)
    return { deleted: id }
  },

  async put_on_card({ playlist }) {
    assertPlaylist(playlist, (await getPlaylistView()).playlists)
    await setActivePlaylist(playlist)
    const v = await getPlaylistView()
    return { on_card: v.activeName, scenarios: v.card.map((r) => r.name) }
  },
}

const NOTE_TOOLS: ToolName[] = ['read_notes', 'add_note']

/** What an AI app may do is up to the user. The app's own window and chat don't go through here. */
export async function runToolForApp(tool: string, args: unknown): Promise<unknown> {
  if (Object.hasOwn(TOOLS, tool)) {
    const { appCanChange, appCanUseNotes } = await readSettings()
    const isNotes = NOTE_TOOLS.includes(tool as ToolName)
    if (isNotes && !appCanUseNotes) throw new Error('The user hasn\'t let AI apps use their notes. They can turn on "Use your notes" in Wii Memcard Manager\'s Chat tab or settings.')
    if (!isNotes && !TOOLS[tool as ToolName].annotations.readOnlyHint && !appCanChange) throw new Error('Nothing was changed: AI apps can only look right now. The user can turn on "Make changes" in Wii Memcard Manager\'s Chat tab or settings.')
  }
  return runTool(tool, args)
}

export async function runTool(tool: string, args: unknown): Promise<unknown> {
  if (!Object.hasOwn(TOOLS, tool)) throw new Error(`This version of Wii Memcard Manager can't do ${tool}.`)
  const name = tool as ToolName
  const parsed = z.object(TOOLS[name].input).parse(args ?? {})
  return (actions[name] as (a: unknown) => Promise<unknown>)(parsed)
}

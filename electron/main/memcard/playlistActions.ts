/** What the active playlist puts on the card, and changing playlists. */
import { randomUUID } from 'node:crypto'
import { readOpponents } from '../clipper/scenarioPlayers'
import type { PlayerNames } from '../clipper/whoPlayed'
import { log } from '../log'
import { mergeUserSettings, readUserSettings } from '../userSettings'
import { track } from '../usage'
import { onCardDelivered } from '../wiiSync'
import { scanLibrary } from '../recordingLibrary'
import { DEFAULT_PLAYLIST, playlistName, playlistShuffles, resolvePlaylistId, sanitizeCustomPlaylist, selectRecordings, summarizePlaylists, withScenarios, type CustomPlaylist, type PlaylistSummary } from '../playlists'
import { ckindName } from '../gcmemcard/tmceExportHeader'
import { playlistsChanged } from './broadcast'
import { rebuildNow } from './build'

export type PlaylistView = {
  folder: string | null
  active: string
  activeName: string
  shuffles: boolean
  playlists: PlaylistSummary[]
  /** Recordings the active playlist puts on the card, in card order. */
  card: { id: string; against?: PlayerNames; path: string; name: string; opponent: number | null; opponentCostume?: number; mtimeMs: number }[]
  gameSaves: number
  recordingCount: number
  archiveCount: number
  includeArchive: boolean
  cap: number
}

/** Every scenario in the folder; null until one is chosen. */
export async function readLibrary() {
  const s = await readUserSettings()
  if (!s.gciFolder) return null
  return scanLibrary(s.gciFolder, { includeArchive: s.includeArchive, mainCharacter: s.mainCharacter, gameCode: 'GTME' })
}

export async function getPlaylistView(): Promise<PlaylistView> {
  const s = await readUserSettings()
  const cap = Math.max(1, s.maxReplaysPerCard)
  const active = resolvePlaylistId(s.activePlaylist, s.customPlaylists)
  const base = {
    folder: s.gciFolder,
    active,
    activeName: playlistName(active, s.customPlaylists, ckindName),
    shuffles: playlistShuffles(active, s.customPlaylists),
    includeArchive: s.includeArchive,
    cap,
  }
  if (!s.gciFolder) {
    return { ...base, playlists: summarizePlaylists([], s.customPlaylists, cap, ckindName), card: [], gameSaves: 0, recordingCount: 0, archiveCount: 0 }
  }
  const lib = (await readLibrary())!
  const picked = selectRecordings(lib.recordings, active, s.customPlaylists, cap, s.shuffleSeed)
  const against = readOpponents()
  return {
    ...base,
    playlists: summarizePlaylists(lib.recordings, s.customPlaylists, cap, ckindName),
    card: picked.map((r) => ({ id: r.id, against: against(r.id), path: r.path, name: r.name, opponent: r.opponent, opponentCostume: r.opponentCostume, mtimeMs: r.mtimeMs })),
    gameSaves: lib.gameSaves.length,
    recordingCount: lib.recordings.length,
    archiveCount: lib.archiveCount,
  }
}

export async function setActivePlaylist(id: string): Promise<void> {
  const s = await readUserSettings()
  const resolved = resolvePlaylistId(id, s.customPlaylists)
  log.info(`[playlist] now "${playlistName(resolved, s.customPlaylists, ckindName)}" (${resolved})`)
  await mergeUserSettings((now) => ({ activePlaylist: resolved, customPlaylists: now.customPlaylists.map((c) => (c.id === resolved ? { ...c, usedAt: Date.now() } : c)) }))
  playlistsChanged()
  void rebuildNow()
}

export async function savePlaylist(raw: Partial<CustomPlaylist>): Promise<{ ok: true; playlist: CustomPlaylist } | { ok: false; error: string }> {
  const s = await readUserSettings()
  const p = sanitizeCustomPlaylist({ ...raw, id: raw.id || `yours:${randomUUID().slice(0, 8)}`, usedAt: Date.now() })
  if (!p) return { ok: false, error: 'A playlist needs a name.' }
  const exists = s.customPlaylists.some((c) => c.id === p.id)
  await mergeUserSettings(({ customPlaylists: now }) => ({ customPlaylists: now.some((c) => c.id === p.id) ? now.map((c) => (c.id === p.id ? p : c)) : [...now, p] }))
  log.info(`[playlist] ${exists ? 'updated' : 'created'} "${p.name}" (${p.id})`, p)
  playlistsChanged()
  if (s.activePlaylist === p.id) void rebuildNow()
  return { ok: true, playlist: p }
}

/** Puts scenarios in a hand-picked playlist or takes them out. */
export async function setInPlaylist(id: string, scenarios: string[], isIn: boolean) {
  const p = (await readUserSettings()).customPlaylists.find((c) => c.id === id)
  if (!p?.scenarios) return { ok: false as const, error: "That playlist isn't there anymore." }
  return savePlaylist(withScenarios(p, scenarios, isIn))
}

export async function deletePlaylist(id: string): Promise<void> {
  const s = await readUserSettings()
  const wasActive = s.activePlaylist === id
  await mergeUserSettings((now) => ({
    customPlaylists: now.customPlaylists.filter((c) => c.id !== id),
    ...(wasActive && { activePlaylist: DEFAULT_PLAYLIST }),
  }))
  log.info(`[playlist] deleted ${id}${wasActive ? '; back to Latest' : ''}`)
  playlistsChanged()
  if (wasActive) void rebuildNow()
}

/** Short list for the menu bar: Recent, the three biggest matchups, Yours, and the active one. */
export async function trayPlaylists(): Promise<{ id: string; name: string; opponent?: number; checked: boolean }[]> {
  const v = await getPlaylistView()
  const recent = v.playlists.filter((p) => p.group === 'recent')
  const matchups = v.playlists.filter((p) => p.group === 'matchup').slice(0, 3)
  const yours = v.playlists.filter((p) => p.group === 'yours')
  const list = [...recent, ...matchups, ...yours]
  if (!list.some((p) => p.id === v.active)) {
    const a = v.playlists.find((p) => p.id === v.active)
    if (a) list.push(a)
  }
  return list.map((p) => ({ id: p.id, name: p.name, opponent: p.opponent, checked: p.id === v.active }))
}

let reshuffleRegistered = false
/** A shuffled playlist gets a new mix each time the Wii takes one. */
export function registerReshuffleOnSync() {
  if (reshuffleRegistered) return
  reshuffleRegistered = true
  onCardDelivered(() => {
    void (async () => {
      const s = await readUserSettings()
      if (!playlistShuffles(s.activePlaylist, s.customPlaylists)) return
      await mergeUserSettings((now) => ({ shuffleSeed: now.shuffleSeed + 1 }))
      log.info('[playlist] Wii synced a shuffled card; building a new mix for next time')
      track('flow', 'reshuffle after Wii sync')
      playlistsChanged()
      await rebuildNow()
    })()
  })
}

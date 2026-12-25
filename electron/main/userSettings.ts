import fs from 'node:fs/promises'
import path from 'node:path'
import { app } from 'electron'
import { DEFAULT_PLAYLIST, sanitizeCustomPlaylist, type CustomPlaylist } from './playlists'

export type GciPathOverride = 'neutral' | 'exclude' | 'include'

const FILE_NAME = 'memcard-user-settings.json'

export type MemcardUserSettings = {
  gciFolder: string | null
  rawPath: string | null
  lastGciPath: string | null
  folderWatchEnabled: boolean
  /** Where auto-built .raw files are written before SD copy. */
  stagingDir: string | null
  /** Debounce (ms) after last folder change before running a batch build. */
  gciBatchDebounceMs: number
  /** Relative to volume root, e.g. `nintendont/saves`. */
  nintendontSavesRelativePath: string
  /** Build new .raw from new GCIs when folder watch is active. */
  autoBuildRaw: boolean
  /** Copy pending staging .raw to SD when a suitable volume mounts. */
  autoCopyToSd: boolean
  /** If true, main process shows a confirm dialog before each SD copy. */
  confirmBeforeSdCopy: boolean
  /** Only treat volumes with this path as Wii SD targets (reduces false copies). */
  requireNintendontPath: boolean
  /** Normalize dentry filenames when importing GCIs onto a card. */
  gciFilenameSanitize: 'none' | 'ascii-title' | 'ascii-upper' | 'ascii-lower' | 'tmce-short'
  /** macOS/Windows: show Electron Notification Center messages (SD, batch build, volume). */
  notificationsEnabled: boolean
  /** Absolute .gci paths → override (omit key = neutral automatic behavior). */
  gciPathOverrides: Record<string, GciPathOverride>
  /** Serve staged .raw images to the Wii "TM Sync" app over the LAN. */
  wiiSyncEnabled: boolean
  /** HTTP port for TM Sync (UDP discovery is always 8643). */
  wiiSyncPort: number
  /** Newest root recordings that go on the built card (keeps TM:CE from running out of space). */
  maxReplaysPerCard: number
  /** After a build, file older root TM:CE recordings into opponent folders (e.g. `Falco/`). */
  autoOrganizeGcis: boolean
  /** Melee external character ID (CKIND) you main; its opponent names the folder. 9 = Marth, null until you pick one. */
  mainCharacter: number | null
  /** The alt you usually play it in (0 = its default one); null until you pick one. */
  mainCostume: number | null
  /** Playlist that decides what goes on the card (`latest`, `matchup:20`, `yours:…`). */
  activePlaylist: string
  /** Playlists the user made. */
  customPlaylists: CustomPlaylist[]
  /** Also draw recordings from the folder's `archive/` subfolder. */
  includeArchive: boolean
  /** Seed for shuffling playlists; bumped after each Wii sync for a new mix. */
  shuffleSeed: number
}

function sanitizeGciPathOverrides(
  raw: unknown,
): Record<string, GciPathOverride> {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return {}
  }
  const out: Record<string, GciPathOverride> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k !== 'string' || k.length === 0) continue
    if (v === 'exclude' || v === 'include' || v === 'neutral') {
      out[k] = v
    }
  }
  return out
}

function isValidPort(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1024 && n <= 65535
}

const defaults: MemcardUserSettings = {
  gciFolder: null,
  rawPath: null,
  lastGciPath: null,
  folderWatchEnabled: false,
  stagingDir: null,
  gciBatchDebounceMs: 4000,
  nintendontSavesRelativePath: 'nintendont/saves',
  autoBuildRaw: true,
  autoCopyToSd: true,
  confirmBeforeSdCopy: false,
  requireNintendontPath: true,
  gciFilenameSanitize: 'none',
  notificationsEnabled: true,
  gciPathOverrides: {},
  wiiSyncEnabled: true,
  wiiSyncPort: 8642,
  maxReplaysPerCard: 25,
  autoOrganizeGcis: true,
  mainCharacter: null,
  mainCostume: null,
  activePlaylist: DEFAULT_PLAYLIST,
  customPlaylists: [],
  includeArchive: false,
  shuffleSeed: 1,
}

function filePath(): string {
  return path.join(app.getPath('userData'), FILE_NAME)
}

function merge(a: MemcardUserSettings, partial: Partial<MemcardUserSettings>): MemcardUserSettings {
  return {
    gciFolder: partial.gciFolder !== undefined ? partial.gciFolder : a.gciFolder,
    rawPath: partial.rawPath !== undefined ? partial.rawPath : a.rawPath,
    lastGciPath: partial.lastGciPath !== undefined ? partial.lastGciPath : a.lastGciPath,
    folderWatchEnabled:
      partial.folderWatchEnabled !== undefined ? partial.folderWatchEnabled : a.folderWatchEnabled,
    stagingDir: partial.stagingDir !== undefined ? partial.stagingDir : a.stagingDir,
    gciBatchDebounceMs:
      partial.gciBatchDebounceMs !== undefined ? partial.gciBatchDebounceMs : a.gciBatchDebounceMs,
    nintendontSavesRelativePath:
      partial.nintendontSavesRelativePath !== undefined
        ? partial.nintendontSavesRelativePath
        : a.nintendontSavesRelativePath,
    autoBuildRaw: partial.autoBuildRaw !== undefined ? partial.autoBuildRaw : a.autoBuildRaw,
    autoCopyToSd: partial.autoCopyToSd !== undefined ? partial.autoCopyToSd : a.autoCopyToSd,
    confirmBeforeSdCopy:
      partial.confirmBeforeSdCopy !== undefined ? partial.confirmBeforeSdCopy : a.confirmBeforeSdCopy,
    requireNintendontPath:
      partial.requireNintendontPath !== undefined ? partial.requireNintendontPath : a.requireNintendontPath,
    gciFilenameSanitize:
      partial.gciFilenameSanitize !== undefined ? partial.gciFilenameSanitize : a.gciFilenameSanitize,
    notificationsEnabled:
      partial.notificationsEnabled !== undefined ? partial.notificationsEnabled : a.notificationsEnabled,
    gciPathOverrides:
      partial.gciPathOverrides !== undefined ? partial.gciPathOverrides : a.gciPathOverrides,
    wiiSyncEnabled: partial.wiiSyncEnabled !== undefined ? partial.wiiSyncEnabled : a.wiiSyncEnabled,
    wiiSyncPort: partial.wiiSyncPort !== undefined ? partial.wiiSyncPort : a.wiiSyncPort,
    maxReplaysPerCard:
      partial.maxReplaysPerCard !== undefined ? partial.maxReplaysPerCard : a.maxReplaysPerCard,
    autoOrganizeGcis:
      partial.autoOrganizeGcis !== undefined ? partial.autoOrganizeGcis : a.autoOrganizeGcis,
    mainCharacter: partial.mainCharacter !== undefined ? partial.mainCharacter : a.mainCharacter,
    mainCostume: partial.mainCostume !== undefined ? partial.mainCostume : a.mainCostume,
    activePlaylist: partial.activePlaylist !== undefined ? partial.activePlaylist : a.activePlaylist,
    customPlaylists: partial.customPlaylists !== undefined ? partial.customPlaylists : a.customPlaylists,
    includeArchive: partial.includeArchive !== undefined ? partial.includeArchive : a.includeArchive,
    shuffleSeed: partial.shuffleSeed !== undefined ? partial.shuffleSeed : a.shuffleSeed,
  }
}

export async function readUserSettings(): Promise<MemcardUserSettings> {
  try {
    const raw = await fs.readFile(filePath(), 'utf-8')
    const parsed = JSON.parse(raw) as Partial<MemcardUserSettings>
    return merge(defaults, {
      gciFolder: typeof parsed.gciFolder === 'string' ? parsed.gciFolder : null,
      rawPath: typeof parsed.rawPath === 'string' ? parsed.rawPath : null,
      lastGciPath: typeof parsed.lastGciPath === 'string' ? parsed.lastGciPath : null,
      folderWatchEnabled: typeof parsed.folderWatchEnabled === 'boolean' ? parsed.folderWatchEnabled : false,
      stagingDir: typeof parsed.stagingDir === 'string' ? parsed.stagingDir : null,
      gciBatchDebounceMs:
        typeof parsed.gciBatchDebounceMs === 'number' && parsed.gciBatchDebounceMs >= 500
          ? parsed.gciBatchDebounceMs
          : defaults.gciBatchDebounceMs,
      nintendontSavesRelativePath:
        typeof parsed.nintendontSavesRelativePath === 'string' && parsed.nintendontSavesRelativePath.length > 0
          ? parsed.nintendontSavesRelativePath
          : defaults.nintendontSavesRelativePath,
      autoBuildRaw: typeof parsed.autoBuildRaw === 'boolean' ? parsed.autoBuildRaw : defaults.autoBuildRaw,
      autoCopyToSd: typeof parsed.autoCopyToSd === 'boolean' ? parsed.autoCopyToSd : defaults.autoCopyToSd,
      confirmBeforeSdCopy:
        typeof parsed.confirmBeforeSdCopy === 'boolean' ? parsed.confirmBeforeSdCopy : defaults.confirmBeforeSdCopy,
      requireNintendontPath:
        typeof parsed.requireNintendontPath === 'boolean' ? parsed.requireNintendontPath : defaults.requireNintendontPath,
      gciFilenameSanitize:
        parsed.gciFilenameSanitize === 'ascii-title' ||
        parsed.gciFilenameSanitize === 'ascii-upper' ||
        parsed.gciFilenameSanitize === 'ascii-lower' ||
        parsed.gciFilenameSanitize === 'tmce-short' ||
        parsed.gciFilenameSanitize === 'none'
          ? parsed.gciFilenameSanitize
          : defaults.gciFilenameSanitize,
      notificationsEnabled:
        typeof parsed.notificationsEnabled === 'boolean' ? parsed.notificationsEnabled : defaults.notificationsEnabled,
      gciPathOverrides: sanitizeGciPathOverrides(parsed.gciPathOverrides),
      wiiSyncEnabled:
        typeof parsed.wiiSyncEnabled === 'boolean' ? parsed.wiiSyncEnabled : defaults.wiiSyncEnabled,
      wiiSyncPort: isValidPort(parsed.wiiSyncPort) ? parsed.wiiSyncPort : defaults.wiiSyncPort,
      maxReplaysPerCard:
        typeof parsed.maxReplaysPerCard === 'number' &&
        Number.isInteger(parsed.maxReplaysPerCard) &&
        parsed.maxReplaysPerCard >= 1 &&
        parsed.maxReplaysPerCard <= 60
          ? parsed.maxReplaysPerCard
          : defaults.maxReplaysPerCard,
      autoOrganizeGcis:
        typeof parsed.autoOrganizeGcis === 'boolean' ? parsed.autoOrganizeGcis : defaults.autoOrganizeGcis,
      mainCharacter:
        typeof parsed.mainCharacter === 'number' &&
        Number.isInteger(parsed.mainCharacter) &&
        parsed.mainCharacter >= 0 &&
        parsed.mainCharacter <= 25
          ? parsed.mainCharacter
          : defaults.mainCharacter,
      mainCostume:
        typeof parsed.mainCostume === 'number' && Number.isInteger(parsed.mainCostume) && parsed.mainCostume >= 0 && parsed.mainCostume <= 5
          ? parsed.mainCostume
          : defaults.mainCostume,
      activePlaylist:
        typeof parsed.activePlaylist === 'string' && parsed.activePlaylist.length > 0
          ? parsed.activePlaylist
          : defaults.activePlaylist,
      customPlaylists: Array.isArray(parsed.customPlaylists)
        ? parsed.customPlaylists.map(sanitizeCustomPlaylist).filter((p): p is CustomPlaylist => p !== null)
        : [],
      includeArchive: typeof parsed.includeArchive === 'boolean' ? parsed.includeArchive : defaults.includeArchive,
      shuffleSeed:
        typeof parsed.shuffleSeed === 'number' && Number.isInteger(parsed.shuffleSeed) ? parsed.shuffleSeed : defaults.shuffleSeed,
    })
  } catch {
    return { ...defaults }
  }
}

export async function mergeUserSettings(partial: Partial<MemcardUserSettings>): Promise<MemcardUserSettings> {
  const cur = await readUserSettings()
  const next = merge(cur, partial)
  await fs.mkdir(path.dirname(filePath()), { recursive: true })
  await fs.writeFile(filePath(), JSON.stringify(next, null, 2), 'utf-8')
  return next
}

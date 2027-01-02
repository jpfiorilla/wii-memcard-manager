/// <reference types='vite/client' />
/** What the window gets from the main process. Types that the main process has too come from there, so they can't be different. */
import type { PlanStatus } from '../electron/main/chat/claudeCode'
import type { ChatState } from '../electron/main/chat'
import type { ChatSettings } from '../electron/main/chat/store'
import type { Level as ChatLevel, Note as ChatNote, Turn as ChatTurn } from '../electron/main/chat/types'
import type { PlayerNames } from '../electron/main/clipper/whoPlayed'
import type { Opening, Openings } from '../electron/main/games/openings'
import type { GameStock } from '../electron/main/games/read'
import type { PlaylistView as AnyPlaylistView } from '../electron/main/memcard/playlistActions'
import type { CustomPlaylist, PlaylistOrder, PlaylistSummary } from '../electron/main/playlists'
import type { FrameState } from '../electron/main/preview/frameStates'
import type { ControllerInput } from '../electron/main/preview/inputs'
import type { Scene, SceneFrame, SceneSprite } from '../electron/main/preview/scene'
import type { UpdateState } from '../electron/main/updates'
import type { MemcardUserSettings } from '../electron/main/userSettings'
import type { WiiSyncStatus } from '../electron/main/wiiSync'
import type { WiiSyncDelivery, WiiSyncRequestLog } from '../electron/main/wiiSyncServer'
import type { BatchProgress as SavestateBatchProgress, BatchRequest as SavestateBatchRequest, BatchScan as SavestateBatchScan, BatchSetup as SavestateBatchSetup, BatchSetupWithTag as SavestateBatchSetupWithTag, FolderNode as SavestateFolderNode } from '../electron/main/clipper/batchSavestates'

export type { ChatLevel, ChatNote, ChatSettings, ChatState, ChatTurn, ControllerInput, CustomPlaylist, FrameState, GameStock, MemcardUserSettings, Opening, Openings, PlanStatus, PlayerNames, PlaylistOrder, PlaylistSummary, SavestateBatchProgress, SavestateBatchRequest, SavestateBatchScan, SavestateBatchSetup, SavestateBatchSetupWithTag, SavestateFolderNode, Scene, SceneFrame, SceneSprite, UpdateState, WiiSyncDelivery, WiiSyncRequestLog, WiiSyncStatus }

export type MemcardFolderEvent = {
  rootDir: string
  eventKind: string
  filePath: string
}

export type CardRecording = { id: string; against?: PlayerNames; path: string; name: string; opponent: number | null; opponentCostume?: number; mtimeMs: number; punish?: MissedPunish; /** What's left of a clip, counted in all of it. */ trim?: { from: number; to: number }; trashed?: Trashed; game?: GameOf }
/** How a whole game went. `left` is your stocks, then theirs. */
export type GameOf = { stage: number; you: { ckind: number; costume: number }; length: number; stocks: GameStock[]; left: [number, number]; winner: 'you' | 'them' | null }
/** When it was deleted, and where. */
export type Trashed = { at: number; from: 'scenarios' | 'clips' | 'wii' }
/** What there was, how plus you were, and where in the clip. */
export type MissedPunish = { move: string; plus: number; at: number }

export type PlaylistView = Omit<AnyPlaylistView, 'card'> & { card: CardRecording[] }

export type MemcardApi = {
  getUserSettings: () => Promise<MemcardUserSettings>
  getPlaylistView: () => Promise<PlaylistView>
  setActivePlaylist: (id: string) => Promise<void>
  savePlaylist: (
    p: Omit<CustomPlaylist, 'id'> & { id?: string },
  ) => Promise<{ ok: true; playlist: CustomPlaylist } | { ok: false; error: string }>
  /** Puts scenarios in a hand-picked playlist or takes them out. */
  setInPlaylist: (id: string, scenarios: string[], isIn: boolean) => Promise<{ ok: true } | { ok: false; error: string }>
  /** Says who scenarios are against; '' forgets it. */
  setOpponentTag: (scenarios: string[], tag: string) => Promise<void>
  deletePlaylist: (id: string) => Promise<void>
  /** Moves a .gci from the GCI folder to the Trash and rebuilds the card. Resolves to what it's called in there. */
  trashRecording: (filePath: string) => Promise<{ ok: true; path: string } | { ok: false; error: string }>
  /** Changes the name TM:CE shows, and the file name to match. */
  renameRecording: (
    filePath: string,
    name: string,
  ) => Promise<{ ok: true; path: string; name: string } | { ok: false; error: string }>
  onPlaylistsChanged: (callback: () => void) => () => void
  mergeUserSettings: (partial: Partial<MemcardUserSettings>) => Promise<MemcardUserSettings>
  pickDirectory: (defaultPath?: string | null) => Promise<string | null>
  startWatch: (dir: string) => Promise<{ ok: true } | { ok: false; error: string }>
  stopWatch: (dir: string) => Promise<{ ok: true }>
  onFolderChanged: (callback: (data: MemcardFolderEvent) => void) => () => void
  getWiiSyncStatus: () => Promise<WiiSyncStatus>
  onWiiSyncStatus: (callback: (data: WiiSyncStatus) => void) => () => void
  onWiiSyncDelivered: (callback: (data: WiiSyncDelivery) => void) => () => void
}

/** Wii mirror, clips and D-pad-down savestates (main process: electron/main/clipper). */
export type ClipperState = { savestates: boolean; seconds: number; mirror: 'off' | 'waiting' | 'connected' | 'recording' | 'not set up' }
export type ClipperApi = {
  getState: () => Promise<ClipperState>
  setSavestates: (enabled: boolean) => Promise<ClipperState>
  setSavestateSeconds: (seconds: number) => Promise<ClipperState>
  onChanged: (callback: (state: ClipperState) => void) => () => void
}

export type SavestatesApi = {
  getSetup: () => Promise<SavestateBatchSetupWithTag>
  setBase: (base: string) => Promise<SavestateBatchSetupWithTag>
  /** Every tag the app has come across, the most common first. */
  knownTags: () => Promise<string[]>
  /** The replay folders those come from. */
  tagFolders: () => Promise<string[]>
  /** Looks for tags in another folder of replays, from now on too. */
  learnTags: (folder: string) => Promise<void>
  /** Your tag in brackets, to find you in tournament replays. */
  setTag: (tag: string) => Promise<void>
  tree: (base: string) => Promise<SavestateFolderNode[]>
  scan: (req: SavestateBatchRequest) => Promise<SavestateBatchScan>
  run: (req: SavestateBatchRequest) => Promise<{ ok: true } | { ok: false; error: string }>
  cancel: () => Promise<void>
  getProgress: () => Promise<SavestateBatchProgress | null>
  onProgress: (callback: (progress: SavestateBatchProgress) => void) => () => void
}

/** What the app is doing right now, in words; null when nothing (main process: electron/main/activity.ts). */
export type ActivityApi = {
  get: () => Promise<string | null>
  onChanged: (callback: (what: string | null) => void) => () => void
}

export type PreviewApi = {
  /** `still`: just the first moment, without looking for its movement. */
  get: (gciPath: string, still?: boolean, whole?: boolean) => Promise<{ ok: true; scene: Scene } | { ok: false; error: string }>
  /** What a move would have looked like, pressed on a frame, from 0. Null when it can't be tried. */
  whatIf: (gciPath: string, who: "you" | "them", move: string, at: number) => Promise<import("./components/preview/tries").Ghost | null>
  /** Puts that part of the window on the clipboard as a picture. */
  copyFrame: (at: { x: number; y: number; width: number; height: number }) => Promise<Outcome>
  /** Shows the spinner until endExport. */
  beginExport: () => Promise<void>
  /** Puts the video in Downloads, or nothing when making it didn't work. */
  endExport: (name: string, video?: Uint8Array) => Promise<{ ok: true } | { ok: false; error: string }>
  /** Shows the last exported one in Finder. */
  showExport: () => Promise<void>
}

type Outcome = { ok: true } | { ok: false; error: string }
export type ChatApi = {
  get: (gciPath: string) => Promise<ChatState>
  /** `frame` is the one in the player, from 1. The error is empty when it was stopped. */
  ask: (gciPath: string, question: string, frame: number) => Promise<{ ok: true; turns: ChatTurn[] } | { ok: false; error: string }>
  stop: () => Promise<void>
  onLooked: (callback: (what: string) => void) => () => void
  /** Opens the question in the Claude app, for you to send. */
  askInApp: (gciPath: string, question: string, frame: number) => Promise<Outcome>
  /** An AI app connected for the first time. */
  onConnected: (callback: () => void) => () => void
  /** An AI app wants a moment in the player. `from` counts from 0, and `to` is the frame after the last. */
  onShow: (callback: (where: { path: string; from: number; to: number }) => void) => () => void
  setKey: (key: string) => Promise<Outcome>
  removeKey: () => Promise<void>
  openKeysPage: () => Promise<void>
  settings: () => Promise<ChatSettings>
  setSettings: (change: Partial<ChatSettings>) => Promise<ChatSettings>
  /** Null takes it back. */
  markWrong: (gciPath: string, turnId: string, why: string | null) => Promise<ChatTurn[]>
  /** Null turns it down. */
  answerOffer: (gciPath: string, turnId: string, text: string | null) => Promise<ChatTurn[]>
  clear: (gciPath: string) => Promise<void>
  /** Puts the whole chat on the clipboard, with the question that went wrong when there is one. */
  copy: (gciPath: string, failed?: { question: string; text: string }) => Promise<void>
  notes: () => Promise<ChatNote[]>
  editNote: (id: string, text: string) => Promise<ChatNote[]>
  deleteNotes: (ids: string[]) => Promise<ChatNote[]>
}

export type UpdatesApi = {
  get: () => Promise<UpdateState & { canUpdate: boolean }>
  check: () => Promise<void>
  /** Quits and opens the new version, unless something would be cut off. */
  install: () => Promise<Outcome>
  onChanged: (callback: (state: UpdateState) => void) => () => void
}

/** D-pad right clips (main process: electron/main/clips). A clip has `clip:` and its id where a scenario has its file. */
export type ClipsApi = {
  list: () => Promise<CardRecording[]>
  rename: (path: string, name: string) => Promise<void>
  remove: (paths: string[]) => Promise<void>
  /** Keeps only that part, counted in the whole clip. Null puts back all of it. */
  trim: (path: string, trim: { from: number; to: number } | null) => Promise<void>
  /** Makes scenarios of missed punishes. Resolves to how many it made, and why not the others. */
  toCard: (paths: string[]) => Promise<{ made: number; error?: string }>
  /** Why each one can't be converted, or null when it can. */
  whyNotConvert: (paths: string[]) => Promise<(string | null)[]>
  /** Moves scenarios to Clips, or clips to Scenarios. */
  convert: (paths: string[], to: 'clips' | 'scenarios') => Promise<{ done: { path: string; name: string }[]; error?: string }>
  onChanged: (callback: () => void) => () => void
}

export type LessonPlace = { in: string; frame: number; said: string }
export type LessonTakeaway = { id: string; text: string; isMain: boolean; places: LessonPlace[]; lines: [from: number, to: number][] }
/** Main process: electron/main/lessons. */
export type Lesson = {
  id: string
  title: string
  at: number
  takeaways: LessonTakeaway[]
  hasTranscript: boolean
  isRead: boolean
  isReading: boolean
  /** Whether Claude is connected in a way that can go through it. */
  canRead: boolean
  problem?: string
  who: { you: string; coach: string } | null
  games: CardRecording[]
  scenarios: CardRecording[]
  /** Scenarios made from it that are still there. */
  made: string[]
}
export type LessonSource = { text?: string; files?: string[]; games?: string[]; scenarios?: string[]; title?: string }
export type LessonsApi = {
  list: () => Promise<Lesson[]>
  transcript: (id: string) => Promise<{ lines: { at: number | null; name?: string; text: string }[]; turns: { line: number; who: 'you' | 'coach' }[] } | null>
  add: (source: LessonSource) => Promise<{ ok: true; id: string } | { ok: false; error: string }>
  addTo: (id: string, source: LessonSource) => Promise<void>
  read: (id: string, you?: string) => Promise<void>
  stop: (id: string) => Promise<void>
  rename: (id: string, title: string) => Promise<void>
  setTakeaways: (id: string, takeaways: LessonTakeaway[]) => Promise<void>
  setDeleted: (id: string, isDeleted: boolean) => Promise<void>
  makeScenarios: (id: string) => Promise<{ ok: true; paths: string[]; playlist: string | null } | { ok: false; error: string }>
  pathOf: (file: File) => string
  onChanged: (callback: () => void) => () => void
}

/** Your whole games (main process: electron/main/games). One has `game:` and its id where a scenario has its file. */
export type GamesApi = {
  list: () => Promise<CardRecording[]>
  /** Keeps that part, or what the D-pad would have kept on that frame, both counted from 0. */
  make: (to: 'scenarios' | 'clips', path: string, frame: number, part: { from: number; to: number } | null) => Promise<{ ok: true; to: 'scenarios' | 'clips'; path: string; name: string } | { ok: false; error: string }>
  openings: (path: string) => Promise<({ ok: true } & Openings) | { ok: false; error: string }>
  /** In Finder. */
  showReplay: (path: string) => Promise<void>
  onChanged: (callback: () => void) => () => void
}

/** What you deleted in the last 30 days (main process: electron/main/trash). A scenario has `trash:` and a key where it had its file. */
export type TrashApi = {
  list: () => Promise<CardRecording[]>
  /** Resolves to where they are now. */
  putBack: (paths: string[]) => Promise<{ done: { path: string; to: 'clips' | 'scenarios' }[]; error?: string }>
  /** For good. */
  remove: (paths: string[]) => Promise<void>
  onChanged: (callback: () => void) => () => void
}

/** What the app has to say (main process: electron/main/messages.ts). */
export type MessagesApi = {
  /** False when there can't be a notification. Clicking it comes back through onClicked. */
  notify: (id: number, title: string, body?: string) => Promise<boolean>
  onSay: (callback: (news: import('./components/messages/words').News) => void) => void
  /** Its notification was clicked. */
  onShow: (callback: (news: import('./components/messages/words').News) => void) => void
  onClicked: (callback: (id: number) => void) => void
}

declare global {
  /** From package.json, filled in by vite.config.ts. */
  const __APP_VERSION__: string
  interface Window {
    savestates: SavestatesApi
    clips: ClipsApi
    games: GamesApi
    lessons: LessonsApi
    trash: TrashApi
    messages: MessagesApi
    preview: PreviewApi
    chat: ChatApi
    updates: UpdatesApi
    activity: ActivityApi
    assistant: { connectClaude: () => Promise<boolean>; copyConfig: () => Promise<void> }
    usage?: { track: (kind: string, id: string, detail?: string) => void; seen: (kind: string, ids: string[]) => void }
    memcard: MemcardApi
    clipper: ClipperApi
  }
}

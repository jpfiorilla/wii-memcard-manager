/// <reference types='vite/client' />

export type MemcardFolderEvent = {
  rootDir: string
  eventKind: string
  filePath: string
}

export type MemcardUserSettings = {
  gciFolder: string | null
  folderWatchEnabled: boolean
  stagingDir: string | null
  gciBatchDebounceMs: number
  nintendontSavesRelativePath: string
  autoBuildRaw: boolean
  autoCopyToSd: boolean
  confirmBeforeSdCopy: boolean
  gciFilenameSanitize: 'none' | 'ascii-title' | 'ascii-upper' | 'ascii-lower' | 'tmce-short'
  notificationsEnabled: boolean
  wiiSyncEnabled: boolean
  wiiSyncPort: number
  maxReplaysPerCard: number
  autoOrganizeGcis: boolean
  mainCharacter: number | null
  mainCostume: number | null
  activePlaylist: string
  customPlaylists: CustomPlaylist[]
  includeArchive: boolean
  shuffleSeed: number
}

export type PlaylistOrder = 'newest' | 'shuffle'

export type CustomPlaylist = {
  id: string
  name: string
  /** Opponent character ids (Melee CKIND); empty = any matchup. */
  matchups: number[]
  order: PlaylistOrder
  count: number
  /** Hand-picked scenarios, instead of the rules above. */
  scenarios?: string[]
}

export type PlaylistSummary = {
  id: string
  name: string
  group: 'recent' | 'matchup' | 'yours'
  description: string
  opponent?: number
  available: number
  shuffles: boolean
  /** Hand-picked playlists: ids of what's in it. */
  scenarios?: string[]
  /** When it was last changed or put on the card. */
  usedAt?: number
}

/** `name` is the one TM:CE's list shows. */
/** What's known about someone, from most to least identifying. */
export type PlayerNames = { tag?: string; code?: string; nametag?: string; username?: string }
export type CardRecording = { id: string; against?: PlayerNames; path: string; name: string; opponent: number | null; opponentCostume?: number; mtimeMs: number; punish?: MissedPunish; /** What's left of a clip, counted in all of it. */ trim?: { from: number; to: number }; trashed?: Trashed; game?: GameOf }
/** One stock in a game, in the player's frames. `to` is the frame they died on, or the last one. */
export type GameStock = { who: 'you' | 'them'; from: number; to: number; percent: number; isLost: boolean }
/** How a whole game went. `left` is your stocks, then theirs. */
export type GameOf = { stage: number; you: { ckind: number; costume: number }; length: number; stocks: GameStock[]; left: [number, number]; winner: 'you' | 'them' | null }
/** When it was deleted, and where. */
export type Trashed = { at: number; from: 'scenarios' | 'clips' | 'wii' }
/** What there was, how plus you were, and where in the clip. */
export type MissedPunish = { move: string; plus: number; at: number }

export type PlaylistView = {
  folder: string | null
  active: string
  activeName: string
  shuffles: boolean
  playlists: PlaylistSummary[]
  card: CardRecording[]
  gameSaves: number
  recordingCount: number
  archiveCount: number
  includeArchive: boolean
  cap: number
}

export type WiiSyncRequestLog = {
  at: number
  remoteAddress: string | undefined
  fileName: string
  status: number
}

export type WiiSyncStatus = {
  enabled: boolean
  running: boolean
  port: number | null
  discovery: boolean
  addresses: string[]
  error: string | null
  lastRequest: WiiSyncRequestLog | null
}

export type WiiSyncDelivery = {
  fileName: string
  localPath: string
  etag: string
  bytes: number
  remoteAddress: string | undefined
}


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

/** Make savestates from a folder of old replays (main process: electron/main/clipper/batchSavestates.ts). */
export type SavestateBatchSetup = { base: string; sub: string; includeSubfolders: boolean }
export type SavestateBatchRequest = SavestateBatchSetup & { redo: boolean }
export type SavestateBatchSetupWithTag = SavestateBatchSetup & { tag: string }
export type SavestateFolderNode = { rel: string; name: string; depth: number; direct: number; total: number }
export type SavestateBatchScan = { total: number; done: number; todo: number; blocker: string | null }
export type SavestateBatchProgress = {
  running: boolean
  folder: string
  games: number
  processed: number
  current: string | null
  made: { name: string; game: string }[]
  skipped: { game: string; frame?: number; error: string }[]
  gamesWithPresses: number
  notYours: { game: string; reason: string }[]
  cancelled: boolean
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

/** What a savestate looks like (main process: electron/main/preview). */
export type SceneSprite = {
  o: number
  t: string
  you: boolean
  x: number
  y: number
  follower?: boolean
  invul?: true
  /** Between losing a stock and coming back: not in the picture. */
  isGone?: true
  shield?: [number, number, number]
  hitboxes?: [x: number, y: number, radius: number][]
  /** How fast they're going while all they have left is drift: on their own, and from being hit. */
  fall?: [vx: number, vy: number, kx: number, ky: number]
  /** In fall, and Peach still has float. */
  hasFloat?: true
  /** Peach is floating: how fast she's going, from drifting and from being hit, and which way she faces. */
  float?: [vx: number, kx: number, ky: number, facing: number]
  /** In the air with jumps left: how many, and how fast they're still going from being hit. */
  jumps?: [left: number, kx?: number, ky?: number]
  /** A fast fall during a double jump is gone when its animation ends: ftCo_Fall. */
  losesFastFall?: true
}
/** Button bits, stick x and y, C-stick x and y (each -80 to 80), and trigger (0 to 140). */
export type ControllerInput = [buttons: number, x: number, y: number, cx: number, cy: number, trigger: number]
export type SceneFrame = {
  sprites: SceneSprite[]
  percents: [number, number]
  items?: { x: number; y: number; /** Part of the stage, like the Shy Guys on Yoshi's. */ isStage?: true }[]
  rings?: { x: number; y: number; age: number }[]
  /** [left, right, height]. Where platforms that move are, when the replay says. */
  platforms?: [number, number, number][]
  randall?: [number, number, number]
  /** Which of Pokemon Stadium's transformations are up, and how far. */
  stadium?: import('./components/preview/stadium').Standing[]
  inputs?: [you: ControllerInput | null, them: ControllerInput | null]
}
/** What a character is doing for a stretch of frames (main process: electron/main/preview/frameStates.ts). */
export type FrameState = {
  from: number
  to: number
  name: string
  kind: "move" | "hitstun" | "shieldstun" | "open"
  counts: number[]
  length?: number
  iasa?: number
  hits?: [number, number][]
  invul?: [from: number, to: number][]
  charging?: [from: number, to: number][]
  connected?: [from: number, to: number][]
  lCanceled?: boolean
  lMissedBy?: number | null
  ledge?: [from: number, to: number]
  invulTo?: number
}
export type Scene = {
  stage: number
  hmn: number
  cpu: number
  hmnCostume: number
  cpuCostume: number
  outlines: string[]
  frames: SceneFrame[]
  states?: [you: FrameState[], them: FrameState[]]
  ruler?: { name: string; outline: string; t: string; height: number }
  punishes?: import("./components/preview/punishes").Punish[]
  /** How each of them jumps. */
  jumps?: [you: import("./components/preview/rises").Jumps | null, them: import("./components/preview/rises").Jumps | null]
  /** What Peach can hit with out of float. */
  swings?: [you: import("./components/preview/float").Swings | null, them: import("./components/preview/float").Swings | null]
  /** How each of them moves in the air. */
  air?: [you: import("./components/preview/drift").Air | null, them: import("./components/preview/drift").Air | null]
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
  /** Shows the spinner until endExport. */
  beginExport: () => Promise<void>
  /** Puts the video in Downloads, or nothing when making it didn't work. */
  endExport: (name: string, video?: Uint8Array) => Promise<{ ok: true } | { ok: false; error: string }>
  /** Shows the last exported one in Finder. */
  showExport: () => Promise<void>
}

/** What Claude can look at. Each one includes the ones before it (main process: electron/main/chat). */
export type ChatLevel = "clip" | "notes" | "all"
export type ChatTurn = {
  id: string
  question: string
  /** The frame it was asked on, from 1. Not on ones from before 1.13.3. */
  frame?: number
  /** Frames are in brackets: [113], or [90-109] for a part. */
  answer: string
  looked: string[]
  unchecked: number[]
  /** US dollars. */
  cost: number
  isOnPlan?: boolean
  notes: { id: string; text: string }[]
  tried?: import("./components/preview/tries").Tries
  offer?: { text: string; about: "game" | "play"; isCorrection: boolean; said?: "remember" | "no" }
  wrong?: string
}
export type ChatNote = { id: string; text: string; date: string; clips: string[]; about?: "game" | "play"; from?: { clip: string; frame?: number } }
/** Whether Claude Code is here and signed in, for answers on your plan. */
export type PlanStatus = "missing" | "signedOut" | "ready"
export type ChatState = { turns: ChatTurn[]; starters: string[]; hasClip: boolean; hasKey: boolean; plan: PlanStatus | null; level: ChatLevel; settings: ChatSettings }
export type ChatSettings = { level: ChatLevel; answers: "plan" | "key" | "app"; canUsePlan: boolean; hasApp: boolean; appCanChange: boolean; appCanUseNotes: boolean }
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

/** A new version of the app (main process: electron/main/updates). */
export type UpdateState = {
  status: "latest" | "checking" | "downloading" | "ready" | "failed"
  version?: string
  notes?: string
  error?: string
  progress?: number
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
/** `who` opened the other up, who was at `x`, `y`. Frames are counted from 0. */
export type Opening = { frame: number; until: number; who: "you" | "them"; x: number; y: number; damage: number; isStock: boolean }
/** Every opening out of neutral, and how many frames of neutral you spent on each part of the floor (main process: electron/main/games/openings.ts). */
export type Openings = { openings: Opening[]; stood: [x: number, frames: number][] }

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

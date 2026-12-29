import { ipcRenderer, contextBridge, webUtils } from 'electron'

/** Counting what gets used. The only things the window says without asking for anything. */
contextBridge.exposeInMainWorld('usage', {
  track: (kind: string, id: string, detail?: string) => ipcRenderer.send('usage:track', kind, id, detail),
  seen: (kind: string, ids: string[]) => ipcRenderer.send('usage:seen', kind, ids),
})

type ClipperState = { savestates: boolean; seconds: number; mirror: string }

contextBridge.exposeInMainWorld('clipper', {
  getState: (): Promise<ClipperState> => ipcRenderer.invoke('clipper:getState'),
  setSavestates: (enabled: boolean): Promise<ClipperState> => ipcRenderer.invoke('clipper:setSavestates', enabled),
  setSavestateSeconds: (seconds: number): Promise<ClipperState> => ipcRenderer.invoke('clipper:setSavestateSeconds', seconds),
  onChanged: (callback: (state: ClipperState) => void) => {
    const listener = (_e: unknown, state: ClipperState) => callback(state)
    ipcRenderer.on('clipper:changed', listener)
    return () => ipcRenderer.removeListener('clipper:changed', listener)
  },
})

contextBridge.exposeInMainWorld('activity', {
  get: (): Promise<string | null> => ipcRenderer.invoke('activity:get'),
  onChanged: (callback: (what: string | null) => void) => {
    const listener = (_e: unknown, what: string | null) => callback(what)
    ipcRenderer.on('activity:changed', listener)
    return () => ipcRenderer.removeListener('activity:changed', listener)
  },
})

contextBridge.exposeInMainWorld('assistant', {
  connectClaude: (): Promise<boolean> => ipcRenderer.invoke('assistant:connectClaude'),
  copyConfig: (): Promise<void> => ipcRenderer.invoke('assistant:copyConfig'),
})

contextBridge.exposeInMainWorld('updates', {
  get: () => ipcRenderer.invoke('updates:get'),
  check: () => ipcRenderer.invoke('updates:check'),
  install: () => ipcRenderer.invoke('updates:install'),
  onChanged: (callback: (state: unknown) => void) => {
    const listener = (_e: unknown, state: unknown) => callback(state)
    ipcRenderer.on('updates:changed', listener)
    return () => ipcRenderer.removeListener('updates:changed', listener)
  },
})

contextBridge.exposeInMainWorld('chat', {
  get: (gciPath: string) => ipcRenderer.invoke('chat:get', gciPath),
  ask: (gciPath: string, question: string, frame: number) => ipcRenderer.invoke('chat:ask', gciPath, question, frame),
  stop: () => ipcRenderer.invoke('chat:stop'),
  onLooked: (callback: (what: string) => void) => {
    const listener = (_e: unknown, what: string) => callback(what)
    ipcRenderer.on('chat:looked', listener)
    return () => ipcRenderer.removeListener('chat:looked', listener)
  },
  askInApp: (gciPath: string, question: string, frame: number) => ipcRenderer.invoke('chat:askInApp', gciPath, question, frame),
  onConnected: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('chat:connected', listener)
    return () => ipcRenderer.removeListener('chat:connected', listener)
  },
  onShow: (callback: (where: unknown) => void) => {
    const listener = (_e: unknown, where: unknown) => callback(where)
    ipcRenderer.on('chat:show', listener)
    return () => ipcRenderer.removeListener('chat:show', listener)
  },
  setKey: (key: string) => ipcRenderer.invoke('chat:setKey', key),
  removeKey: () => ipcRenderer.invoke('chat:removeKey'),
  openKeysPage: () => ipcRenderer.invoke('chat:openKeysPage'),
  settings: () => ipcRenderer.invoke('chat:settings'),
  setSettings: (change: unknown) => ipcRenderer.invoke('chat:setSettings', change),
  markWrong: (gciPath: string, turnId: string, why: string | null) => ipcRenderer.invoke('chat:markWrong', gciPath, turnId, why),
  answerOffer: (gciPath: string, turnId: string, text: string | null) => ipcRenderer.invoke('chat:answerOffer', gciPath, turnId, text),
  clear: (gciPath: string) => ipcRenderer.invoke('chat:clear', gciPath),
  copy: (gciPath: string, failed?: { question: string; text: string }) => ipcRenderer.invoke('chat:copy', gciPath, failed),
  notes: () => ipcRenderer.invoke('chat:notes'),
  editNote: (id: string, text: string) => ipcRenderer.invoke('chat:editNote', id, text),
  deleteNotes: (ids: string[]) => ipcRenderer.invoke('chat:deleteNotes', ids),
})

contextBridge.exposeInMainWorld('preview', {
  get: (gciPath: string, still?: boolean, whole?: boolean) => ipcRenderer.invoke('preview:get', gciPath, still, whole),
  whatIf: (gciPath: string, who: string, move: string, at: number) => ipcRenderer.invoke('preview:whatIf', gciPath, who, move, at),
  copyFrame: (at: { x: number; y: number; width: number; height: number }) => ipcRenderer.invoke('preview:copyFrame', at),
  beginExport: () => ipcRenderer.invoke('preview:beginExport'),
  endExport: (name: string, video?: Uint8Array) => ipcRenderer.invoke('preview:endExport', name, video),
  showExport: () => ipcRenderer.invoke('preview:showExport'),
})

contextBridge.exposeInMainWorld('clips', {
  list: () => ipcRenderer.invoke('clips:list'),
  rename: (path: string, name: string) => ipcRenderer.invoke('clips:rename', path, name),
  remove: (paths: string[]) => ipcRenderer.invoke('clips:delete', paths),
  trim: (path: string, trim: { from: number; to: number } | null) => ipcRenderer.invoke('clips:trim', path, trim),
  toCard: (paths: string[]) => ipcRenderer.invoke('clips:toCard', paths),
  whyNotConvert: (paths: string[]) => ipcRenderer.invoke('convert:whyNot', paths),
  convert: (paths: string[], to: string) => ipcRenderer.invoke('convert:to', paths, to),
  onChanged: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('clips:changed', listener)
    return () => ipcRenderer.removeListener('clips:changed', listener)
  },
})

contextBridge.exposeInMainWorld('games', {
  list: () => ipcRenderer.invoke('games:list'),
  make: (to: string, path: string, frame: number, part: { from: number; to: number } | null) => ipcRenderer.invoke('games:make', to, path, frame, part),
  openings: (path: string) => ipcRenderer.invoke('games:openings', path),
  showReplay: (path: string) => ipcRenderer.invoke('games:showReplay', path),
  onChanged: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('games:changed', listener)
    return () => ipcRenderer.removeListener('games:changed', listener)
  },
})

contextBridge.exposeInMainWorld('lessons', {
  list: () => ipcRenderer.invoke('lessons:list'),
  transcript: (id: string) => ipcRenderer.invoke('lessons:transcript', id),
  add: (source: unknown) => ipcRenderer.invoke('lessons:add', source),
  addTo: (id: string, source: unknown) => ipcRenderer.invoke('lessons:addTo', id, source),
  read: (id: string, you?: string) => ipcRenderer.invoke('lessons:read', id, you),
  stop: (id: string) => ipcRenderer.invoke('lessons:stop', id),
  rename: (id: string, title: string) => ipcRenderer.invoke('lessons:rename', id, title),
  setTakeaways: (id: string, takeaways: unknown) => ipcRenderer.invoke('lessons:setTakeaways', id, takeaways),
  setDeleted: (id: string, isDeleted: boolean) => ipcRenderer.invoke('lessons:delete', id, isDeleted),
  makeScenarios: (id: string) => ipcRenderer.invoke('lessons:makeScenarios', id),
  /** Where a file that was dropped here is. */
  pathOf: (file: File) => webUtils.getPathForFile(file),
  onChanged: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('lessons:changed', listener)
    return () => ipcRenderer.removeListener('lessons:changed', listener)
  },
})

contextBridge.exposeInMainWorld('trash', {
  list: () => ipcRenderer.invoke('trash:list'),
  putBack: (paths: string[]) => ipcRenderer.invoke('trash:putBack', paths),
  remove: (paths: string[]) => ipcRenderer.invoke('trash:delete', paths),
  onChanged: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('trash:changed', listener)
    return () => ipcRenderer.removeListener('trash:changed', listener)
  },
})

contextBridge.exposeInMainWorld('messages', {
  notify: (id: number, title: string, body?: string) => ipcRenderer.invoke('messages:notify', id, title, body),
  onSay: (callback: (news: unknown) => void) => void ipcRenderer.on('messages:say', (_e, news) => callback(news)),
  onShow: (callback: (news: unknown) => void) => void ipcRenderer.on('messages:show', (_e, news) => callback(news)),
  onClicked: (callback: (id: number) => void) => void ipcRenderer.on('messages:clicked', (_e, id: number) => callback(id)),
})

contextBridge.exposeInMainWorld('savestates', {
  getSetup: () => ipcRenderer.invoke('savestates:getSetup'),
  setBase: (base: string) => ipcRenderer.invoke('savestates:setBase', base),
  knownTags: () => ipcRenderer.invoke('savestates:knownTags'),
  tagFolders: () => ipcRenderer.invoke('savestates:tagFolders'),
  learnTags: (folder: string) => ipcRenderer.invoke('savestates:learnTags', folder),
  setTag: (tag: string) => ipcRenderer.invoke('savestates:setTag', tag),
  tree: (base: string) => ipcRenderer.invoke('savestates:tree', base),
  scan: (req: unknown) => ipcRenderer.invoke('savestates:scan', req),
  run: (req: unknown) => ipcRenderer.invoke('savestates:run', req),
  cancel: () => ipcRenderer.invoke('savestates:cancel'),
  getProgress: () => ipcRenderer.invoke('savestates:getProgress'),
  onProgress: (callback: (progress: unknown) => void) => {
    const listener = (_e: unknown, progress: unknown) => callback(progress)
    ipcRenderer.on('savestates:progress', listener)
    return () => ipcRenderer.removeListener('savestates:progress', listener)
  },
})

contextBridge.exposeInMainWorld('memcard', {
  getUserSettings: () => ipcRenderer.invoke('memcard:getUserSettings'),
  mergeUserSettings: (partial: unknown) => ipcRenderer.invoke('memcard:mergeUserSettings', partial),
  getPlaylistView: () => ipcRenderer.invoke('memcard:getPlaylistView'),
  setActivePlaylist: (id: string) => ipcRenderer.invoke('memcard:setActivePlaylist', id),
  savePlaylist: (p: unknown) => ipcRenderer.invoke('memcard:savePlaylist', p),
  setInPlaylist: (id: string, scenarios: string[], isIn: boolean) => ipcRenderer.invoke('memcard:setInPlaylist', id, scenarios, isIn),
  setOpponentTag: (scenarios: string[], tag: string) => ipcRenderer.invoke('memcard:setOpponentTag', scenarios, tag),
  deletePlaylist: (id: string) => ipcRenderer.invoke('memcard:deletePlaylist', id),
  trashRecording: (filePath: string) => ipcRenderer.invoke('memcard:trashRecording', filePath),
  renameRecording: (filePath: string, name: string) => ipcRenderer.invoke('memcard:renameRecording', filePath, name),
  onPlaylistsChanged: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('memcard:playlists-changed', listener)
    return () => ipcRenderer.removeListener('memcard:playlists-changed', listener)
  },
  pickDirectory: (defaultPath?: string | null) =>
    ipcRenderer.invoke('memcard:pickDirectory', defaultPath),
  startWatch: (dir: string) => ipcRenderer.invoke('memcard:startWatch', dir),
  stopWatch: (dir: string) => ipcRenderer.invoke('memcard:stopWatch', dir),
  onFolderChanged: (callback: (data: { rootDir: string; eventKind: string; filePath: string }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: { rootDir: string; eventKind: string; filePath: string }) =>
      callback(data)
    ipcRenderer.on('memcard:folder-changed', listener)
    return () => ipcRenderer.removeListener('memcard:folder-changed', listener)
  },
  getWiiSyncStatus: () => ipcRenderer.invoke('memcard:getWiiSyncStatus'),
  onWiiSyncStatus: (callback: (data: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: unknown) => callback(data)
    ipcRenderer.on('memcard:wii-sync-status', listener)
    return () => ipcRenderer.removeListener('memcard:wii-sync-status', listener)
  },
  onWiiSyncDelivered: (callback: (data: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: unknown) => callback(data)
    ipcRenderer.on('memcard:wii-sync-delivered', listener)
    return () => ipcRenderer.removeListener('memcard:wii-sync-delivered', listener)
  },
})

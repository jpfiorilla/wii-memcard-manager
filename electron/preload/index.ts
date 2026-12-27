import { ipcRenderer, contextBridge } from 'electron'

// --------- Expose some API to the Renderer process ---------
contextBridge.exposeInMainWorld('ipcRenderer', {
  on(...args: Parameters<typeof ipcRenderer.on>) {
    const [channel, listener] = args
    return ipcRenderer.on(channel, (event, ...args) => listener(event, ...args))
  },
  off(...args: Parameters<typeof ipcRenderer.off>) {
    const [channel, ...omit] = args
    return ipcRenderer.off(channel, ...omit)
  },
  send(...args: Parameters<typeof ipcRenderer.send>) {
    const [channel, ...omit] = args
    return ipcRenderer.send(channel, ...omit)
  },
  invoke(...args: Parameters<typeof ipcRenderer.invoke>) {
    const [channel, ...omit] = args
    return ipcRenderer.invoke(channel, ...omit)
  },

  // You can expose other APTs you need here.
  // ...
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
  beginExport: () => ipcRenderer.invoke('preview:beginExport'),
  endExport: (name: string, video?: Uint8Array) => ipcRenderer.invoke('preview:endExport', name, video),
  showExport: () => ipcRenderer.invoke('preview:showExport'),
})

contextBridge.exposeInMainWorld('clips', {
  list: () => ipcRenderer.invoke('clips:list'),
  rename: (path: string, name: string) => ipcRenderer.invoke('clips:rename', path, name),
  remove: (paths: string[]) => ipcRenderer.invoke('clips:delete', paths),
  restore: (paths: string[]) => ipcRenderer.invoke('clips:restore', paths),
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
  mergeUserSettings: (partial: {
    gciFolder?: string | null
    rawPath?: string | null
    lastGciPath?: string | null
    folderWatchEnabled?: boolean
    stagingDir?: string | null
    gciBatchDebounceMs?: number
    nintendontSavesRelativePath?: string
    autoBuildRaw?: boolean
    autoCopyToSd?: boolean
    confirmBeforeSdCopy?: boolean
    requireNintendontPath?: boolean
    gciFilenameSanitize?: 'none' | 'ascii-title' | 'ascii-upper' | 'ascii-lower' | 'tmce-short'
    notificationsEnabled?: boolean
    gciPathOverrides?: Record<string, 'neutral' | 'exclude' | 'include'>
    wiiSyncEnabled?: boolean
    wiiSyncPort?: number
    maxReplaysPerCard?: number
    autoOrganizeGcis?: boolean
    mainCharacter?: number | null
    mainCostume?: number | null
    includeArchive?: boolean
  }) => ipcRenderer.invoke('memcard:mergeUserSettings', partial),
  getPlaylistView: () => ipcRenderer.invoke('memcard:getPlaylistView'),
  setActivePlaylist: (id: string) => ipcRenderer.invoke('memcard:setActivePlaylist', id),
  savePlaylist: (p: unknown) => ipcRenderer.invoke('memcard:savePlaylist', p),
  setInPlaylist: (id: string, scenarios: string[], isIn: boolean) => ipcRenderer.invoke('memcard:setInPlaylist', id, scenarios, isIn),
  setOpponentTag: (scenarios: string[], tag: string) => ipcRenderer.invoke('memcard:setOpponentTag', scenarios, tag),
  deletePlaylist: (id: string) => ipcRenderer.invoke('memcard:deletePlaylist', id),
  trashRecording: (filePath: string) => ipcRenderer.invoke('memcard:trashRecording', filePath),
  undoTrash: (filePath: string) => ipcRenderer.invoke('memcard:undoTrash', filePath),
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
  onBatchBuilt: (
    callback: (data: { outputs: { path: string; gameCode: string }[]; errors: string[] }) => void,
  ) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      data: { outputs: { path: string; gameCode: string }[]; errors: string[] },
    ) => callback(data)
    ipcRenderer.on('memcard:batch-built', listener)
    return () => ipcRenderer.removeListener('memcard:batch-built', listener)
  },
  onBatchBuildError: (callback: (data: { error: string }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: { error: string }) => callback(data)
    ipcRenderer.on('memcard:batch-build-error', listener)
    return () => ipcRenderer.removeListener('memcard:batch-build-error', listener)
  },
  onVolumeMounted: (callback: (data: { mountPath: string; savesDir: string }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: { mountPath: string; savesDir: string }) =>
      callback(data)
    ipcRenderer.on('memcard:volume-mounted', listener)
    return () => ipcRenderer.removeListener('memcard:volume-mounted', listener)
  },
  onVolumeUnmounted: (callback: (data: { mountPath: string }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: { mountPath: string }) => callback(data)
    ipcRenderer.on('memcard:volume-unmounted', listener)
    return () => ipcRenderer.removeListener('memcard:volume-unmounted', listener)
  },
  onSdTransferDone: (callback: (data: { destPath: string; localPath: string }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: { destPath: string; localPath: string }) =>
      callback(data)
    ipcRenderer.on('memcard:sd-transfer-done', listener)
    return () => ipcRenderer.removeListener('memcard:sd-transfer-done', listener)
  },
  onSdTransferError: (callback: (data: { error: string; localPath: string }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: { error: string; localPath: string }) =>
      callback(data)
    ipcRenderer.on('memcard:sd-transfer-error', listener)
    return () => ipcRenderer.removeListener('memcard:sd-transfer-error', listener)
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

// --------- Preload scripts loading ---------
function domReady(condition: DocumentReadyState[] = ['complete', 'interactive']) {
  return new Promise(resolve => {
    if (condition.includes(document.readyState)) {
      resolve(true)
    } else {
      document.addEventListener('readystatechange', () => {
        if (condition.includes(document.readyState)) {
          resolve(true)
        }
      })
    }
  })
}

const safeDOM = {
  append(parent: HTMLElement, child: HTMLElement) {
    if (!Array.from(parent.children).find(e => e === child)) {
      return parent.appendChild(child)
    }
  },
  remove(parent: HTMLElement, child: HTMLElement) {
    if (Array.from(parent.children).find(e => e === child)) {
      return parent.removeChild(child)
    }
  },
}

/**
 * https://tobiasahlin.com/spinkit
 * https://connoratherton.com/loaders
 * https://projects.lukehaas.me/css-loaders
 * https://matejkustec.github.io/SpinThatShit
 */
function useLoading() {
  const className = `loaders-css__square-spin`
  const styleContent = `
@keyframes square-spin {
  25% { transform: perspective(100px) rotateX(180deg) rotateY(0); }
  50% { transform: perspective(100px) rotateX(180deg) rotateY(180deg); }
  75% { transform: perspective(100px) rotateX(0) rotateY(180deg); }
  100% { transform: perspective(100px) rotateX(0) rotateY(0); }
}
.${className} > div {
  animation-fill-mode: both;
  width: 50px;
  height: 50px;
  background: #fff;
  animation: square-spin 3s 0s cubic-bezier(0.09, 0.57, 0.49, 0.9) infinite;
}
.app-loading-wrap {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #282c34;
  z-index: 9;
}
    `
  const oStyle = document.createElement('style')
  const oDiv = document.createElement('div')

  oStyle.id = 'app-loading-style'
  oStyle.innerHTML = styleContent
  oDiv.className = 'app-loading-wrap'
  oDiv.innerHTML = `<div class="${className}"><div></div></div>`

  return {
    appendLoading() {
      safeDOM.append(document.head, oStyle)
      safeDOM.append(document.body, oDiv)
    },
    removeLoading() {
      safeDOM.remove(document.head, oStyle)
      safeDOM.remove(document.body, oDiv)
    },
  }
}

// ----------------------------------------------------------------------

const { appendLoading, removeLoading } = useLoading()
domReady().then(appendLoading)

window.onmessage = (ev) => {
  ev.data.payload === 'removeLoading' && removeLoading()
}

setTimeout(removeLoading, 4999)
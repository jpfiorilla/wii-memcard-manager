/** What the window and the tray menu get told. */
import { BrowserWindow } from 'electron'
import { EventEmitter } from 'node:events'
import { log } from '../log'
import { track } from '../usage'

/** Renderer events that are worth keeping in the log file (everything except UI chatter). */
const LOGGED_CHANNELS = /batch-built|batch-build-error|sd-transfer|wii-sync-(request|delivered)/

/** Tells every window. */
export function broadcast(channel: string, payload: unknown) {
  const quiet =
    channel === 'memcard:batch-built' &&
    (payload as { outputs?: unknown[]; errors?: unknown[] })?.outputs?.length === 0 &&
    (payload as { errors?: unknown[] })?.errors?.length === 0
  if (LOGGED_CHANNELS.test(channel) && !quiet) {
    const isError = /error/.test(channel)
    ;(isError ? log.warn : log.info)(`[${channel.replace('memcard:', '')}]`, payload)
    track('flow', channel.replace('memcard:', ''))
  }
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send(channel, payload)
  }
}

const playlistEvents = new EventEmitter()
/** The tray menu listens so its checkmark follows changes made in the window (and vice versa). */
export function onPlaylistsChanged(fn: () => void): void {
  playlistEvents.on('changed', fn)
}
export function playlistsChanged() {
  playlistEvents.emit('changed')
  broadcast('memcard:playlists-changed', {})
}

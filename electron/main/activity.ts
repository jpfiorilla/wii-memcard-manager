/** What the app is doing right now. The window's header shows a spinner while there is anything. */
import { EventEmitter } from 'node:events'

const running = new Map<symbol, { what: string; isReading: boolean }>()
const events = new EventEmitter()
let shown: string | null = null

/** The work that started last, in words, or null when nothing is going on. */
export const currentActivity = (): string | null => [...running.values()].at(-1)?.what ?? null

/** Like currentActivity, but only what closing the app would cut off: not things that are just being read. */
export const unfinishedWork = (): string | null => [...running.values()].findLast((r) => !r.isReading)?.what ?? null

function update() {
  const now = currentActivity()
  if (now === shown) return
  shown = now
  events.emit('changed', now)
}

/** Marks work as started. Call what it returns once, or more, when the work is over. */
export function beginActivity(what: string, isReading = false): () => void {
  const id = Symbol(what)
  running.set(id, { what, isReading })
  update()
  return () => {
    if (running.delete(id)) update()
  }
}

/** Marks work as going on for as long as `work` takes, however it ends. */
export async function during<T>(what: string, work: () => T | Promise<T>, isReading = false): Promise<T> {
  const end = beginActivity(what, isReading)
  try {
    return await work()
  } finally {
    end()
  }
}

export function onActivityChanged(fn: (what: string | null) => void) {
  events.on('changed', fn)
}

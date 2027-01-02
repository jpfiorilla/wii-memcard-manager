/**
 * A transcript from wherever it came from: copied off YouTube, a .srt or .vtt, or one with names in it from a call.
 * Pure, so it is unit-tested.
 */
import type { Line } from './types'

const CLOCK = String.raw`(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:[.,]\d+)?`
/** "(1:20) text", "[1:20] text", "1:20 text" or the time on a line of its own. */
const TIMED = new RegExp(String.raw`^\s*[([]?${CLOCK}[)\]]?(?:\s*-->.*|\s+(.*)|\s*)$`)
/** "Name: text". Short, and not a sentence that has a colon in it. */
const NAMED = /^([\p{L}\p{N}_.#'-]+(?: [\p{L}\p{N}_.#'-]+){0,2}):\s+(.+)$/u
/** "Name  0:12", the way Zoom and Discord bots write it, with what was said on the next line. */
const NAME_THEN_TIME = new RegExp(String.raw`^([\p{L}\p{N}_.#' -]{1,40}?)\s+[([]?${CLOCK}[)\]]?\s*$`, 'u')
/** A name has to come back to be one: "Note: ..." is just how a sentence starts. */
const TIMES_A_NAME_IS_USED = 2

const seconds = (h: string | undefined, m: string, s: string) => Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s)
const clean = (text: string) => text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

export function readTranscript(raw: string): Line[] {
  const rows = raw.replace(/^\uFEFF/, '').split(/\r?\n/)
  const isCaptions = rows.some((r) => /-->/.test(r))
  const found: Line[] = []
  let at: number | null = null
  let name: string | undefined
  /** Until something is said, a time is waiting for its words. */
  let isWaiting = false
  const say = (text: string) => {
    const said = clean(text)
    if (!said) return
    // Captions that roll repeat the line before.
    if (isCaptions && found.at(-1)?.text === said) return
    found.push({ at: isWaiting || !found.length ? at : null, ...(name && { name }), text: said })
    isWaiting = false
  }
  for (const row of rows) {
    if (!row.trim() || /^(WEBVTT|NOTE\b|STYLE\b|Kind:|Language:)/.test(row) || (isCaptions && /^\d+$/.test(row.trim()))) continue
    const timed = TIMED.exec(row)
    if (timed) {
      ;[at, isWaiting] = [seconds(timed[1], timed[2], timed[3]), true]
      if (timed[4]) say(timed[4])
      continue
    }
    const both = NAME_THEN_TIME.exec(row)
    if (both) {
      ;[name, at, isWaiting] = [both[1].trim(), seconds(both[2], both[3], both[4]), true]
      continue
    }
    say(row)
  }
  const named = found.map((l) => (l.name ? null : NAMED.exec(l.text)))
  const uses = new Map<string, number>()
  for (const m of named) if (m) uses.set(m[1], (uses.get(m[1]) ?? 0) + 1)
  const lines = found.map((l, i) => {
    const m = named[i]
    return m && uses.get(m[1])! >= TIMES_A_NAME_IS_USED ? { ...l, name: m[1], text: m[2] } : l
  })
  // What comes before the first time is a heading.
  const first = lines.findIndex((l) => l.at !== null)
  return first > 0 && lines.slice(first).filter((l) => l.at !== null).length > 1 ? lines.slice(first) : lines
}

/** Everyone the file names, in the order they speak. */
export const namesIn = (lines: Line[]) => [...new Set(lines.flatMap((l) => l.name ?? []))]

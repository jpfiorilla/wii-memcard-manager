/**
 * Planning for "Make savestates from replays": which .slp files in a chosen folder still need
 * their D-pad-down savestates. Pure (no Electron), so it is unit-tested.
 *
 * A replay counts as done when either
 *   - the savestate ledger has it at its current size (written by the live pipeline and by batch
 *     runs, including games that had no presses), or
 *   - a .gci made from it is anywhere in the GCI folder under the old naming
 *     ("- <replay name>-<n>.gci"), which covers games turned into savestates before the ledger existed.
 * Deleting a savestate does not make its game "new" again, so a re-run never brings back ones
 * you trashed unless you ask it to redo everything.
 */
import path from 'node:path'

export type LedgerEntry = { size: number; made: number; at: string }
export type Ledger = Record<string, LedgerEntry>

export type ReplayFile = { path: string; size: number }

export type BatchPlan = {
  total: number
  done: number
  todo: string[]
}

/** The replay a generated savestate came from, from its file name ("falco FoD 2.22 - Game_2026...-1.gci"). */
export function replayStemOfGci(fileName: string): string | null {
  const m = fileName.match(/ - (.+)-\d+\.gci$/i)
  return m ? m[1] : null
}

export function planBatch(replays: ReplayFile[], ledger: Ledger, gciFileNames: string[], redo: boolean): BatchPlan {
  const stemsWithGcis = new Set<string>()
  for (const n of gciFileNames) {
    const stem = replayStemOfGci(n)
    if (stem) stemsWithGcis.add(stem)
  }
  const todo: string[] = []
  let done = 0
  for (const r of replays) {
    const stem = path.basename(r.path).replace(/\.slp$/i, '')
    const isDone = ledger[r.path]?.size === r.size || stemsWithGcis.has(stem)
    if (isDone) done++
    if (!isDone || redo) todo.push(r.path)
  }
  // Oldest game first, so savestates land in the order they were played.
  todo.sort()
  return { total: replays.length, done, todo }
}

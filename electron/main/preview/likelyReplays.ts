import type { Ledger } from '../clipper/replayBatch'

/** A savestate is written moments before its replay is recorded in the ledger. */
const WINDOW_MS = 5 * 60_000
const MAX_TRIES = 6

/** Replays that had savestates made around when this .gci was written, closest first. */
export function likelyReplays(ledger: Ledger, madeAtMs: number): string[] {
  return Object.entries(ledger)
    .map(([replay, e]) => ({ replay, made: e.made, gap: Math.abs(Date.parse(e.at) - madeAtMs) }))
    .filter((r) => r.made > 0 && r.gap < WINDOW_MS)
    .sort((a, b) => a.gap - b.gap)
    .slice(0, MAX_TRIES)
    .map((r) => r.replay)
}

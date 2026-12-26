/** Which frame of a clip to show now, going round and round. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { Part } from "./part";

export const FPS = 60;
/** Hold the first and last moments so the loop reads as start → finish. */
const HOLD_START_MS = 500;
const HOLD_END_MS = 700;
/** Between times round a part. */
const PART_GAP_MS = 500;

/** Where the loop is in time, for sound. */
export type LoopClock = {
  now: () => { startedAt: number; loopMs: number };
  /** How long into the loop a frame comes, or null when it isn't in it. */
  msOf: (frame: number) => number | null;
};

type Pace = { holdStartMs?: number; /** On the last frame of a part. */ gapMs?: number; /** 1 is the speed of the game. */ speed?: number };

/**
 * The frame, a way to jump to another (it says where it ended up), and the clock. Pausing holds it there; it carries on from the same frame afterwards.
 * A part plays from its start, and leaving it carries on from where that was.
 * `startAt` is a frame to start on instead of the first.
 */
export function useLoop(count: number, isPaused: boolean, part: Part | null = null, { holdStartMs = HOLD_START_MS, gapMs = PART_GAP_MS, speed = 1 }: Pace = {}, startAt = 0) {
  const fps = FPS * speed;
  const from = part?.from ?? 0;
  const to = part?.to ?? count;
  const lead = part ? 0 : holdStartMs;
  const loopMs = lead + ((to - from) / fps) * 1000 + (part ? gapMs : HOLD_END_MS);
  const first = Math.max(from, Math.min(to - 1, startAt));
  const [frame, setFrame] = useState(first);
  const now = useRef(first);
  /** Only the part it starts on starts partway through. */
  const startsIn = useRef(part);
  const elapsed = useRef(0);
  const start = useRef(0);

  /** Stays inside the part, unless it's on the way out of it. */
  const seek = (target: number, isLeaving = false) => {
    const [first, end] = isLeaving ? [0, count] : [from, to];
    now.current = Math.max(first, Math.min(end - 1, target));
    // Half a frame in, so carrying on from here shows this frame first.
    elapsed.current = lead + ((now.current - from + 0.5) / fps) * 1000;
    start.current = performance.now() - elapsed.current;
    setFrame(now.current);
    return now.current;
  };

  // A new part plays from its start. Leaving one carries on from where that was.
  const [shown, setShown] = useState({ from, to });
  if (shown.from !== from || shown.to !== to) {
    setShown({ from, to });
    if (part) setFrame(from);
  }
  const isPart = part !== null;
  useEffect(() => {
    const isFirst = startsIn.current?.from === from && startsIn.current.to === to;
    if (isPart && !isFirst) now.current = from;
    if (!isFirst) startsIn.current = null;
    elapsed.current = now.current === from ? 0 : lead + ((now.current - from + 0.5) / fps) * 1000;
    start.current = performance.now() - elapsed.current;
  }, [isPart, from, to, lead, fps]);

  useEffect(() => {
    if (isPaused || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    start.current = performance.now() - elapsed.current;
    let raf = 0;
    const tick = (time: number) => {
      elapsed.current = Math.max(0, time - start.current) % loopMs;
      now.current = Math.max(from, Math.min(to - 1, from + Math.floor(((elapsed.current - lead) / 1000) * fps)));
      setFrame(now.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [count, isPaused, from, to, lead, loopMs, fps]);

  const clock = useMemo<LoopClock>(
    () => ({
      now: () => ({ startedAt: start.current, loopMs }),
      msOf: (f) => (f < from || f >= to ? null : lead + ((f - from) / fps) * 1000),
    }),
    [from, to, lead, loopMs, fps],
  );
  return [frame, seek, clock] as const;
}

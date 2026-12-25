/** Which frame of a clip to show now, going round and round. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { Part } from "./rhythm";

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

/** The frame, a way to jump to another (it says where it ended up), and the clock. Pausing holds it there; it carries on from the same frame afterwards. */
export function useLoop(count: number, isPaused: boolean, part: Part | null = null, holdStartMs = HOLD_START_MS) {
  const from = part?.from ?? 0;
  const to = part?.to ?? count;
  const lead = part ? 0 : holdStartMs;
  const loopMs = lead + ((to - from) / FPS) * 1000 + (part ? PART_GAP_MS : HOLD_END_MS);
  const [frame, setFrame] = useState(from);
  const elapsed = useRef(0);
  const start = useRef(0);

  const seek = (target: number) => {
    const next = Math.max(from, Math.min(to - 1, target));
    // Half a frame in, so carrying on from here shows this frame first.
    elapsed.current = lead + ((next - from + 0.5) / FPS) * 1000;
    start.current = performance.now() - elapsed.current;
    setFrame(next);
    return next;
  };

  // A new part plays from its start.
  const [shown, setShown] = useState({ from, to });
  if (shown.from !== from || shown.to !== to) {
    setShown({ from, to });
    setFrame(from);
  }
  useEffect(() => {
    elapsed.current = 0;
    start.current = performance.now();
  }, [from, to]);

  useEffect(() => {
    if (isPaused || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    start.current = performance.now() - elapsed.current;
    let raf = 0;
    const tick = (now: number) => {
      elapsed.current = Math.max(0, now - start.current) % loopMs;
      const at = from + Math.floor(((elapsed.current - lead) / 1000) * FPS);
      setFrame(Math.max(from, Math.min(to - 1, at)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [count, isPaused, from, to, lead, loopMs]);

  const clock = useMemo<LoopClock>(
    () => ({
      now: () => ({ startedAt: start.current, loopMs }),
      msOf: (f) => (f < from || f >= to ? null : lead + ((f - from) / FPS) * 1000),
    }),
    [from, to, lead, loopMs],
  );
  return [frame, seek, clock] as const;
}

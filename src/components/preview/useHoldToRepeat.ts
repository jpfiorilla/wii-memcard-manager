/** Does something once when a press starts, then slowly over and over until it's let go, a bit faster if it's held a while. */
import { useCallback, useEffect, useRef } from "react";

const DELAY_MS = 350;
/** Ten a second to begin with: a sixth of full speed when each one is a frame. */
const SLOW_MS = 100;
/** About twenty a second in the end. */
const FAST_MS = 50;
/** Picks up between these, counted from the start of the press. */
const RAMP_FROM_MS = 1200;
const RAMP_TO_MS = 2800;

export function repeatEvery(heldMs: number): number {
  const t = Math.min(1, Math.max(0, (heldMs - RAMP_FROM_MS) / (RAMP_TO_MS - RAMP_FROM_MS)));
  return SLOW_MS + (FAST_MS - SLOW_MS) * t;
}

/** `every` gives the time to the next one, from how long it's been held. */
export function useHoldToRepeat<T>(action: (arg: T) => void, every: (heldMs: number) => number = repeatEvery) {
  const latest = useRef({ action, every });
  useEffect(() => {
    latest.current = { action, every };
  });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const stop = useCallback(() => clearTimeout(timer.current), []);
  const start = useCallback(
    (arg: T) => {
      stop();
      const startedAt = performance.now();
      const repeat = () => {
        latest.current.action(arg);
        timer.current = setTimeout(repeat, latest.current.every(performance.now() - startedAt));
      };
      latest.current.action(arg);
      timer.current = setTimeout(repeat, DELAY_MS);
    },
    [stop],
  );

  useEffect(() => {
    // Letting go counts wherever the pointer ended up, and so does leaving the window.
    const ends = ["pointerup", "pointercancel", "blur"];
    ends.forEach((e) => window.addEventListener(e, stop));
    return () => {
      ends.forEach((e) => window.removeEventListener(e, stop));
      stop();
    };
  }, [stop]);

  return { start, stop };
}

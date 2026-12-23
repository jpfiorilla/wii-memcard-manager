/** Does something once when a press starts, then slowly over and over until it's let go. */
import { useCallback, useEffect, useRef } from "react";

const DELAY_MS = 350;
/** Ten a second: a sixth of full speed when each one is a frame. */
const EVERY_MS = 100;

export function useHoldToRepeat<T>(action: (arg: T) => void) {
  const latest = useRef(action);
  useEffect(() => {
    latest.current = action;
  });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const stop = useCallback(() => clearTimeout(timer.current), []);
  const start = useCallback(
    (arg: T) => {
      stop();
      const repeat = () => {
        latest.current(arg);
        timer.current = setTimeout(repeat, EVERY_MS);
      };
      latest.current(arg);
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

import { useEffect, useRef, useState } from "react";
import { fade, isFaded, isSame, type Faded, type Fades } from "./driftFade";

const FRAME = 1000 / 60;

/** What to draw of `things`, fading in and out. Keep calling it when there are none, since the last one is still going. */
export function useFade<T extends Fades>(things: T[]): Faded<T>[] {
  const [shown, setShown] = useState<Faded<T>[]>([]);
  const latest = useRef({ shown, at: 0 });
  useEffect(() => {
    let id = 0;
    const step = (now: number) => {
      const { shown: before, at } = latest.current;
      // It may have been a while since anything changed.
      const next = fade(before, things, now - at < FRAME * 4 ? now - at : FRAME);
      latest.current = { shown: next, at: now };
      if (next.length || before.length) setShown(next);
      if (!isFaded(next, things)) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [things]);
  // Where they are right now, however far along it is.
  return shown.map((f) => ({ ...f, it: things.find((d) => isSame(d, f.it)) ?? f.it }));
}

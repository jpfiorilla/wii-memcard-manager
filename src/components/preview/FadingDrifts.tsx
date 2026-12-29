import { useEffect, useRef, useState } from "react";
import type { Drift } from "./drift";
import { DriftMarks } from "./DriftMarks";
import { fadeDrifts, isFaded, isSameFall, type FadingDrift } from "./driftFade";

const FRAME = 1000 / 60;

/** The drift cones, fading in and out. It's always there, since the last one is still going after there's nothing to show. */
export function FadingDrifts({ drifts, scale, isPaused }: { drifts: Drift[]; scale: number; isPaused: boolean }) {
  const [shown, setShown] = useState<FadingDrift[]>([]);
  const latest = useRef({ shown, at: 0 });
  useEffect(() => {
    let id = 0;
    const step = (now: number) => {
      const { shown: before, at } = latest.current;
      // It may have been a while since anything changed.
      const next = fadeDrifts(before, drifts, now - at < FRAME * 4 ? now - at : FRAME);
      latest.current = { shown: next, at: now };
      if (next.length || before.length) setShown(next);
      if (!isFaded(next, drifts)) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [drifts]);
  // Where they are right now, however far along it is.
  const now = shown.map((f) => ({ ...f, drift: drifts.find((d) => isSameFall(d, f.drift)) ?? f.drift }));
  return <DriftMarks drifts={now} scale={scale} isPaused={isPaused} />;
}

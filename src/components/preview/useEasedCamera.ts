import { useEffect, useRef, useState } from "react";

const EASE_MS = 220;
type Box = number[];
const boxOf = (camera: string): Box => camera.split(" ").map(Number);

/**
 * The camera, moving over to `other` when there is one and back when there isn't, instead of jumping. While it goes
 * back it remembers how far off it was.
 */
export function useEasedCamera(camera: string, other: string | null): string {
  const [share, setShare] = useState(0);
  const [off, setOff] = useState<Box>([0, 0, 0, 0]);
  const base = boxOf(camera);
  const next = other === null ? off : boxOf(other).map((n, i) => n - base[i]);
  if (next.some((n, i) => Math.abs(n - off[i]) > 0.005)) setOff(next);
  const shareRef = useRef(share);
  const to = other === null ? 0 : 1;
  useEffect(() => {
    const from = shareRef.current;
    if (from === to) return;
    const isInstant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let id = 0;
    const tick = () => {
      const done = isInstant ? 1 : Math.min(1, (performance.now() - start) / EASE_MS);
      shareRef.current = from + (to - from) * (1 - (1 - done) ** 3);
      setShare(shareRef.current);
      if (done < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [to]);
  return share === 0 ? camera : base.map((n, i) => (n + next[i] * share).toFixed(2)).join(" ");
}

import { useEffect, useState } from "react";
import type { Openings } from "@/vite-env";

type Result = Openings | { error: string };
/** A game that's over doesn't change. */
const cache = new Map<string, Result>();

/** Every opening of a game, or null while it's being read. */
export function useOpenings(path: string): Result | null {
  const [loaded, setLoaded] = useState<{ path: string; result: Result } | null>(null);
  useEffect(() => {
    if (cache.has(path)) return;
    let isCurrent = true;
    void window.games.openings(path).then((r) => {
      const result = r.ok ? { openings: r.openings, stood: r.stood } : { error: r.error };
      if (r.ok) cache.set(path, result);
      if (isCurrent) setLoaded({ path, result });
    });
    return () => {
      isCurrent = false;
    };
  }, [path]);
  return cache.get(path) ?? (loaded?.path === path ? loaded.result : null);
}

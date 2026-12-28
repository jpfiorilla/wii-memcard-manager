import { useEffect, useState } from "react";
import type { CardRecording, Scene } from "@/vite-env";

type Result = { scene: Scene } | { error: string };

/** Enough for a card of stills plus the clips looked at lately, so going back to one is instant. */
const MAX_CACHED = 80;
/** A whole game is as big as fifty clips. */
const MAX_GAMES = 2;
const cache = new Map<string, Result>();

function remember(key: string, result: Result) {
  cache.set(key, result);
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
  const games = [...cache.keys()].filter((k) => k.includes(":game:"));
  for (const old of games.slice(0, -MAX_GAMES)) cache.delete(old);
}

/** What a savestate looks like, or null while it's being read. `still` skips finding its movement, `whole` goes past where a clip is trimmed. */
export function useScene({ path, mtimeMs, trim }: CardRecording, still = false, whole = false): Result | null {
  const key = `${still}:${mtimeMs}:${whole || !trim ? "" : `${trim.from}-${trim.to}`}:${path}`;
  const [loaded, setLoaded] = useState<{ key: string; result: Result } | null>(null);
  const cached = cache.get(key);

  useEffect(() => {
    if (cache.has(key)) return;
    let isCurrent = true;
    window.preview
      .get(path, still, whole)
      .then((r) => {
        if (r.ok) remember(key, { scene: r.scene });
        if (isCurrent) setLoaded({ key, result: r.ok ? { scene: r.scene } : { error: r.error } });
      })
      .catch(() => isCurrent && setLoaded({ key, result: { error: "Preview unavailable" } }));
    return () => {
      isCurrent = false;
    };
  }, [key, path, still, whole]);

  return cached ?? (loaded?.key === key ? loaded.result : null);
}

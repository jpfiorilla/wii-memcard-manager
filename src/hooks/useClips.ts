import { useCallback, useEffect, useState } from "react";
import type { CardRecording } from "@/vite-env";

/** The clips you made with D-pad right, then the punishes you missed, newest first. They stand in for scenarios wherever one can be shown. */
export function useClips() {
  const [clips, setClips] = useState<CardRecording[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => {
    let isCurrent = true;
    const refresh = () => void window.clips.list().then((list) => {
        if (!isCurrent) return;
        setClips(list);
        setIsLoaded(true);
      });
    refresh();
    const off = window.clips.onChanged(refresh);
    return () => {
      isCurrent = false;
      off();
    };
  }, []);

  const rename = useCallback(async (path: string, name: string) => {
    setClips((now) => now.map((c) => (c.path === path ? { ...c, name } : c)));
    await window.clips.rename(path, name);
    return path;
  }, []);
  /** What's kept, counted in the whole clip, or null for all of it. */
  const trim = useCallback(async (path: string, part: CardRecording["trim"] | null) => {
    await window.clips.trim(path, part ?? null);
    setClips(await window.clips.list());
  }, []);
  const remove = useCallback(async (gone: CardRecording[]) => {
    const paths = gone.map((c) => c.path);
    setClips((now) => now.filter((c) => !paths.includes(c.path)));
    await window.clips.remove(paths);
    // A clip is called the same in the Trash.
    return paths;
  }, []);
  return { clips, isLoaded, rename, trim, remove };
}

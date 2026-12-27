import { useCallback, useEffect, useState } from "react";
import type { CardRecording } from "@/vite-env";

/** The clips you made with D-pad right, then the punishes you missed, newest first. They stand in for scenarios wherever one can be shown. */
export function useClips() {
  const [clips, setClips] = useState<CardRecording[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [deleted, setDeleted] = useState<CardRecording[]>([]);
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
  const remove = useCallback((gone: CardRecording[]) => {
    const paths = gone.map((c) => c.path);
    setClips((now) => now.filter((c) => !paths.includes(c.path)));
    setDeleted(gone);
    void window.clips.remove(paths);
  }, []);
  const undo = useCallback(async () => {
    const paths = deleted.map((c) => c.path);
    setDeleted([]);
    await window.clips.restore(paths);
    setClips(await window.clips.list());
    return paths;
  }, [deleted]);
  const undoName = deleted.length ? (deleted.length > 1 ? `${deleted.length} clips` : deleted[0].name) : null;
  return { clips, isLoaded, rename, trim, remove, undo, undoName };
}

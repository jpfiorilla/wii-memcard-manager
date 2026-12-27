import { useCallback, useEffect, useState } from "react";
import { sayProblem } from "@/components/messages/messages";
import type { CardRecording } from "@/vite-env";

/** What you deleted in the last 30 days, newest first. They play like anything else. */
export function useTrash() {
  const [items, setItems] = useState<CardRecording[]>([]);
  useEffect(() => {
    let isCurrent = true;
    const refresh = () => void window.trash.list().then((list) => isCurrent && setItems(list));
    refresh();
    const offs = [window.trash.onChanged(refresh), window.memcard.onPlaylistsChanged(refresh)];
    return () => {
      isCurrent = false;
      offs.forEach((off) => off());
    };
  }, []);

  /** Resolves to where they are now. */
  const putBack = useCallback(async (paths: string[]) => {
    const { done, error } = await window.trash.putBack(paths);
    if (error) sayProblem("Could not put it back", error);
    return done;
  }, []);
  const remove = useCallback(async (paths: string[]) => {
    setItems((now) => now.filter((r) => !paths.includes(r.path)));
    await window.trash.remove(paths);
  }, []);
  return { items, putBack, remove };
}
export type Trash = ReturnType<typeof useTrash>;

import { useEffect, useState } from "react";
import type { Lesson } from "@/vite-env";

/** Your lessons, newest first. */
export function useLessons(): Lesson[] {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  useEffect(() => {
    let isCurrent = true;
    const refresh = () => void window.lessons.list().then((list) => isCurrent && setLessons(list.sort((a, b) => b.at - a.at)));
    refresh();
    const offs = [window.lessons.onChanged(refresh), window.games.onChanged(refresh), window.chat.onConnected(refresh)];
    return () => {
      isCurrent = false;
      offs.forEach((off) => off());
    };
  }, []);
  return lessons;
}

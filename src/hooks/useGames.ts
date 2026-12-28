import { useCallback, useEffect, useState } from "react";
import { goTo, say, sayProblem } from "@/components/messages/messages";
import type { Part } from "@/components/preview/part";
import type { CardRecording } from "@/vite-env";

/** Your whole games, newest first. They stand in for scenarios wherever one can be shown. */
export function useGames() {
  const [games, setGames] = useState<CardRecording[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => {
    let isCurrent = true;
    const refresh = () =>
      void window.games.list().then((list) => {
        if (!isCurrent) return;
        setGames(list);
        setIsLoaded(true);
      });
    refresh();
    const off = window.games.onChanged(refresh);
    return () => {
      isCurrent = false;
      off();
    };
  }, []);
  /** Makes a scenario or a clip out of one, from the frame it's on or the part that's picked. */
  const make = useCallback(async (to: "scenarios" | "clips", game: CardRecording, frame: number, part: Part | null) => {
    const what = to === "clips" ? "clip" : "scenario";
    const r = await window.games.make(to, game.path, frame, part);
    if (!r.ok) return sayProblem(`Could not make a ${what}`, r.error);
    say({ title: `Saved ${r.name}`, action: { label: "Show", run: () => goTo({ to: r.to, paths: [r.path] }) } });
  }, []);
  return { games, isLoaded, make };
}

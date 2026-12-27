import { useRef, useState } from "react";
import { useSnackbar } from "notistack";
import type { CardRecording } from "@/vite-env";

export type ConvertTo = "clips" | "scenarios";
/** Where things went, so it can be undone. */
type Last = { to: ConvertTo; paths: string[]; name: string };

const LATEST = "latest";
const one = { clips: "clip", scenarios: "scenario" };

/** Moves scenarios to Clips or clips to Scenarios. One go at a time. */
export function useConvert(onDone: (to: ConvertTo, paths: string[]) => void) {
  const { enqueueSnackbar } = useSnackbar();
  const [last, setLast] = useState<Last | null>(null);
  const isBusy = useRef(false);

  const run = async (paths: string[], name: string, to: ConvertTo): Promise<string[]> => {
    if (isBusy.current) return [];
    isBusy.current = true;
    try {
      const { done, error } = await window.clips.convert(paths, to);
      if (error) enqueueSnackbar(`Could not convert ${paths.length > 1 ? `${paths.length - done.length} of ${paths.length}` : name}: ${error}`, { variant: "error" });
      const went = done.map((d) => d.path);
      if (!went.length) return [];
      if (to === "scenarios") {
        // Otherwise it would be gone from one tab without showing up in the other.
        const { card, active } = await window.memcard.getPlaylistView();
        if (active !== LATEST && !card.some((r) => went.includes(r.path))) await window.memcard.setActivePlaylist(LATEST);
      }
      onDone(to, went);
      return went;
    } finally {
      isBusy.current = false;
    }
  };

  const convert = async (recordings: CardRecording[], to: ConvertTo) => {
    const name = recordings.length > 1 ? `${recordings.length} ${to === "clips" ? "scenarios" : "clips"}` : recordings[0].name;
    const paths = await run(recordings.map((r) => r.path), name, to);
    if (paths.length) setLast({ to, paths, name });
  };
  const undo = async () => {
    if (!last) return;
    setLast(null);
    await run(last.paths, last.name, last.to === "clips" ? "scenarios" : "clips");
  };
  return { convert, undo, forget: () => setLast(null), undoable: last && { name: last.name, to: last.to } };
}

export const convertLabel = (count: number, to: ConvertTo) => `Convert ${count > 1 ? `${count} ` : ""}to ${count > 1 ? to : one[to]}`;

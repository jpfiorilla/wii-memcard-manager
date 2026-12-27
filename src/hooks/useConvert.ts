import { useRef } from "react";
import { sayProblem } from "@/components/messages/messages";
import { sayWithUndo } from "@/undo";
import type { CardRecording } from "@/vite-env";

export type ConvertTo = "clips" | "scenarios";
const one = { clips: "clip", scenarios: "scenario" };
const title = { clips: "Clips", scenarios: "Scenarios" };

/** Moves scenarios to Clips or clips to Scenarios. One go at a time. */
export function useConvert(onDone: (to: ConvertTo, paths: string[]) => void) {
  const isBusy = useRef(false);

  const run = async (paths: string[], name: string, to: ConvertTo): Promise<string[]> => {
    if (isBusy.current) return [];
    isBusy.current = true;
    try {
      const { done, error } = await window.clips.convert(paths, to);
      if (error) sayProblem(`Could not convert ${paths.length > 1 ? `${paths.length - done.length} of ${paths.length}` : name}`, error);
      const went = done.map((d) => d.path);
      if (went.length) onDone(to, went);
      return went;
    } finally {
      isBusy.current = false;
    }
  };

  return async (recordings: CardRecording[], to: ConvertTo) => {
    const from = to === "clips" ? "scenarios" : "clips";
    const name = recordings.length > 1 ? `${recordings.length} ${from}` : recordings[0].name;
    const paths = await run(recordings.map((r) => r.path), name, to);
    if (!paths.length) return;
    const went = recordings.length > 1 ? `${paths.length} ${paths.length > 1 ? from : one[from]}` : name;
    sayWithUndo({ title: `${went} ${paths.length > 1 ? "are" : "is"} in ${title[to]} now` }, () => run(paths, went, from));
  };
}

export const convertLabel = (count: number, to: ConvertTo) => `Convert ${count > 1 ? `${count} ` : ""}to ${count > 1 ? to : one[to]}`;

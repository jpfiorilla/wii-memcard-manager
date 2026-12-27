import { useRef } from "react";
import { say, sayProblem } from "@/components/messages/messages";
import type { CardRecording } from "@/vite-env";

/** Makes missed punishes into scenarios, which puts them on the card. One go at a time. */
export function useToCard() {
  const isBusy = useRef(false);
  return async (recordings: CardRecording[]) => {
    if (isBusy.current) return;
    isBusy.current = true;
    const name = recordings.length > 1 ? `${recordings.length} missed punishes` : recordings[0].name;
    try {
      const { made, error } = await window.clips.toCard(recordings.map((r) => r.path));
      if (made === recordings.length) say({ title: `${name} ${made > 1 ? "are" : "is"} in Scenarios now` });
      else sayProblem(`Could not put ${made ? recordings.length - made : name} on the card`, error ?? "nothing came out");
    } finally {
      isBusy.current = false;
    }
  };
}

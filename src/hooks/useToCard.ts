import { useRef } from "react";
import { useSnackbar } from "notistack";
import type { CardRecording } from "@/vite-env";

/** Makes missed punishes into scenarios, which puts them on the card. One go at a time. */
export function useToCard() {
  const { enqueueSnackbar } = useSnackbar();
  const isBusy = useRef(false);
  return async (recordings: CardRecording[]) => {
    if (isBusy.current) return;
    isBusy.current = true;
    const name = recordings.length > 1 ? `${recordings.length} missed punishes` : recordings[0].name;
    try {
      const { made, error } = await window.clips.toCard(recordings.map((r) => r.path));
      if (made === recordings.length) enqueueSnackbar(`${name} ${made > 1 ? "are" : "is"} in Scenarios now`, { variant: "success" });
      else enqueueSnackbar(`Could not put ${made ? recordings.length - made : name} on the card: ${error ?? "nothing came out"}`, { variant: "error" });
    } finally {
      isBusy.current = false;
    }
  };
}

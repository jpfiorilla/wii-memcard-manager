import { useEffect, useRef, useState } from "react";
import { useSnackbar } from "notistack";
import { DpadDown } from "@/components/controls/DpadDown";
import type { SavestateBatchProgress } from "@/vite-env";

/** Progress of "Savestates from replays", which keeps running when its dialog is closed. */
export function useSavestateBatch() {
  const { enqueueSnackbar } = useSnackbar();
  const [progress, setProgress] = useState<SavestateBatchProgress | null>(null);
  const wasRunning = useRef(false);
  useEffect(() => {
    let alive = true;
    window.savestates.getProgress().then((p) => alive && setProgress(p));
    const off = window.savestates.onProgress((p) => {
      setProgress(p);
      if (wasRunning.current && !p.running) {
        const n = p.made.length;
        enqueueSnackbar(n ? `${n} scenario${n === 1 ? "" : "s"} made from replays` : <span>No <DpadDown /> presses in those replays</span>, {
          variant: n ? "success" : "info",
        });
      }
      wasRunning.current = p.running;
    });
    return () => {
      alive = false;
      off();
    };
  }, [enqueueSnackbar]);
  return progress;
}

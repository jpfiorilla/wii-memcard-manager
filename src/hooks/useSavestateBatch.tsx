import { useEffect, useRef, useState } from "react";
import { say, sayWhenDone } from "@/components/messages/messages";
import { DpadDown } from "@/components/controls/Dpad";
import type { SavestateBatchProgress } from "@/vite-env";

/** Progress of "Savestates from replays", which keeps running when its dialog is closed. */
export function useSavestateBatch() {
  const [progress, setProgress] = useState<SavestateBatchProgress | null>(null);
  const wasRunning = useRef(false);
  useEffect(() => {
    let alive = true;
    window.savestates.getProgress().then((p) => alive && setProgress(p));
    const off = window.savestates.onProgress((p) => {
      setProgress(p);
      if (wasRunning.current && !p.running) {
        const n = p.made.length;
        if (n) void sayWhenDone({ title: `${n} scenario${n === 1 ? "" : "s"} made from replays` });
        else say({ title: <span>No <DpadDown /> presses in those replays</span> });
      }
      wasRunning.current = p.running;
    });
    return () => {
      alive = false;
      off();
    };
  }, []);
  return progress;
}

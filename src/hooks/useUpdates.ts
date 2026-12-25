import { useEffect, useState } from "react";
import type { UpdateState } from "@/vite-env";

/** Whether there's a new version of the app. Null when this copy can't update itself. */
export function useUpdates() {
  const [state, setState] = useState<UpdateState | null>(null);
  useEffect(() => {
    let canUpdate = false;
    void window.updates.get().then((s) => {
      canUpdate = s.canUpdate;
      if (canUpdate) setState(s);
    });
    return window.updates.onChanged((s) => canUpdate && setState(s));
  }, []);
  return state;
}

import { useCallback, useEffect, useState } from "react";
import type { ClipperState } from "@/vite-env";

/** The savestates switch and mirror status, kept in sync with the menu bar. */
export function useClipper() {
  const [state, setState] = useState<ClipperState | null>(null);
  useEffect(() => {
    let alive = true;
    void window.clipper.getState().then((s) => alive && setState(s));
    const off = window.clipper.onChanged((s) => setState(s));
    return () => {
      alive = false;
      off();
    };
  }, []);
  const setSavestates = useCallback(async (enabled: boolean) => {
    setState((s) => (s ? { ...s, savestates: enabled } : s));
    setState(await window.clipper.setSavestates(enabled));
  }, []);
  return { state, setSavestates };
}

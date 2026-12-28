/** Something you turn on or off that stays that way between scenarios and after a restart. */
import { useState } from "react";

export const SHOWS_HITBOXES = "preview.showHitboxes";
export const SHOWS_INPUTS = "preview.showInputs";
/** On until it's turned off. */
export const SHOWS_PLUS = "preview.showPlusMinus";
export const SHOWS_DRIFT = "preview.showDrift";
export const SHOWS_FRAME_DATA = "preview.showFrameData";
export const EXPORTS_WHAT_YOU_SEE = "export.matchesPreview";

export const isSavedOn = (key: string) => (localStorage.getItem(key) ?? String(key === SHOWS_PLUS)) === "true";

export function useSavedToggle(key: string) {
  const [isOn, setIsOn] = useState(() => isSavedOn(key));
  const toggle = () => {
    localStorage.setItem(key, String(!isOn));
    setIsOn(!isOn);
  };
  return [isOn, toggle] as const;
}

/** Each one's current move, or everything they do in the whole clip. */
export type FrameDataMode = "move" | "clip";
const FRAME_DATA_MODE = "preview.frameDataMode";

export const savedFrameDataMode = (): FrameDataMode => (localStorage.getItem(FRAME_DATA_MODE) === "clip" ? "clip" : "move");

export function useFrameDataMode() {
  const [mode, setMode] = useState(savedFrameDataMode);
  const pick = (next: FrameDataMode) => {
    localStorage.setItem(FRAME_DATA_MODE, next);
    setMode(next);
  };
  return [mode, pick] as const;
}

/** While it plays. Paused, where they go is always there. `stick` also has what they held. */
export type DiMode = "off" | "on" | "stick";
const DI_MODE = "preview.di";
/** What it was before there was one with the stick. */
const DI_BEFORE = "preview.showDi";
const NEXT_DI: Record<DiMode, DiMode> = { off: "on", on: "stick", stick: "off" };

export function savedDiMode(): DiMode {
  const kept = localStorage.getItem(DI_MODE);
  if (kept === "off" || kept === "on" || kept === "stick") return kept;
  return isSavedOn(DI_BEFORE) ? "on" : "off";
}

export function useDiMode() {
  const [mode, setMode] = useState(savedDiMode);
  const turn = () => {
    localStorage.setItem(DI_MODE, NEXT_DI[mode]);
    setMode(NEXT_DI[mode]);
  };
  return [mode, turn] as const;
}

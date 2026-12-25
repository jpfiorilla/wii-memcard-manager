/** Something you turn on or off that stays that way between scenarios and after a restart. */
import { useState } from "react";

export const SHOWS_HITBOXES = "preview.showHitboxes";
export const SHOWS_INPUTS = "preview.showInputs";
export const EXPORTS_WHAT_YOU_SEE = "export.matchesPreview";

export const isSavedOn = (key: string) => localStorage.getItem(key) === "true";

export function useSavedToggle(key: string) {
  const [isOn, setIsOn] = useState(() => isSavedOn(key));
  const toggle = () => {
    localStorage.setItem(key, String(!isOn));
    setIsOn(!isOn);
  };
  return [isOn, toggle] as const;
}

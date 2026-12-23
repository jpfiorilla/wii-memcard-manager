/** Whether previews show hitboxes. Remembered between scenarios and after a restart. */
import { useState } from "react";

const KEY = "preview.showHitboxes";

export function useShowHitboxes() {
  const [isOn, setIsOn] = useState(() => localStorage.getItem(KEY) === "true");
  const change = (next: boolean) => {
    localStorage.setItem(KEY, String(next));
    setIsOn(next);
  };
  return [isOn, change] as const;
}

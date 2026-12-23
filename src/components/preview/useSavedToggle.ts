/** Something you turn on or off that stays that way between scenarios and after a restart. */
import { useState } from "react";

export function useSavedToggle(key: string) {
  const [isOn, setIsOn] = useState(() => localStorage.getItem(key) === "true");
  const toggle = () => {
    localStorage.setItem(key, String(!isOn));
    setIsOn(!isOn);
  };
  return [isOn, toggle] as const;
}

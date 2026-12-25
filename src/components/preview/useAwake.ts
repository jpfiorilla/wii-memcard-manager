import { useCallback, useEffect, useRef, useState } from "react";

const SLEEP_AFTER_MS = 2500;
/** Put on what the pointer can rest on without it going to sleep. */
export const KEEPS_AWAKE = { "data-keeps-awake": "" };

/** Whether the pointer is over something and has moved lately, the way a video player decides to show its controls. */
export function useAwake() {
  const [isAwake, setIsAwake] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sleep = useCallback(() => {
    clearTimeout(timer.current);
    setIsAwake(false);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onPointerMove = (e: React.PointerEvent) => {
    clearTimeout(timer.current);
    setIsAwake(true);
    if (!(e.target as Element).closest("[data-keeps-awake]")) timer.current = setTimeout(sleep, SLEEP_AFTER_MS);
  };
  return { isAwake, awakeProps: { onPointerMove, onPointerLeave: sleep } };
}

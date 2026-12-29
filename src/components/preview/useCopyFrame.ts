import { useState, type RefObject } from "react";
import { say, sayProblem } from "@/components/messages/messages";

/** What's on the screen can be a few frames behind what's been drawn. */
const BEHIND_MS = 80;
const painted = () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done, BEHIND_MS)));

/**
 * Copies what's in the player as a picture, the way it looks. While it's being taken it holds still, and the buttons and
 * tooltips over it are gone.
 */
export function useCopyFrame(player: RefObject<HTMLElement | null>) {
  const [isCopying, setIsCopying] = useState(false);
  const copy = async () => {
    if (!player.current || isCopying) return;
    setIsCopying(true);
    document.documentElement.dataset.copying = "";
    try {
      await painted();
      const { x, y, width, height } = player.current.getBoundingClientRect();
      const result = await window.preview.copyFrame({ x, y, width, height });
      if (result.ok) say({ title: "Frame copied" });
      else sayProblem("Couldn't copy the frame", result.error);
    } finally {
      delete document.documentElement.dataset.copying;
      setIsCopying(false);
    }
  };
  return { isCopying, copy };
}

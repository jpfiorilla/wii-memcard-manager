import { useState } from "react";
import { partBetween, type Part } from "./part";

export type ScrubProps = {
  at: number;
  count: number;
  part: Part | null;
  onSeek: (frame: number) => void;
  onPart: (part: Part | null) => void;
  onHold: (isHolding: boolean) => void;
  /** While a clip is trimmed: the part is what's kept, so only its ends move. Says which frame an end is on, and null when let go. */
  onEnd?: (frame: number | null, end?: "start" | "end") => void;
};

/** What a drag is doing. */
type Drag = { does: "seek" } | { does: "select"; from: number } | { does: "move"; from: number; part: Part };
/** How close to an end of the part counts as taking hold of it. */
const GRAB = 8;
/** Trimming is about the ends, so they're easier to get hold of. */
const GRAB_TRIM = 14;

/**
 * Click or drag to go anywhere in the clip, which waits while you hold it. With Shift, drag picks a part to loop.
 * On the timeline frames are "points" from one end to the other. In frame data they're "blocks" with a width.
 */
export function useScrub({ at, count, part, onSeek, onPart, onHold, onEnd }: ScrubProps, frames: "points" | "blocks") {
  const [drag, setDrag] = useState<Drag | null>(null);
  const place = (e: React.PointerEvent<HTMLElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - left;
    const frame = frames === "points" ? Math.round((x / width) * (count - 1)) : Math.floor((x / width) * count);
    const xOf = (f: number, isEnd: boolean) => (frames === "points" ? (f / (count - 1)) * width : ((f + (isEnd ? 1 : 0)) / count) * width);
    return { frame: Math.max(0, Math.min(count - 1, frame)), isAt: (f: number, isEnd = false) => Math.abs(xOf(f, isEnd) - x) <= (onEnd ? GRAB_TRIM : GRAB) };
  };
  const dragFor = (e: React.PointerEvent<HTMLElement>): Drag => {
    const { frame, isAt } = place(e);
    if (part) {
      if (isAt(part.from)) return { does: "select", from: part.to - 1 };
      if (isAt(part.to - 1, true)) return { does: "select", from: part.from };
      if (onEnd) return { does: "seek" };
      if (e.shiftKey) return { does: "select", from: frame < part.from ? part.to - 1 : part.from };
      if (frame > part.from && frame < part.to) return { does: "move", from: frame, part };
    }
    // Starts where you press, not where it's playing.
    return e.shiftKey ? { does: "select", from: frame } : { does: "seek" };
  };
  const follow = (e: React.PointerEvent<HTMLElement>, now: Drag) => {
    const { frame } = place(e);
    if (now.does === "seek") onSeek(frame);
    else if (now.does === "select") {
      const next = partBetween(now.from, frame, count);
      if (!next) return;
      // Its ends can't pass each other.
      if (onEnd && part && next.from !== part.from && next.to !== part.to) return;
      onPart(next);
      onEnd?.(now.from >= frame ? next.from : next.to - 1, now.from >= frame ? "start" : "end");
    } else {
      const by = Math.max(-now.part.from, Math.min(count - now.part.to, frame - now.from));
      onPart({ from: now.part.from + by, to: now.part.to + by });
    }
  };
  return {
    role: "slider",
    "aria-valuemin": 1,
    "aria-valuemax": count,
    "aria-valuenow": at + 1,
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const next = dragFor(e);
      // Going somewhere outside the part is done with it.
      if (next.does === "seek" && part && !onEnd) onPart(null);
      setDrag(next);
      onHold(true);
      if (next.does === "seek") follow(e, next);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (drag) follow(e, drag);
    },
    onLostPointerCapture: () => {
      if (drag?.does === "select") onEnd?.(null);
      setDrag(null);
      onHold(false);
    },
  };
}

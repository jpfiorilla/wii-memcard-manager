/** What the player says about a missed L-cancel. Pure. The stories are in docs/stories/missed-l-cancels.md. */
import type { FrameState, Scene } from "@/vite-env";
import { stateAt } from "./frameCount";

/** From 6 frames before landing to the frame you do. */
export const WINDOW = 7;
/** Further off than this, how far doesn't matter. */
const FARTHEST = 9;

export const LCANCEL_SIZE = 7;
/** Their feet to the words under them, clear of what they stand on. */
const BELOW = 11;
/** The words and the frames under them, and room below that. */
const DEEP = 10.5;
/** How much of the picture the percents take when nothing else is above them. */
const PERCENTS = 0.13;
const LETTER = 0.58;

export function lMissText({ lMissedBy: by }: FrameState): string {
  if (by === undefined) return "Missed L-cancel";
  if (by === null) return "No L-cancel";
  return by > 0 ? `${by} late` : `${-by} early`;
}

/** How long the lag would have been. */
export const lCanceledLength = (length: number) => Math.floor(length / 2);

export type LCancelTag = { text: string; who: "you" | "them"; x: number; y: number; off: number | null | undefined };

/**
 * Under the feet of anyone who's in lag they could have L-canceled, in game units and inside what the camera sees. `below` is what's already under
 * them, and `covered` how much of the picture is behind something, from the bottom.
 */
export function lCancelTags(scene: Scene, at: number, camera: string, scale: number, covered: number, below?: { who: "you" | "them"; y: number } | null): LCancelTag[] {
  return (scene.states ?? []).flatMap((states, side): LCancelTag[] => {
    const s = stateAt(states, at);
    const sprite = scene.frames[at].sprites.find((p) => p.you === !side && !p.follower && !p.isGone);
    if (s?.lCanceled !== false || !sprite) return [];
    const text = lMissText(s);
    const who = side ? "them" : "you";
    const [left, top, width, height] = camera.split(" ").map(Number);
    const half = ((text.length * LETTER * LCANCEL_SIZE) / 2 + 2) * scale;
    const isUnderNumber = below?.who === who && below.y < sprite.y;
    const lowest = -(top + height * (1 - Math.max(covered, PERCENTS))) + DEEP * scale;
    return [{ text, who, x: Math.max(left + half, Math.min(left + width - half, sprite.x)), y: Math.max(lowest, sprite.y - BELOW * scale - (isUnderNumber ? 9 * scale : 0)), off: s.lMissedBy }];
  });
}

export type WindowMark = { x: number; is: "window" | "between" | "pressed" };

/** The frames they had, left to right, and the one they pressed on. Counted in frames from the middle. */
export function windowMarks(off: number | null | undefined): WindowMark[] {
  const far = Math.min(Math.abs(off ?? 0), FARTHEST);
  const outside = Array.from({ length: far }, (_, i): WindowMark => ({ x: i, is: i === far - 1 ? "pressed" : "between" }));
  const inside = Array.from({ length: WINDOW }, (_, i): WindowMark => ({ x: i, is: "window" }));
  const all = (off ?? 0) < 0 ? [...outside.toReversed(), ...inside] : [...inside, ...outside];
  return all.map((m, i) => ({ ...m, x: i - (all.length - 1) / 2 }));
}

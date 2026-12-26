/** Part of a clip, from its first frame up to but not including `to`. */
export type Part = { from: number; to: number };

/** Shorter than this is a slip of the hand. */
const MIN_PART = 10;

/** The part between two frames, whichever way it was dragged; null when it's too short to mean it. */
export function partBetween(a: number, b: number, count: number): Part | null {
  const from = Math.max(0, Math.min(a, b));
  const to = Math.min(count, Math.max(a, b) + 1);
  return to - from < MIN_PART ? null : { from, to };
}

/** How it's written everywhere: the first and last frame, counting from 1. */
export const partLabel = ({ from, to }: Part) => `${from + 1}-${to}`;

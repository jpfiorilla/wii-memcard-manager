/** How the cones come and go, so they don't pop. By time, so it's the same in the player and in an MP4. Pure. */
import type { Who } from "./marks";

/** All there before you'd react to it. */
export const FADE_IN_MS = 200;
/** Quicker, since it's wrong by then. Any longer and it's still there when the next one comes in. */
export const FADE_OUT_MS = 150;
/** In hitstun it's only what's coming. */
const AHEAD = 0.65;

/** How much of it is there, from 0 to 1. The box comes in on its own when hitstun ends. */
export type Faded<T> = { it: T; opacity: number; box: number };
/** Something of someone's that starts on a frame, to tell it from the next one. */
export type Fades = { who: Who; since: number; isAhead?: boolean; /** Whether the box is there. It is unless they're still in hitstun. */ hasBox?: boolean };

const towards = (from: number, to: number, by: number) => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));

const boxOf = (it: Fades) => (it.isAhead || it.hasBox === false ? 0 : 1);
export const isSame = (a: Fades, b: Fades) => a.who === b.who && a.since === b.since;

/** What to draw that much later. One that's over stays where it was until it's gone, and the next one comes in beside it. */
export function fade<T extends Fades>(before: Faded<T>[], now: T[], ms: number): Faded<T>[] {
  const over = before.filter((f) => !now.some((d) => isSame(d, f.it))).map((f) => ({ ...f, opacity: towards(f.opacity, 0, ms / FADE_OUT_MS) }));
  const by = ms / FADE_IN_MS;
  const going = now.map((it): Faded<T> => {
    const was = before.find((f) => isSame(f.it, it));
    const box = boxOf(it);
    return { it, opacity: towards(was?.opacity ?? 0, it.isAhead ? AHEAD : 1, by), box: was ? towards(was.box, box, by) : box };
  });
  return [...over.filter((f) => f.opacity > 0), ...going];
}

/** Nothing about it would change by waiting. */
export const isFaded = (shown: Faded<Fades>[], now: Fades[]) =>
  shown.length === now.length && shown.every(({ it, opacity, box }) => opacity === (it.isAhead ? AHEAD : 1) && box === boxOf(it));

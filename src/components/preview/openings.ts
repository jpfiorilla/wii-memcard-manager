/** The map of a game: which openings share a dot, and what plays when you hover one. Pure. Stories: docs/stories/heatmaps.md. */
import type { Opening, Openings, Scene } from "@/vite-env";
import type { Part } from "./part";
import { groundUnder } from "./stages";

/** `x`, `y` is its middle, in game units. */
export type Dot = { who: "you" | "them"; openings: Opening[]; x: number; y: number; r: number; isStock: boolean };

/** Closer than this they'd cover each other, so they're one dot. */
const SAME_SPOT = 11;
const GAP = 0.6;

/** One for every place someone got opened up. The more it did, the bigger. */
export function dotsOf(openings: Opening[]): Dot[] {
  const spots: { who: Opening["who"]; x: number; y: number; openings: Opening[] }[] = [];
  for (const o of openings.toSorted((a, b) => b.damage - a.damage)) {
    const spot = spots.find((s) => s.who === o.who && Math.hypot(s.x - o.x, s.y - o.y) < SAME_SPOT);
    if (!spot) {
      spots.push({ who: o.who, x: o.x, y: o.y, openings: [o] });
      continue;
    }
    spot.openings.push(o);
    spot.x += (o.x - spot.x) / spot.openings.length;
    spot.y += (o.y - spot.y) / spot.openings.length;
  }
  const dots = spots.map((s): Dot => {
    const r = 2.2 + Math.sqrt(s.openings.reduce((sum, o) => sum + o.damage, 0)) * 0.42;
    // Standing on where their feet were, so it's never inside the stage.
    return { ...s, openings: s.openings.toSorted((a, b) => a.frame - b.frame), y: s.y + r + 0.7, r, isStock: s.openings.some((o) => o.isStock) };
  });
  // Nudged apart until none of them touch.
  for (let turn = 0; turn < 300; turn++) {
    for (const [i, a] of dots.entries()) {
      for (const b of dots.slice(i + 1)) {
        const over = a.r + b.r + GAP - Math.hypot(a.x - b.x, a.y - b.y);
        if (over <= 0) continue;
        const way = a.x < b.x ? -1 : 1;
        a.x += way * over * 0.1;
        b.x -= way * over * 0.1;
      }
    }
  }
  return dots;
}

/** How bright each part of the floor is, from 0 to 1: the longer you were there in neutral, the brighter. */
export function floorOf(stood: Openings["stood"], patch: number): [x: number, brightness: number][] {
  const smooth = new Map<number, number>();
  // Spread over its neighbors, since a step to the side isn't somewhere else.
  for (const [x, frames] of stood) [0.15, 0.22, 0.26, 0.22, 0.15].forEach((share, i) => smooth.set(x + (i - 2) * patch, (smooth.get(x + (i - 2) * patch) ?? 0) + frames * share));
  const most = Math.max(...smooth.values());
  return [...smooth].map(([x, n]) => [x, (n / most) ** 0.8]);
}

/** Before the hit, and after it. */
const LEAD = 66;
const AFTER = 42;
/** Frames it waits on the hit, and at the end. */
const HOLD = 26;
const REST = 34;

/** What the ghost shows this many frames after you got to the dot. `burst` goes from 0 to 1 while it waits on the hit. */
export function ghostAt({ frame }: Opening, frames: number, passed: number): { at: number; burst: number | null; isOver: boolean } {
  const from = Math.max(0, frame - LEAD);
  const to = Math.min(frames - 1, frame + AFTER);
  const toHit = frame - from;
  const isOver = passed >= to - from + 1 + HOLD + REST;
  if (passed < toHit) return { at: from + passed, burst: null, isOver };
  if (passed < toHit + HOLD) return { at: frame, burst: (passed - toHit) / HOLD, isOver };
  return { at: Math.min(to, from + passed - HOLD), burst: null, isOver };
}

/** What plays when you click it: all of it, from the same place the ghost starts. */
export const partOfOpening = ({ frame, until }: Opening, frames: number): Part => ({ from: Math.max(0, frame - LEAD), to: Math.min(frames, Math.max(until, frame + AFTER) + 1) });

/** All of the stage with some room around it. It doesn't move, so a dot stays where it is. */
export function mapView(stage: number, aspect: number): string {
  const edge = groundUnder(stage, 0, 0)?.[1] ?? 85;
  const height = Math.max(132, ((edge + 22) * 2) / aspect);
  const width = height * aspect;
  return [-width / 2, -height * 0.6, width, height].map((n) => n.toFixed(2)).join(" ");
}

/** What it was opened with, by the name the frame data has for it. */
export function openerOf(scene: Scene, { frame, who }: Opening): string | null {
  const states = scene.states?.[who === "you" ? 0 : 1] ?? [];
  // A projectile hits after the move is over.
  const move = states.findLast((s) => s.from <= frame && s.kind === "move" && frame - s.to < LEAD);
  return move?.name ?? null;
}

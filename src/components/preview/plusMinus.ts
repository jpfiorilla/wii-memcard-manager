/**
 * Plus and minus: who can act first after a hit or a shield, and by how many frames. Pure. The stories are in
 * docs/stories/plus-minus.md.
 */
import type { FrameState, Scene } from "@/vite-env";
import { isAerial } from "./tries";

/** No end to wait for, but nothing they can do about it either. */
export const HELPLESS = new Set(["Knockdown", "Grabbed", "Thrown", "Stunned", "Shield break", "Wall bounce", "Dead", "Helpless"]);
/** Things that happen to them. Anything else they started themselves, so they could act by then. */
const HAPPENS = / land$|^(Land|Landing lag|Waveland|Tech|Tech roll|Clank|Ledge|Respawn|Hitstun|Shieldstun)$/;

const goalOf = (s: FrameState) => s.iasa ?? (s.length === undefined ? undefined : s.kind === "hitstun" ? s.length : s.length + 1);

/** The frame they could first act on, from 0, or null when something else came first. */
export function freeAt(s: FrameState): number | null {
  const goal = s.iasa ?? (s.kind === "hitstun" ? s.length : undefined);
  const at = goal === undefined ? -1 : s.counts.findIndex((n) => n >= goal);
  if (at >= 0) return s.from + at;
  // They acted on the very frame they could, so it never got counted.
  if (s.iasa !== undefined && s.counts[s.counts.length - 1] === s.iasa - 1) return s.to;
  return s.length !== undefined && s.counts[s.counts.length - 1] >= s.length - (s.kind === "hitstun" ? 1 : 0) ? s.to : null;
}

const startsHit = (s: FrameState) => (s.kind === "hitstun" && s.counts[0] === 0) || s.kind === "shieldstun";

/** The first frame from `at` on that they can act, through landing, teching and whatever else keeps them busy. */
function freeFrom(states: FrameState[], at: number): number | null {
  for (let i = states.findIndex((s) => at >= s.from && at < s.to); i >= 0 && i < states.length; i++) {
    const s = states[i];
    if (s.name === "Dead") return null;
    if (s.kind === "open" && !s.iasa && !HELPLESS.has(s.name)) return Math.max(at, s.from);
    const free = freeAt(s);
    if (free !== null) return Math.max(at, free);
    const next = states[i + 1];
    const goal = goalOf(s);
    const wouldBe = goal === undefined || isAerial(s.name) ? null : s.to - 1 + goal - s.counts[s.counts.length - 1];
    if (!next) return s.kind === "hitstun" || s.kind === "shieldstun" ? wouldBe : null;
    if (HELPLESS.has(s.name)) continue;
    // Hit or grabbed before it was over, so it's when they would have.
    if (startsHit(next) || next.name === "Grabbed") return wouldBe;
    if (s.kind === "move" && !HELPLESS.has(next.name) && !HAPPENS.test(next.name)) return s.to;
  }
  return null;
}

type Exchange = { from: number; /** When each can act: you, then them. Null when there's no telling. */ free: [number, number] | null; /** Whose number goes under their feet. */ under?: [boolean, boolean] };

const found = new WeakMap<Scene, Exchange[]>();
/** Every hit, on them or on a shield, up to the next one. */
function exchangesOf(scene: Scene): Exchange[] {
  const known = found.get(scene);
  if (known) return known;
  const { states } = scene;
  const starts = new Set((states ?? []).flatMap((side) => side.filter((s) => startsHit(s) || (s.from === 0 && s.kind === "hitstun")).map((s) => s.from)));
  const exchanges = [...starts]
    .sort((a, b) => a - b)
    .map((from): Exchange => {
      const [you, them] = states!.map((side) => freeFrom(side, from));
      return { from, free: you === null || them === null ? null : [you, them] };
    });
  found.set(scene, exchanges);
  return exchanges;
}

/** You, then them: how many frames each has on the other after the hit on that frame. */
export function plusOn(scene: Scene, from: number): [number, number] | null {
  const free = exchangesOf(scene).find((e) => e.from === from)?.free;
  return free ? [free[1] - free[0], free[0] - free[1] || 0] : null;
}

/** The same, on any frame. It holds until one of them can act, then counts down what's left. Null once both can. */
export function plusMinusAt(scene: Scene, at: number): [number, number] | null {
  const free = exchangesOf(scene).findLast((e) => e.from <= at)?.free;
  if (!free) return null;
  const last = Math.max(...free);
  if (at >= last) return null;
  const left = last - Math.max(at, Math.min(...free));
  return free[0] < free[1] ? [left, -left] : free[0] > free[1] ? [-left, left] : [0, 0];
}

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

export type PlusTag = { text: string; who: "you" | "them"; x: number; y: number };
export const PLUS_SIZE = 8;
/** Clear of a head or a shield. */
const ABOVE = 23;
/** Someone this close over them is where the number would go, so it goes under their feet. */
const STACKED = { across: 14, up: [6, 38] };
const BELOW = 9;
/** Closer than this and two numbers would run into each other. */
const APART = 17;

const spriteOf = (scene: Scene, you: boolean, at: number) => scene.frames[at].sprites.find((s) => s.you === you && !s.follower && !s.isGone);

/** The same for as long as the numbers are up, so they don't jump from head to feet. */
function underOn(scene: Scene, at: number): [boolean, boolean] {
  const all = exchangesOf(scene);
  const i = all.findLastIndex((e) => e.from <= at);
  const { from, free } = all[i];
  const to = Math.min(scene.frames.length, all[i + 1]?.from ?? Infinity, Math.max(...free!));
  return (all[i].under ??= [true, false].map((you) => {
    for (let f = from; f < to; f++) {
      const [s, other] = [spriteOf(scene, you, f), spriteOf(scene, !you, f)];
      const up = s && other ? other.y - s.y : 0;
      if (up > STACKED.up[0] && up < STACKED.up[1] && Math.abs(other!.x - s!.x) < STACKED.across) return true;
    }
    return false;
  }) as [boolean, boolean]);
}

/** The numbers over their heads, in game units, inside what the camera sees. `scale` keeps their size on screen. */
export function plusTags(scene: Scene, at: number, camera: string, scale: number): PlusTag[] {
  const plus = plusMinusAt(scene, at);
  if (!plus) return [];
  const under = underOn(scene, at);
  const [left, top, width] = camera.split(" ").map(Number);
  const tags = plus.flatMap((n, i): PlusTag[] => {
    const s = spriteOf(scene, !i, at);
    if (!s) return [];
    return [{ text: signed(n), who: i ? "them" : "you", x: s.x, y: under[i] ? s.y - BELOW * scale : Math.min(s.y + ABOVE, -top - PLUS_SIZE * scale) }];
  });
  const [a, b] = tags;
  if (b && Math.abs(a.y - b.y) < PLUS_SIZE * scale && Math.abs(a.x - b.x) < APART * scale) {
    const middle = (a.x + b.x) / 2;
    const way = a.x <= b.x ? 1 : -1;
    a.x = middle - (way * APART * scale) / 2;
    b.x = middle + (way * APART * scale) / 2;
  }
  const edge = PLUS_SIZE * scale;
  return tags.map((t) => ({ ...t, x: Math.max(left + edge, Math.min(left + width - edge, t.x)) }));
}

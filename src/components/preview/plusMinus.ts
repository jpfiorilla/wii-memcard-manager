/**
 * Plus and minus: who can act first after a hit or a shield, and by how many frames. Pure. The stories are in
 * docs/stories/plus-minus.md.
 */
import type { FrameState, Scene } from "@/vite-env";
import { punishAt } from "./punishes";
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

type Exchange = { from: number; /** When each can act: you, then them. Null when there's no telling. */ free: [number, number] | null; /** The number goes under their feet. */ isUnder?: boolean };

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

export type PlusOnShield = { from: number; who: "you" | "them"; /** The first frame they can act on, and the first one the other can. */ free: number; until: number; /** Where something happened that wouldn't have if they'd done something else. */ knownTo: number };

/** Every hit on a shield that left whoever shielded it plus. */
export function shieldsOf(scene: Scene): PlusOnShield[] {
  const all = exchangesOf(scene);
  return all.flatMap(({ from, free }, i): PlusOnShield[] => {
    const side = scene.states!.findIndex((states) => states.some((s) => s.kind === "shieldstun" && s.from === from));
    if (side < 0 || !free || free[side] >= free[1 - side]) return [];
    const grabbed = scene.states!.flatMap((states) => states.filter((s) => s.name === "Grabbed" && s.from > from).map((s) => s.from));
    const knownTo = Math.min(scene.frames.length, all[i + 1]?.from ?? Infinity, ...grabbed);
    // Still being hit. It's the last one that counts.
    const isHitAgain = scene.states![side].some((s) => s.kind === "shieldstun" && s.from === knownTo);
    return isHitAgain || knownTo <= free[side] ? [] : [{ from, who: side ? "them" : "you", free: free[side], until: free[1 - side], knownTo }];
  });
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

/** All of it until one of them can act, then what's left of it. */
function leftAt(free: [number, number], at: number): number {
  const [first, last] = [Math.min(...free), Math.max(...free)];
  return Math.min(1, (last - at) / (last - first));
}

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

export type PlusTag = { text: string; /** How much of it is left, from 1 to 0, like hitstun drains. */ left: number; who: "you" | "them"; x: number; y: number; /** What would have hit from there. */ move?: string; /** On a shield, and nothing is fast enough or reaches. */ isTooLate?: true };
export const TOO_LATE_OPACITY = 0.4;
export const MOVE_SIZE = 6;
/** About how wide a letter is, for its size. */
const LETTER = 0.58;
export const PLUS_SIZE = 8;
/** How tall a digit is, for its size. */
export const DIGIT_HEIGHT = 0.7;
/** What's under the color once it has drained. Lighter on one that's see-through already, so it can still be read. */
export const drained = (color: string, opacity: number) => `color-mix(in srgb, ${color} ${opacity < 1 ? 65 : 40}%, #0b0716)`;
/** Clear of a head or a shield. */
const ABOVE = 23;
/** Someone this close over them is where the number would go, so it goes under their feet. */
const STACKED = { across: 14, up: [6, 38] };
const BELOW = 9;

const spriteOf = (scene: Scene, you: boolean, at: number) => scene.frames[at].sprites.find((s) => s.you === you && !s.follower && !s.isGone);

/** The same for as long as the number is up, so it doesn't jump from head to feet. */
function isUnder(scene: Scene, at: number, you: boolean): boolean {
  const all = exchangesOf(scene);
  const i = all.findLastIndex((e) => e.from <= at);
  const { from, free } = all[i];
  const to = Math.min(scene.frames.length, all[i + 1]?.from ?? Infinity, Math.max(...free!));
  return (all[i].isUnder ??= scene.frames.slice(from, to).some((_, k) => {
    const [s, other] = [spriteOf(scene, you, from + k), spriteOf(scene, !you, from + k)];
    const up = s && other ? other.y - s.y : 0;
    return up > STACKED.up[0] && up < STACKED.up[1] && Math.abs(other!.x - s!.x) < STACKED.across;
  }));
}

/**
 * The number over whoever can act first, in game units, inside what the camera sees. Only one, since the other is the same
 * with a minus: on both it read as if they were stuck equally long. After a hit on shield it fades once there's nothing to
 * punish it with, and when paused it names what there is. `scale` keeps its size on screen.
 */
export function plusTag(scene: Scene, at: number, camera: string, scale: number, isPaused = false): PlusTag | null {
  const plus = plusMinusAt(scene, at);
  // Even, so nobody is first.
  if (!plus?.[0]) return null;
  const you = plus[0] > 0;
  const s = spriteOf(scene, you, at);
  if (!s) return null;
  const text = signed(Math.abs(plus[0]));
  const { from, free } = exchangesOf(scene).findLast((e) => e.from <= at)!;
  const punish = scene.punishes?.find((p) => p.from === from);
  const move = punish && punishAt(punish, at)?.move;
  const [left, top, width] = camera.split(" ").map(Number);
  const edge = PLUS_SIZE * scale;
  const half = isPaused && move ? ((text.length * PLUS_SIZE + (move.length + 1) * MOVE_SIZE) * LETTER * scale) / 2 : 0;
  const side = Math.max(edge, half + 2 * scale);
  return {
    text,
    left: leftAt(free!, at),
    ...(isPaused && move && { move }),
    ...(punish && !move && { isTooLate: true as const }),
    who: you ? "you" : "them",
    x: Math.max(left + side, Math.min(left + width - side, s.x)),
    y: isUnder(scene, at, you) ? s.y - BELOW * scale : Math.min(s.y + ABOVE, -top - edge),
  };
}

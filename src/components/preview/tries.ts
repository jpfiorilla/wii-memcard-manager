/** Trying a move that never happened: which ones can be tried, and when. Checked in electron/main/preview/whatIf.ts. */
import type { FrameState } from "@/vite-env";

export const AERIALS = ["nAir", "fAir", "bAir", "upAir", "dAir"] as const;
/** From standing still, because sliding would put them somewhere else. */
export const GROUNDED = ["jab", "fTilt", "upTilt", "dTilt", "fSmash", "upSmash", "dSmash"] as const;
export const SPECIALS = ["neutralB", "sideB", "upB", "downB"] as const;
/** By character, the ones that can be tried: how far they move them has been worked out (see preview/specials.ts). */
const TRIED: Record<number, readonly Special[]> = { 2: ["downB"], 9: ["neutralB", "sideB", "upB"], 15: ["downB"], 20: ["downB"] };
export type Special = (typeof SPECIALS)[number];
export type Move = (typeof AERIALS)[number] | (typeof GROUNDED)[number] | Special;
export const isAerial = (move: string) => (AERIALS as readonly string[]).includes(move);
export const isSpecial = (move: string): move is Special => (SPECIALS as readonly string[]).includes(move);
export const isMove = (move: string): move is Move => isAerial(move) || (GROUNDED as readonly string[]).includes(move) || isSpecial(move);
export const movesFor = (ckind: number): Move[] => [...AERIALS, ...GROUNDED, ...(TRIED[ckind] ?? [])];

/** hits; close: within a unit, too close to say; shield: hits it; unknown: the clip goes another way before its hitboxes are over. */
export type Verdict = "hits" | "close" | "misses" | "shield" | "unknown";
/** Null when they couldn't have pressed it then. Frames count from 0. */
export type Cell = { verdict: Verdict; /** The frame it touches them, or comes closest. */ on: number; /** It hits, but only just. */ isBarely?: true } | null;
/** Every move tried, on every frame from `from`. */
export type Tries = { who: "you" | "them"; from: number; rows: { move: Move; cells: Cell[] }[] };

/** In the air, or standing, with nothing to wait for. */
export const FREE_IN_AIR = new Set(["Fall", "Jump", "Double jump", "Tumble", "Float"]);
const FREE_ON_GROUND = new Set(["Stand", "Crouch"]);

/**
 * Whether they're in the air. Null when what they're doing doesn't say.
 */
export function isInAir(states: FrameState[], at: number): boolean | null {
  const i = states.findIndex((s) => at >= s.from && at < s.to);
  // If they started something there, it's what they were doing before it that says.
  for (const s of [states[i], states[i]?.from === at ? states[i - 1] : undefined]) {
    if (!s) continue;
    if (FREE_IN_AIR.has(s.name) || isAerial(s.name)) return true;
    if (FREE_ON_GROUND.has(s.name) || (GROUNDED as readonly string[]).includes(s.name)) return false;
  }
  return null;
}

/** Whether they could have started it on that frame. If they started another one like it there, they could have. */
export function couldStart(states: FrameState[], move: Move, at: number): boolean {
  if (isSpecial(move)) {
    const inAir = isInAir(states, at);
    return inAir !== null && couldStart(states, inAir ? "nAir" : "dTilt", at);
  }
  const i = states.findIndex((s) => at >= s.from && at < s.to);
  if (i < 0) return false;
  const free = isAerial(move) ? FREE_IN_AIR : FREE_ON_GROUND;
  const [s, before] = [states[i], states[i - 1]];
  if (free.has(s.name)) return true;
  if (isMove(s.name) && isAerial(s.name) === isAerial(move) && (s.from === at || (s.iasa !== undefined && s.counts[at - s.from] >= s.iasa))) return true;
  return s.from === at && (s.kind === "move" || s.kind === "open") && before !== undefined && free.has(before.name);
}

/** A move that never happened, frame by frame from when it's pressed. Its outlines are its own. */
export type Ghost = { who: "you" | "them"; move: Move; from: number; outlines: string[]; frames: { o: number; t: string; hitboxes: [number, number, number][] }[]; verdict: Verdict; on: number; isBarely?: true };

/** What the player plays to show it: a moment before, up to where it lands. */
const RUN_UP = 14;
export const partOfTry = (at: number, on: number) => ({ from: Math.max(0, at - RUN_UP), to: on + 1 });

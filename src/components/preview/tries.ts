/** Trying a move that never happened: which ones can be tried, and when. Checked in electron/main/preview/whatIf.ts. */
import type { FrameState, Scene } from "@/vite-env";

export const AERIALS = ["nAir", "fAir", "bAir", "upAir", "dAir"] as const;
/** From standing still, because sliding would put them somewhere else. */
export const GROUNDED = ["jab", "fTilt", "upTilt", "dTilt", "fSmash", "upSmash", "dSmash"] as const;
export type Move = (typeof AERIALS)[number] | (typeof GROUNDED)[number];
export const isAerial = (move: string) => (AERIALS as readonly string[]).includes(move);
export const isMove = (move: string): move is Move => isAerial(move) || (GROUNDED as readonly string[]).includes(move);

/** hits; close: within a unit, too close to say; shield: hits it; unknown: the clip goes another way before its hitboxes are over. */
export type Verdict = "hits" | "close" | "misses" | "shield" | "unknown";
/** Null when they couldn't have pressed it then. Frames count from 0. */
export type Cell = { verdict: Verdict; /** The frame it touches them, or comes closest. */ on: number } | null;
/** Every move tried, on every frame from `from`. */
export type Tries = { who: "you" | "them"; from: number; rows: { move: Move; cells: Cell[] }[] };

/** In the air, or standing, with nothing to wait for. */
export const FREE_IN_AIR = new Set(["Fall", "Jump", "Double jump", "Tumble", "Float"]);
const FREE_ON_GROUND = new Set(["Stand", "Crouch"]);

/** Whether they could have started it on that frame. If they started something else there, they were free to. */
export function couldStart(states: FrameState[], move: Move, at: number): boolean {
  const i = states.findIndex((s) => at >= s.from && at < s.to);
  if (i < 0) return false;
  const free = isAerial(move) ? FREE_IN_AIR : FREE_ON_GROUND;
  const [s, before] = [states[i], states[i - 1]];
  if (free.has(s.name)) return true;
  return s.from === at && (s.kind === "move" || s.kind === "open") && before !== undefined && free.has(before.name);
}

export const cellAt = (tries: Tries | undefined, who: string, move: string, at: number): Cell =>
  (tries?.who === who && tries.rows.find((r) => r.move === move)?.cells[at - tries.from]) || null;

/** A move that never happened, frame by frame from when it's pressed. Its outlines are its own. */
export type Ghost = { who: "you" | "them"; move: Move; from: number; outlines: string[]; frames: { o: number; t: string; hitboxes: [number, number, number][] }[]; verdict: Verdict; on: number };

/** What the player plays to show it: a moment before, up to where it lands. */
const RUN_UP = 14;
export const partOfTry = (scene: Scene, at: number, on: number) => ({ from: Math.max(0, at - RUN_UP), to: Math.min(scene.frames.length, on + 1) });

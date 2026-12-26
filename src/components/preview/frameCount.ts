/** Reads frame data: which state, what its count says, and how a percent shakes. Pure, so it's unit-tested. */
import type { FrameState, SceneFrame } from "@/vite-env";

export const stateAt = (states: FrameState[], frame: number) => states.find((s) => frame >= s.from && frame < s.to);

/** The last frame they're stuck in it. Hitstun ends like IASA does: on its last number they can already act. */
export const lastStuck = (s: FrameState) => (s.iasa ? s.iasa - 1 : s.kind === "hitstun" && s.length ? s.length - 1 : (s.length ?? 0));

export type FrameCount = { text: string; goal?: string; isFree: boolean };

/** "12 / 32", then "+1" from the first frame they can act on. */
export function countOf(s: FrameState, frame: number): FrameCount {
  const n = s.counts[frame - s.from];
  if (s.iasa && n >= s.iasa) return { text: `+${n - s.iasa + 1}`, isFree: true };
  const goal = s.iasa ?? s.length;
  return goal === undefined ? { text: `${n}`, isFree: false } : { text: `${n} / `, goal: `${goal}`, isFree: false };
}

export const isWithin = (frame: number, ranges?: [number, number][]) => Boolean(ranges?.some(([from, to]) => frame >= from && frame < to));

/** The frame a move was on `done` of the way along its line, or the nearest one it got to. */
export function frameOf(s: FrameState, done: number): number {
  const count = Math.ceil(done * Math.max(s.length ?? 0, s.iasa ?? 0));
  const i = s.counts.findIndex((n) => n >= count);
  return i < 0 ? s.to - 1 : s.from + i;
}

/** Whether a hitbox is out. */
export function isHitting(s: FrameState, frame: number): boolean {
  const n = s.counts[frame - s.from];
  return Boolean(s.hits?.some(([first, last]) => n >= first && n <= last));
}

/** Like the game's: 10 frames, harder for a bigger hit. Much smaller here. */
export function percentShake(frames: Pick<SceneFrame, "percents">[], at: number, player: 0 | 1): [x: number, y: number] {
  for (let ago = 0; ago < 10 && at - ago > 0; ago++) {
    const damage = frames[at - ago].percents[player] - frames[at - ago - 1].percents[player];
    if (damage <= 0) continue;
    const size = Math.min(3, 1 + damage / 8) * (1 - ago / 10);
    return [Math.sin((ago + 1) * 2.4) * size, Math.cos((ago + 1) * 3.1) * size];
  }
  return [0, 0];
}

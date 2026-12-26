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

/** Invul left from grabbing the ledge, counting this frame. */
export const ledgeInvulLeft = (s: FrameState, frame: number) => (s.ledge ? Math.max(0, s.ledge[1] - frame) : 0);

/** Where the grab is over and the ledge's own invul starts. Letting go takes two frames more. */
export const ledgeGrabTo = (s: FrameState) => s.ledge![0] + s.iasa! - 2;

/** What's left of it, piece by piece: "7 grab + 30", then "30 invul". On a getup it's what the ledge had left, and what the getup adds: "29 + 1". */
export function ledgeInvulText(s: FrameState, frame: number): string | null {
  const left = ledgeInvulLeft(s, frame);
  const grab = s.name === "Ledge" && s.ledge ? ledgeGrabTo(s) - frame : 0;
  if (grab > 0) return `${grab} grab + ${left - grab}`;
  const added = Math.max(0, (s.invulTo ?? 0) - frame - left);
  if (left && added) return `${left} + ${added}`;
  if (!left && !added) return null;
  // Getups have long names, so there's no room for the word.
  return `${left || added}${s.invulTo === undefined ? " invul" : ""}`;
}

export const isWithin = (frame: number, ranges?: [number, number][]) => Boolean(ranges?.some(([from, to]) => frame >= from && frame < to));

/** The frame a move was on `done` of the way along its line, or the nearest one it got to. */
export function frameOf(s: FrameState, done: number): number {
  const count = Math.ceil(done * Math.max(s.length ?? 0, s.iasa ?? 0));
  const i = s.counts.findIndex((n) => n >= count);
  return i < 0 ? s.to - 1 : s.from + i;
}

/** On the ledge the line is its invul. It goes on after they let go, until it runs out or they do something with a line of its own. */
export const isOnLedgeLine = (s: FrameState, frame: number) => Boolean(s.ledge) && (s.name === "Ledge" || (!s.length && ledgeInvulLeft(s, frame) > 0));

/** The frame at a place on the line, from 0 to 1. */
export type Line = (done: number) => number;

/** The line under what they're doing on a frame, or null when it has none. */
export function lineAt(states: FrameState[], frame: number): Line | null {
  const s = stateAt(states, frame);
  if (!s) return null;
  if (isOnLedgeLine(s, frame)) {
    const [from, to] = s.ledge!;
    const last = Math.min(to, states[states.length - 1].to) - 1;
    return (done) => Math.max(0, Math.min(last, Math.floor(from + done * (to - from))));
  }
  return s.length ? (done) => frameOf(s, done) : null;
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

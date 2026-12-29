/**
 * Everywhere the next jump could take someone, up to the top of it: the other half of drift.ts, for while they still have one.
 * Pure. Stories: docs/stories/drift.md.
 */
import type { FrameState, Scene, SceneSprite } from "@/vite-env";
import { drifted, spriteOf, type Air } from "./drift";
import type { Who } from "./marks";
import { FREE_IN_AIR, GROUNDED } from "./tries";

/** What the engine says about their jumps (electron/main/preview/jumps.ts). `rise` is how far up they go on each frame. */
export type Jumps = {
  ground: { squat: number; friction: number; walkSpeed: number; keeps: number; sideways: number; most: number; rise: number[] };
  /** One for each they have, the first one first. */
  air?: { sideways: number; accel?: number; rises: number[][] };
};
type Point = [x: number, y: number];
export type Rise = { who: Who; /** The frame they could first jump on, from here on the ground or in the air. */ since: number; left: Point[]; right: Point[] };

/** Friction is this much stronger on anyone going faster than they walk: ft_80084F3C. */
const OVER_WALK_SPEED = 2;
/** Nobody runs this fast. They were moved, like by the ledge or a grab. */
const TOO_FAST = 4;

const slid = (v: number, { friction, walkSpeed }: Jumps["ground"]) => Math.sign(v) * Math.max(0, Math.abs(v) - friction * (Math.abs(v) > walkSpeed ? OVER_WALK_SPEED : 1));

/** With a full hop, holding either way. */
export function fromGround({ x, y }: { x: number; y: number }, speed: number, squat: number, { ground }: Jumps, air: Air): Pick<Rise, "left" | "right"> {
  let v = speed;
  let from = x;
  for (let i = 0; i < squat; i++) from += v = slid(v, ground);
  const hop = (way: 1 | -1) => {
    let now = Math.max(-ground.most, Math.min(ground.most, v * ground.keeps + way * ground.sideways));
    let [px, py] = [from, y];
    return [[px, py] as Point, ...ground.rise.map((up): Point => {
      [px, py] = [px + now, py + up];
      now = drifted(now, way, air);
      return [px, py];
    })];
  };
  return { left: hop(-1), right: hop(1) };
}

/** With the next jump they have in the air. It doesn't matter how they were moving, only what's left of being hit. */
export function fromAir({ x, y }: { x: number; y: number }, [left, kx = 0, ky = 0]: NonNullable<SceneSprite["jumps"]>, { air: jumps }: Jumps, air: Air): Pick<Rise, "left" | "right"> | null {
  const rise = jumps?.rises[jumps.rises.length - left];
  if (!jumps || !rise) return null;
  const drift = { ...air, accel: jumps.accel ?? air.accel };
  const jump = (way: 1 | -1) => {
    let now = way * jumps.sideways;
    let [px, py] = [x, y];
    let kept: Point = [kx, ky];
    return [[px, py] as Point, ...rise.map((up): Point => {
      kept = afterHit(kept);
      [px, py] = [px + now + kept[0], py + up + kept[1]];
      now = drifted(now, way, drift);
      return [px, py];
    })];
  };
  return { left: jump(-1), right: jump(1) };
}

const afterHit = ([kx, ky]: Point): Point => {
  const sent = Math.hypot(kx, ky);
  const kept = sent ? Math.max(0, sent - 0.051) / sent : 0;
  return [kx * kept, ky * kept];
};

const JUMPSQUAT = "Jumpsquat";
const FREE_ON_GROUND = new Set(["Stand", "Crouch", "Walk", "Turn", "Dash", "Run", "Shield", "Shield drop", JUMPSQUAT]);

/** Where they could jump from on that frame. */
function jumpsFrom(s: FrameState, count: number, sprite: SceneSprite | undefined): "ground" | "air" | null {
  if (!sprite || sprite.fall) return null;
  const isDone = s.iasa !== undefined && count >= s.iasa;
  // Peach can't jump out of float.
  if (sprite.jumps) return (FREE_IN_AIR.has(s.name) && s.name !== "Float") || isDone ? "air" : null;
  return FREE_ON_GROUND.has(s.name) || (isDone && (s.name === "Land" || (GROUNDED as readonly string[]).includes(s.name))) ? "ground" : null;
}

type Run = { from: "ground" | "air"; since: number } | null;
const known = new WeakMap<Scene, Record<Who, Run[]>>();
function runsOf(scene: Scene): Record<Who, Run[]> {
  const found = known.get(scene);
  if (found) return found;
  const of = (who: Who) => {
    const runs: Run[] = scene.frames.map(() => null);
    for (const s of scene.states?.[who === "you" ? 0 : 1] ?? [])
      for (let at = s.from; at < s.to; at++) {
        const from = jumpsFrom(s, s.counts[at - s.from], spriteOf(scene, who, at));
        const before = runs[at - 1];
        if (from) runs[at] = before?.from === from ? before : { from, since: at };
      }
    return runs;
  };
  const runs = { you: of("you"), them: of("them") };
  known.set(scene, runs);
  return runs;
}

/** For everyone who could jump on this frame. */
export function risesAt(scene: Scene, at: number): Rise[] {
  const runs = runsOf(scene);
  return (["you", "them"] as const).flatMap((who): Rise[] => {
    const side = who === "you" ? 0 : 1;
    const [run, s, air, jumps] = [runs[who][at], spriteOf(scene, who, at), scene.air?.[side], scene.jumps?.[side]];
    if (!run || !s || !air || !jumps) return [];
    if (run.from === "air") {
      const rise = fromAir(s, s.jumps!, jumps, air);
      return rise ? [{ who, since: run.since, ...rise }] : [];
    }
    const before = spriteOf(scene, who, at - 1);
    const speed = before ? s.x - before.x : 0;
    const state = scene.states![side].find((x) => at >= x.from && at < x.to)!;
    const squat = jumps.ground.squat - (state.name === JUMPSQUAT ? state.counts[at - state.from] : 0);
    return [{ who, since: run.since, ...fromGround(s, Math.abs(speed) > TOO_FAST ? 0 : speed, Math.max(0, squat), jumps, air) }];
  });
}

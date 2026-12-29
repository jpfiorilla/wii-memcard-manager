/**
 * Everywhere someone falling without a jump can still go, from how fast they're going now. The more they drift one way, the
 * longer it takes to come back, and how long is different for everyone. Pure. Stories: docs/stories/drift.md.
 */
import type { Scene, SceneSprite } from "@/vite-env";
import { alongFloat } from "./float";
import { launchesOf } from "./hitstun";
import type { Who } from "./marks";
import { platformsOn, groundUnder } from "./stages";

/** What the engine says about them (electron/main/preview/engine.ts). */
export type Air = { speed: number; accel: number; friction: number; gravity: number; fall: number; fastFall: number };
/** Everywhere their feet can be on one frame. */
export type Reach = { left: number; right: number; low: number; high: number };

/** What being sent loses each frame. */
const DECAY = 0.051;
/** Long enough to react, so where they are by then is as good as known. */
export const REACTION = 15;
/** Past this it's anyone's guess. */
export const HORIZON = 75;
/** Shorter falls than this are over before there's anything to see. */
const SHORTEST = 30;
/** An airdodge starts this fast, and keeps this much of it each frame: ftCo_EscapeAir_Phys. */
const AIRDODGE = { speed: 3.1, keeps: 0.9 };

/** One more frame of holding that way. Over their top speed it only wears off. */
export function drifted(v: number, way: 1 | -1, { speed, accel, friction }: Air): number {
  const along = v * way;
  return way * (along > speed ? Math.max(speed, along - friction) : Math.min(speed, along + accel));
}

/** Everywhere they can be on each frame from now on, now being the first. */
export function reachOf({ x, y, losesFastFall }: Pick<SceneSprite, "x" | "y" | "losesFastFall">, [vx, vy, kx, ky]: NonNullable<SceneSprite["fall"]>, air: Air, frames = HORIZON): Reach[] {
  let [toLeft, toRight, slow, fast] = [vx, vx, vy, vy];
  const isFast = -vy > air.fall + 0.01 && !losesFastFall;
  let now: Reach = { left: x, right: x, low: y, high: y };
  const reach = [now];
  for (let i = 0; i < frames; i++) {
    const sent = Math.hypot(kx, ky);
    const kept = sent ? Math.max(0, sent - DECAY) / sent : 0;
    [kx, ky] = [kx * kept, ky * kept];
    toLeft = drifted(toLeft, -1, air);
    toRight = drifted(toRight, 1, air);
    // There's no slowing down again.
    slow = isFast ? -air.fastFall : Math.max(-air.fall, slow - air.gravity);
    // Nobody can fast fall on the way up.
    fast = fast > 0 ? fast - air.gravity : -air.fastFall;
    now = { left: now.left + toLeft + kx, right: now.right + toRight + kx, low: now.low + fast + ky, high: now.high + slow + ky };
    reach.push(now);
  }
  return reach;
}

export type Landing = { left: number; right: number; y: number; /** Frames until they could be there, at the soonest. */ soonest: number };
export type Drift = {
  who: Who;
  /** The frame this fall starts on, to tell it from the next one. */
  since: number;
  reach: Reach[];
  landings: Landing[];
  /** Where an airdodge right now could get them by the time you react. Not for you: you know if you're going to. */
  dodge: { x: number; y: number; r: number } | null;
  /** Peach still has float, so she could stay this high. */
  line?: Reach[];
  /** Still in hitstun, so it's from where they come out of it. */
  isAhead: boolean;
};

export const spriteOf = (scene: Scene, who: Who, at: number) => scene.frames[at]?.sprites.find((s) => s.you === (who === "you") && !s.follower && !s.isGone);

function landingsOf(scene: Scene, at: number, reach: Reach[]): Landing[] {
  const ground = groundUnder(scene.stage, 0, 0);
  const floors = [...platformsOn(scene.stage, scene.frames[at]), ...(ground ? [[...ground, 0] as const] : [])];
  return floors.flatMap(([from, to, y]) => {
    if (reach[0].high < y) return [];
    const soonest = reach.findIndex((r) => r.low <= y);
    // The slower they fall, the further they get.
    const latest = reach.findIndex((r) => r.high <= y);
    if (soonest < 0) return [];
    const furthest = reach[latest < 0 ? reach.length - 1 : latest];
    const [left, right] = [Math.max(from, furthest.left), Math.min(to, furthest.right)];
    return right > left ? [{ left, right, y, soonest }] : [];
  });
}

/** Frames until there's something under them, if they fall slowly and straight. */
function framesDown(scene: Scene, at: number, s: SceneSprite, air: Air): number {
  const reach = reachOf(s, s.fall!, air);
  const under = groundUnder(scene.stage, 0, 0);
  if (!under || s.x < under[0] || s.x > under[1]) return HORIZON;
  const heights = [...platformsOn(scene.stage, scene.frames[at]).filter(([l, r, y]) => s.x >= l && s.x <= r && y <= s.y).map(([, , y]) => y), 0];
  const down = reach.findIndex((r) => r.high <= Math.max(...heights));
  return down < 0 ? HORIZON : down;
}

const known = new WeakMap<Scene, Record<Who, boolean[]>>();
/** The frames someone is in a fall long enough to show. */
function fallsOf(scene: Scene): Record<Who, boolean[]> {
  const found = known.get(scene);
  if (found) return found;
  const of = (who: Who) => {
    const air = scene.air?.[who === "you" ? 0 : 1];
    let isShown = false;
    let was = false;
    return scene.frames.map((_, at) => {
      const s = air ? spriteOf(scene, who, at) : undefined;
      const isFalling = Boolean(s?.fall);
      if (isFalling && !was) isShown = framesDown(scene, at, s!, air!) >= SHORTEST;
      was = isFalling;
      return isFalling && isShown;
    });
  };
  const falls = { you: of("you"), them: of("them") };
  known.set(scene, falls);
  return falls;
}

/** For everyone who has nothing left but drift on this frame, or will when their hitstun ends. */
export function driftsAt(scene: Scene, at: number): Drift[] {
  const falls = fallsOf(scene);
  return (["you", "them"] as const).flatMap((who): Drift[] => {
    const launch = falls[who][at] ? undefined : launchesOf(scene).find((l) => l.who === who && l.stun === "hitstun" && at >= l.go && at < l.to);
    // It can take a frame or two after it for them to be falling.
    const from = launch ? [0, 1, 2].map((i) => launch.to + i).find((f) => falls[who][f]) : at;
    if (from === undefined) return [];
    const s = spriteOf(scene, who, from);
    const air = scene.air?.[who === "you" ? 0 : 1];
    if (!falls[who][from] || !s?.fall || !air) return [];
    const ground = groundUnder(scene.stage, 0, 0);
    // Their feet can be in the floor for a frame before they land.
    if (ground && s.y <= 0 && s.x >= ground[0] && s.x <= ground[1]) return [];
    let since = from;
    while (falls[who][since - 1]) since--;
    const reach = reachOf(s, s.fall, air);
    const [, , kx, ky] = s.fall;
    const { speed, keeps } = AIRDODGE;
    const r = (speed * keeps * (1 - keeps ** REACTION)) / (1 - keeps);
    // Being sent carries on through it. It only stops what they were doing themselves.
    const sent = reachOf({ x: s.x, y: s.y }, [0, 0, kx, ky], { speed: 0, accel: 0, friction: 0, gravity: 0, fall: 0, fastFall: 0 }, REACTION)[REACTION];
    return [{ who, since, reach, landings: landingsOf(scene, from, reach), dodge: launch || who === "you" ? null : { x: sent.left, y: sent.high, r }, ...(s.hasFloat && { line: alongFloat(s, [s.fall[0], kx, ky], air) }), isAhead: Boolean(launch) }];
  });
}

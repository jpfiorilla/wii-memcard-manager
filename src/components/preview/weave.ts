/**
 * Puff in the air. She turns around too fast for where she's drifting to say anything, so it's what she can do from there and
 * when she can't: how far bAir reaches while she can act, and where she can be while she's stuck in an aerial. Pure.
 * Stories: docs/stories/puff.md.
 */
import type { FrameState, Scene, SceneSprite } from "@/vite-env";
import { REACTION, reachOf, spriteOf, type Reach } from "./drift";
import { rangeOf } from "./float";
import type { Who } from "./marks";
import { groundUnder } from "./stages";
import { FREE_IN_AIR } from "./tries";

/** `since` is the frame it starts on, to tell it from the next one. */
export type Threat = { who: Who; since: number; range: [x: number, y: number][] };
export type Stuck = { who: Who; since: number; left: number; right: number; low: number; high: number };

const isBetween = (s: FrameState, at: number) => at >= s.from && at < s.to;
const WHO = ["you", "them"] as const;

type Going = { state: FrameState; count: number; sprite: SceneSprite & { weave: NonNullable<SceneSprite["weave"]> } };
function goingOf(scene: Scene, who: Who, at: number): Going | null {
  const state = scene.states?.[who === "you" ? 0 : 1].find((s) => isBetween(s, at));
  const sprite = spriteOf(scene, who, at);
  return state && sprite?.weave ? { state, count: state.counts[at - state.from], sprite: sprite as Going["sprite"] } : null;
}

const isFree = ({ state, count, sprite }: Going) => (FREE_IN_AIR.has(state.name) || (state.iasa !== undefined && count >= state.iasa)) && !sprite.fall;
/** From when its last hitbox is gone until she can do something else. */
const isDone = ({ state, count }: Going) => Boolean(state.hits?.length) && count > state.hits![state.hits!.length - 1][1] && count < endOf(state);
const endOf = (s: FrameState) => s.iasa ?? (s.length === undefined ? 0 : s.length + 1);

/** The first of the frames in a row that it's been that way. */
function sinceOf(scene: Scene, who: Who, at: number, is: (going: Going) => boolean): number {
  let since = at;
  for (let going = goingOf(scene, who, since - 1); going && is(going); going = goingOf(scene, who, since - 1)) since--;
  return since;
}

/** The floor, when they're over it. */
function floorUnder(scene: Scene, { x, y }: SceneSprite): number {
  const ground = groundUnder(scene.stage, 0, 0);
  return ground && y >= -1 && x >= ground[0] && x <= ground[1] ? 0 : -Infinity;
}

const reach = (scene: Scene, who: Who, s: Going["sprite"], frames: number): Reach[] | null => {
  const air = scene.air?.[who === "you" ? 0 : 1];
  const [vx, vy, kx, ky] = s.weave;
  return air ? reachOf(s, [vx, vy, kx, ky], air, frames) : null;
};

/** Everywhere bAir could hit within 15 frames, for whoever could start one on this frame. Jumping first isn't in it. */
export function threatsAt(scene: Scene, at: number): Threat[] {
  return WHO.flatMap((who): Threat[] => {
    const going = goingOf(scene, who, at);
    const swings = scene.swings?.[who === "you" ? 0 : 1];
    if (!going || !swings || !isFree(going)) return [];
    const reached = reach(scene, who, going.sprite, REACTION);
    if (!reached) return [];
    const floor = floorUnder(scene, going.sprite);
    return [{ who, since: sinceOf(scene, who, at, isFree), range: rangeOf(swings, reached, going.sprite.weave[4]).map(([x, y]) => [x, Math.max(floor, y)]) }];
  });
}

/** Everywhere they can be until they can act again, for whoever is in an aerial that's done hitting and didn't hit. */
export function stuckAt(scene: Scene, at: number): Stuck[] {
  return WHO.flatMap((who): Stuck[] => {
    const going = goingOf(scene, who, at);
    if (!going || !isDone(going)) return [];
    // It hit, so there's no turn to take.
    if (scene.states![who === "you" ? 1 : 0].some((s) => s.kind === "hitstun" && isBetween(s, at))) return [];
    const reached = reach(scene, who, going.sprite, endOf(going.state) - going.count);
    if (!reached) return [];
    const floor = floorUnder(scene, going.sprite);
    return [
      {
        who,
        since: sinceOf(scene, who, at, (g) => g.state === going.state && isDone(g)),
        left: Math.min(...reached.map((r) => r.left)),
        right: Math.max(...reached.map((r) => r.right)),
        low: Math.max(floor, Math.min(...reached.map((r) => r.low))),
        high: Math.max(floor, ...reached.map((r) => r.high)),
      },
    ];
  });
}

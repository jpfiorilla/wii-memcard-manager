/**
 * What Peach can do from float: where she can drift to without losing any height, and everywhere she could hit someone before
 * they'd react. Pure. Stories: docs/stories/float.md.
 */
import type { Scene } from "@/vite-env";
import { HORIZON, REACTION, reachOf, spriteOf, type Air, type Reach } from "./drift";
import type { Who } from "./marks";

type Point = [x: number, y: number];
/** A move's hitboxes from its first active frame on, three numbers each: x, y and radius. */
type Hits = [firstFrame: number, boxes: number[][]];
/** On each frame from now on, the outline of everything an aerial could be hitting by then, facing right and standing still. */
export type Swings = Point[][];
export type Float = {
  who: Who;
  /** The frame this float starts on. */
  since: number;
  reach: Reach[];
  range: Point[];
  /** Once she's in an aerial it isn't a threat anymore, it's that aerial. */
  hasBox: boolean;
};

const CORNERS = 16;
/** The smallest shape without dents that has all of them in it. */
export function around(points: Point[]): Point[] {
  const sorted = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turns = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (from: Point[]) => {
    const side: Point[] = [];
    for (const p of from) {
      while (side.length > 1 && turns(side[side.length - 2], side[side.length - 1], p) <= 0) side.pop();
      side.push(p);
    }
    return side.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.toReversed())];
}

/** With `letsGo`, she can also let go of float during any of them, and falls with it still out. */
export function swingsOf(moves: Hits[], { gravity, fall }: Air, letsGo = false): Swings {
  const drops = [0];
  let vy = 0;
  for (let i = 1; i < REACTION; i++) drops.push(drops[i - 1] + (vy = Math.max(-fall, vy - gravity)));
  return Array.from({ length: REACTION + 1 }, (_, by) =>
    around(
      moves.flatMap(([first, boxes]) =>
        boxes.slice(0, Math.max(0, by - first + 1)).flatMap((flat, i) =>
          Array.from({ length: flat.length / 3 }, (_, box) => flat.slice(box * 3, box * 3 + 3)).flatMap(([x, y, r]) =>
            (letsGo ? [0, drops[first + i - 1]] : [0]).flatMap((drop) =>
              Array.from({ length: CORNERS }, (_, c): Point => {
                const turn = (c / CORNERS) * 2 * Math.PI;
                return [x + r * Math.cos(turn), y + drop + r * Math.sin(turn)];
              }),
            ),
          ),
        ),
      ),
    ),
  );
}

/** Everywhere she could hit within 15 frames, from where she is and how fast she's drifting. */
export const rangeOf = (swings: Swings, reach: Reach[], facing: number): Point[] =>
  around(swings.flatMap((shape, by) => shape.flatMap(([x, y]) => [reach[by].left, reach[by].right].flatMap((from): Point[] => [reach[by].low, reach[by].high].map((feet) => [from + x * facing, feet + y])))));

/** Drifting, without going down. */
export const alongFloat = (s: { x: number; y: number }, [vx, kx, ky]: readonly number[], air: Air): Reach[] =>
  reachOf(s, [vx, 0, kx, ky], { ...air, gravity: 0, fall: 0, fastFall: 0 }, HORIZON);

/** For everyone who's floating on this frame. */
export function floatsAt(scene: Scene, at: number): Float[] {
  return (["you", "them"] as const).flatMap((who): Float[] => {
    const side = who === "you" ? 0 : 1;
    const [s, air, swings] = [spriteOf(scene, who, at), scene.air?.[side], scene.swings?.[side]];
    if (!s?.float || !air || !swings) return [];
    let since = at;
    while (spriteOf(scene, who, since - 1)?.float) since--;
    const reach = alongFloat(s, s.float, air);
    const state = scene.states?.[side].find((x) => at >= x.from && at < x.to);
    return [{ who, since, reach, range: rangeOf(swings, reach, s.float[3]), hasBox: state?.name === "Float" }];
  });
}

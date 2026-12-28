/** Where the stick they held for DI goes, over their head. Pure. The stories are in docs/stories/di-stick.md. */
import type { Scene } from "@/vite-env";
import type { Ahead } from "./hitstun";
import type { Point } from "./marks";
import { PLUS_SIZE } from "./plusMinus";

/** Small enough not to take over. Everything under here is before that. */
export const STICK_SIZE = 0.65;
/** How big the gate is, and how far out the marks for the most DI go. */
export const GATE = 7;
export const MARKS = { from: 8.8, to: 11.6 };
/** The top of a head, more or less. */
const HEAD = 21;
/** This close sideways to plus/minus, it goes over it. Eased in, so it doesn't jump. */
const NUMBER = { near: 16, far: 26 };

export type DiStick = { at: Point; stick: Point; /** Where to hold for the most DI, either way, in degrees. */ most: [number, number] | null };

/** One for everyone being sent, inside what the camera sees. */
export function diSticks(scene: Scene, at: number, ahead: Ahead[], camera: string, scale: number, plus: { x: number; y: number } | null): DiStick[] {
  const [left, top, width] = camera.split(" ").map(Number);
  const size = scale * STICK_SIZE;
  const reach = (MARKS.to + 1) * STICK_SIZE;
  return ahead.flatMap(({ launch, held }): DiStick[] => {
    const s = scene.frames[at].sprites.find((p) => p.you === (launch.who === "you") && !p.follower && !p.isGone);
    if (!held || !s) return [];
    let y = s.y + HEAD + (GATE + 2) * size;
    if (plus) {
      const near = Math.max(0, Math.min(1, (NUMBER.far - Math.abs(plus.x - s.x) / scale) / (NUMBER.far - NUMBER.near)));
      const over = plus.y + (PLUS_SIZE + reach) * scale;
      if (plus.y > s.y && over > y && plus.y < y + reach * scale) y += (over - y) * near;
    }
    const spot: Point = [Math.max(left + reach * scale, Math.min(left + width - reach * scale, s.x)), Math.min(-top - reach * scale, y)];
    return [{ at: spot, stick: held.stick, most: held.plain === null ? null : [held.plain + 90, held.plain - 90] }];
  });
}

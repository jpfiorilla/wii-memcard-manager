import type { SceneFrame } from "@/vite-env";
import type { FrameDataMode } from "./useSavedToggle";

/** Game units shown across at the closest zoom, enough to see the ledge or platform they're near. */
const MIN_VIEW_WIDTH = 165;
/** A narrow picture, like an exported video, comes closer than that instead of leaving more empty sky. */
const MIN_VIEW_HEIGHT = 106;
const PAD = { side: 22, below: 16, above: 26 };

/** How much of the picture's height is covered from the bottom, by what's shown above the percents. */
export function coveredBy(hasControllers: boolean, frameData: FrameDataMode | null): number {
  const under = frameData === "clip" ? 0.24 : frameData ? 0.2 : 0;
  return hasControllers ? (under ? under + 0.22 : 0.3) : under;
}

type Bounds = [left: number, right: number, bottom: number, top: number];

/** Room for a double jump ring. */
const UNDER_FEET = 2;

/** Frames the camera looks ahead and behind, so it eases instead of jerking. */
const CAMERA_SMOOTHING = 24;

const boundsOf = (f: SceneFrame): Bounds => {
  // Whoever just lost a stock is far below the stage.
  const there = f.sprites.filter((s) => !s.isGone);
  const sprites = there.length ? there : f.sprites;
  const xs = sprites.map((s) => s.x);
  const ys = sprites.map((s) => s.y);
  return [Math.min(...xs) - PAD.side, Math.max(...xs) + PAD.side, Math.min(...ys, 0) - PAD.below, Math.max(...ys) + PAD.above];
};

/** `clear` is the share of the height at the bottom to keep the characters out of, down to `feet`. */
function viewBoxFor([left, right, bottom, top]: Bounds, aspect: number, clear: number, feet: number): string {
  const width = Math.max(Math.min(MIN_VIEW_WIDTH, MIN_VIEW_HEIGHT * aspect), right - left, (top - bottom) * aspect);
  const height = width / aspect;
  // Extra height goes mostly above, so the stage sits low in the frame like it does in the game.
  const slack = height - (top - bottom);
  const ceiling = top + slack * 0.6;
  // Pull back when someone is low enough to be covered, like a recovery from below.
  const pulledBack = Math.max(height, (ceiling - Math.min(bottom + PAD.below, feet)) / (1 - clear));
  const wide = pulledBack * aspect;
  return [(left + right - wide) / 2, -ceiling, wide, pulledBack].map((n) => n.toFixed(2)).join(" ");
}

/** Further than this from where a launch started, it can go out of the picture, or the characters would get tiny. */
const FURTHEST = { across: 115, down: 45, up: 100 };
/** Pulled back this many frames before there's something to see, and still this many after, so a combo doesn't pump. */
const HOLD = 30;

/**
 * The same cameras, pulled back in time for launches. `room` has what should be in the picture on each frame, the start of the
 * launch first, or nothing.
 */
export function camerasWithRoom(cameras: string[], room: [x: number, y: number][][], aspect: number): string[] {
  const boxes = cameras.map((camera, i): Bounds => {
    const [x, y, width, height] = camera.split(" ").map(Number);
    const box: Bounds = [x, x + width, y, y + height];
    const [start] = room[i];
    for (const [px, py] of room[i]) {
      const across = Math.min(FURTHEST.across, Math.max(-FURTHEST.across, px - start[0])) + start[0];
      const up = Math.min(FURTHEST.up, Math.max(-FURTHEST.down, py - start[1])) + start[1];
      box[0] = Math.min(box[0], across - 6);
      box[1] = Math.max(box[1], across + 6);
      box[2] = Math.min(box[2], -up - 8);
      box[3] = Math.max(box[3], -up + 8);
    }
    return box;
  });
  const over = (list: Bounds[], i: number) => list.slice(Math.max(0, i - HOLD), i + HOLD + 1);
  // How far each side has to move out. Held first and then averaged, it eases, and is never short of what it's for.
  const out = boxes.map((box, i): Bounds => {
    const [x, y, width, height] = cameras[i].split(" ").map(Number);
    return [x - box[0], box[1] - x - width, y - box[2], box[3] - y - height];
  });
  const held = out.map((_, i) => [0, 1, 2, 3].map((k) => Math.max(...over(out, i).map((o) => o[k]))) as Bounds);
  return cameras.map((camera, i) => {
    const [x, y, width, height] = camera.split(" ").map(Number);
    const near = over(held, i);
    const [l, r, t, b] = [0, 1, 2, 3].map((k) => near.reduce((sum, h) => sum + h[k], 0) / near.length);
    if (l + r + t + b < 0.01) return camera;
    const wide = Math.max(width + l + r, (height + t + b) * aspect);
    const tall = wide / aspect;
    const middle = x + (width + r - l) / 2;
    return [middle - wide / 2, y + height + b - tall, wide, tall].map((n) => n.toFixed(2)).join(" ");
  });
}

/** A camera per frame that follows both characters, like the game's, and keeps the ground in view. */
export function cameraFor(frames: SceneFrame[], aspect: number, clear = 0): string[] {
  const bounds = frames.map(boundsOf);
  return bounds.map((_, i) => {
    const near = bounds.slice(Math.max(0, i - CAMERA_SMOOTHING), i + CAMERA_SMOOTHING + 1);
    const mean = [0, 1, 2, 3].map((k) => near.reduce((sum, b) => sum + b[k], 0) / near.length) as Bounds;
    const own = bounds[i];
    // Never let smoothing cut a character off.
    return viewBoxFor([
      Math.min(mean[0], own[0] + PAD.side / 2),
      Math.max(mean[1], own[1] - PAD.side / 2),
      Math.min(mean[2], own[2] + PAD.below / 2),
      Math.max(mean[3], own[3] - 4),
    ], aspect, clear, own[2] + PAD.below - UNDER_FEET);
  });
}

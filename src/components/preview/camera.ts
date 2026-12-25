import type { SceneFrame } from "@/vite-env";
import type { FrameDataMode } from "./useSavedToggle";

/** Game units shown across at the closest zoom, enough to see the ledge or platform they're near. */
const MIN_VIEW_WIDTH = 165;
const PAD = { side: 22, below: 16, above: 26 };

/** How much of the picture's height is covered from the bottom, by what's shown above the percents. */
export function coveredBy(hasControllers: boolean, frameData: FrameDataMode | null): number {
  const under = frameData === "clip" ? 0.24 : frameData ? 0.2 : 0;
  return hasControllers ? (under ? under + 0.2 : 0.3) : under;
}

type Bounds = [left: number, right: number, bottom: number, top: number];

/** Frames the camera looks ahead and behind, so it eases instead of jerking. */
const CAMERA_SMOOTHING = 24;

const boundsOf = (f: SceneFrame): Bounds => {
  const xs = f.sprites.map((s) => s.x);
  const ys = f.sprites.map((s) => s.y);
  return [Math.min(...xs) - PAD.side, Math.max(...xs) + PAD.side, Math.min(...ys, 0) - PAD.below, Math.max(...ys) + PAD.above];
};

/** `clear` is the share of the height at the bottom to keep the characters out of. */
function viewBoxFor([left, right, bottom, top]: Bounds, aspect: number, clear: number): string {
  const width = Math.max(MIN_VIEW_WIDTH, right - left, (top - bottom) * aspect);
  const height = width / aspect;
  // Extra height goes mostly above, so the stage sits low in the frame like it does in the game.
  const slack = height - (top - bottom);
  const ceiling = top + slack * 0.6;
  // Pull back when someone is low enough to be covered, like a recovery from below.
  const pulledBack = Math.max(height, (ceiling - (bottom + PAD.below)) / (1 - clear));
  const wide = pulledBack * aspect;
  return [(left + right - wide) / 2, -ceiling, wide, pulledBack].map((n) => n.toFixed(2)).join(" ");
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
    ], aspect, clear);
  });
}

import { useEffect, useMemo, useState } from "react";
import { Box } from "@mui/material";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import type { Scene, SceneFrame } from "@/vite-env";
import { STAGES } from "./stages";

const WIDTH = 440;
const HEIGHT = 260;
/** Game units shown across at the closest zoom, enough to see the ledge or platform they're near. */
const MIN_VIEW_WIDTH = 165;
const PAD = { side: 22, below: 16, above: 26 };
const FPS = 60;
/** Hold the first and last moments so the loop reads as start → finish. */
const HOLD_START_MS = 500;
const HOLD_END_MS = 700;

const YOU = "#ff3d9a";
const THEM = "#7cc4ff";
const OUTLINE = "#0b0716";

type Bounds = [left: number, right: number, bottom: number, top: number];

/** Frames the camera looks ahead and behind, so it eases instead of jerking. */
const CAMERA_SMOOTHING = 24;

const boundsOf = (f: SceneFrame): Bounds => {
  const xs = f.sprites.map((s) => s.x);
  const ys = f.sprites.map((s) => s.y);
  return [Math.min(...xs) - PAD.side, Math.max(...xs) + PAD.side, Math.min(...ys, 0) - PAD.below, Math.max(...ys) + PAD.above];
};

function viewBoxFor([left, right, bottom, top]: Bounds): string {
  const width = Math.max(MIN_VIEW_WIDTH, right - left, ((top - bottom) * WIDTH) / HEIGHT);
  const height = (width * HEIGHT) / WIDTH;
  // Extra height goes mostly above, so the stage sits low in the frame like it does in the game.
  const slack = height - (top - bottom);
  return [(left + right - width) / 2, -(top + slack * 0.6), width, height].map((n) => n.toFixed(2)).join(" ");
}

/** A camera per frame that follows both characters, like the game's, and keeps the ground in view. */
function cameraFor(frames: SceneFrame[]): string[] {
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
    ]);
  });
}

function useLoop(count: number) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    setFrame(0);
    if (count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const playMs = (count / FPS) * 1000;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = ((now - start) % (HOLD_START_MS + playMs + HOLD_END_MS)) - HOLD_START_MS;
      setFrame(Math.max(0, Math.min(count - 1, Math.floor((t / 1000) * FPS))));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [count]);
  return frame;
}

function Percent({ ckind, value, color }: { ckind: number; value: number; color: string }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
      <CharacterIcon ckind={ckind} size={20} />
      <Box component="span" sx={{ color, fontSize: 15, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
        {value}%
      </Box>
    </Box>
  );
}

/** The savestate's stage and characters: a loop when its movement is known, otherwise its first moment. */
export function SavestatePreview({ scene }: { scene: Scene }) {
  const at = useLoop(scene.frames.length);
  const frame = scene.frames[Math.min(at, scene.frames.length - 1)];
  const camera = useMemo(() => cameraFor(scene.frames), [scene]);
  const stage = STAGES[scene.stage];
  const isLoop = scene.frames.length > 1;

  return (
    <Box data-testid="savestate-preview" data-frames={scene.frames.length} sx={{ width: WIDTH, position: "relative", display: "block" }}>
      <svg width={WIDTH} height={HEIGHT} viewBox={camera[Math.min(at, camera.length - 1)]} style={{ display: "block" }} aria-hidden>
        <g transform="scale(1 -1)">
          {stage && (
            <>
              <polygon points={stage.ground} fill="#3b3850" />
              {stage.platforms.map(([l, r, y]) => (
                <line key={`${l}`} x1={l} x2={r} y1={y} y2={y} stroke="#a9a4c4" strokeWidth={1.2} strokeDasharray={stage.moving && y < 40 ? "2 2" : undefined} />
              ))}
            </>
          )}
          {frame.sprites.map((s, i) => {
            const color = s.you ? YOU : THEM;
            return (
              <g key={i}>
                {s.o >= 0 ? (
                  <path d={scene.outlines[s.o]} transform={s.t} fill={color} stroke={OUTLINE} strokeWidth={2} />
                ) : (
                  <circle cx={s.x} cy={s.y + 7} r={5} fill={color} />
                )}
                {s.shield && <circle cx={s.shield[0]} cy={s.shield[1]} r={s.shield[2]} fill={color} opacity={0.45} />}
              </g>
            );
          })}
          {frame.items?.map((it, i) => <circle key={i} cx={it.x} cy={it.y} r={1.6} fill="#ffe28a" />)}
        </g>
      </svg>
      <Box sx={{ position: "absolute", left: 12, right: 12, bottom: 10, display: "flex", justifyContent: "space-between" }}>
        <Percent ckind={scene.hmn} value={frame.percents[0]} color={YOU} />
        <Percent ckind={scene.cpu} value={frame.percents[1]} color={THEM} />
      </Box>
      {isLoop && (
        <Box sx={{ position: "absolute", left: 0, bottom: 0, height: 2, width: `${((at + 1) / scene.frames.length) * 100}%`, bgcolor: YOU }} />
      )}
    </Box>
  );
}

export const PREVIEW_SIZE = { width: WIDTH, height: HEIGHT };

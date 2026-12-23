import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import PauseIcon from "@mui/icons-material/Pause";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import type { Scene, SceneFrame } from "@/vite-env";
import { PINK, PINK_TEXT, RADIUS, SIZE } from "@/theme/tokens";
import { STAGES, type StageShape } from "./stages";

/** Shape until the container has been measured. */
const DEFAULT_ASPECT = 440 / 260;
/** Game units shown across at the closest zoom, enough to see the ledge or platform they're near. */
const MIN_VIEW_WIDTH = 165;
const PAD = { side: 22, below: 16, above: 26 };
const FPS = 60;
/** Hold the first and last moments so the loop reads as start → finish. */
const HOLD_START_MS = 500;
const HOLD_END_MS = 700;
/** A still starts moving as soon as you point at it; its first moment was already on screen. */
const STILL_HOLD_START_MS = 100;
/** Frames a still takes to ease from its own framing into the clip's, so it doesn't jump. */
const STILL_EASE = 20;

const YOU = PINK;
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

function viewBoxFor([left, right, bottom, top]: Bounds, aspect: number): string {
  const width = Math.max(MIN_VIEW_WIDTH, right - left, (top - bottom) * aspect);
  const height = width / aspect;
  // Extra height goes mostly above, so the stage sits low in the frame like it does in the game.
  const slack = height - (top - bottom);
  return [(left + right - width) / 2, -(top + slack * 0.6), width, height].map((n) => n.toFixed(2)).join(" ");
}

/** A camera per frame that follows both characters, like the game's, and keeps the ground in view. */
function cameraFor(frames: SceneFrame[], aspect: number): string[] {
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
    ], aspect);
  });
}

/** The clip's cameras, starting from how the still was framed. */
function easedFromStill(frames: SceneFrame[], aspect: number): string[] {
  const [still] = cameraFor(frames.slice(0, 1), aspect);
  const from = still.split(" ").map(Number);
  return cameraFor(frames, aspect).map((camera, i) => {
    if (i >= STILL_EASE) return camera;
    const t = i / STILL_EASE;
    const eased = t * t * (3 - 2 * t);
    return camera.split(" ").map((to, k) => (from[k] + (Number(to) - from[k]) * eased).toFixed(2)).join(" ");
  });
}

/** The frame to show now. Pausing holds it there; it carries on from the same frame afterwards. */
function useLoop(count: number, isPaused: boolean, holdStartMs: number) {
  const [frame, setFrame] = useState(0);
  const elapsed = useRef(0);
  useEffect(() => {
    if (isPaused || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const loopMs = holdStartMs + (count / FPS) * 1000 + HOLD_END_MS;
    const start = performance.now() - elapsed.current;
    let raf = 0;
    const tick = (now: number) => {
      elapsed.current = Math.max(0, now - start) % loopMs;
      const at = Math.floor(((elapsed.current - holdStartMs) / 1000) * FPS);
      setFrame(Math.max(0, Math.min(count - 1, at)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [count, isPaused, holdStartMs]);
  return frame;
}

function useAspect() {
  const ref = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState(DEFAULT_ASPECT);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => el.clientHeight > 0 && setAspect(el.clientWidth / el.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, aspect] as const;
}

/** Sits over any stage, whatever color it is there. */
const ON_STAGE = { height: 40, borderRadius: RADIUS.control, bgcolor: "rgba(13, 2, 33, 0.72)" };

/** How far through the clip it is. */
function Progress({ done }: { done: number }) {
  return (
    <Box sx={{ width: "100%", height: 3, borderRadius: 2, overflow: "hidden", bgcolor: "rgba(255, 255, 255, 0.18)" }}>
      <Box sx={{ height: "100%", borderRadius: 2, bgcolor: "text.secondary" }} style={{ width: `${done * 100}%` }} />
    </Box>
  );
}

function Percent({ ckind, value, color }: { ckind: number; value: number; color: string }) {
  return (
    <Box sx={{ ...ON_STAGE, pl: "8px", pr: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
      <CharacterIcon ckind={ckind} size={26} />
      <Box component="span" sx={{ color, fontSize: SIZE.big, lineHeight: 1, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
        {value}%
      </Box>
    </Box>
  );
}

/** How deep the surface goes, and the depth below which it's all body (so no surface shows down the sides). */
const SURFACE_DEPTH = 3.5;
const BODY_FROM = 8;

/** Seven dashes that start and end on a whole one, whatever the platform's width. */
const DASHES = { pathLength: 26, strokeDasharray: "2 2" };

function Stage({ stage }: { stage: StageShape }) {
  const id = useId();
  const { surface, body, platforms } = stage.colors;
  return (
    <>
      <clipPath id={`${id}top`}>
        <rect x={-200} y={-BODY_FROM - 4} width={400} height={200} />
      </clipPath>
      <clipPath id={`${id}ground`}>
        <polygon points={stage.ground} />
      </clipPath>
      <polygon points={stage.ground} fill={surface} clipPath={`url(#${id}top)`} />
      <g clipPath={`url(#${id}ground)`} fill={body}>
        <polygon points={stage.ground} transform={`translate(0 ${-SURFACE_DEPTH})`} />
        <rect x={-200} y={-200} width={400} height={200 - BODY_FROM} />
      </g>
      {stage.platforms.map(([l, r, y]) => (
        <line key={`${l}`} x1={l} x2={r} y1={y} y2={y} stroke={platforms} strokeWidth={1.2} {...(stage.moving && y < 40 && DASHES)} />
      ))}
    </>
  );
}

type SavestatePreviewProps = {
  scene: Scene;
  /** "still" is a list thumbnail: no percents, and nothing to click. */
  size: "still" | "large";
  /** Holds it from outside, on top of the pause you get by clicking a large one. */
  isPaused?: boolean;
};

/**
 * The savestate's stage and characters, filling its container: a loop when its movement is known,
 * otherwise its first moment. Give it a `key` per savestate so each one starts from the beginning.
 */
export function SavestatePreview({ scene, size, isPaused = false }: SavestatePreviewProps) {
  const isStill = size === "still";
  const [ref, aspect] = useAspect();
  const [isHeld, setIsHeld] = useState(false);
  const at = useLoop(scene.frames.length, isPaused || isHeld, isStill ? STILL_HOLD_START_MS : HOLD_START_MS);
  const frame = scene.frames[at];
  const camera = useMemo(() => (isStill ? easedFromStill : cameraFor)(scene.frames, aspect), [scene, aspect, isStill]);
  const stage = STAGES[scene.stage];
  const isLoop = scene.frames.length > 1;
  const done = (at + 1) / scene.frames.length;

  return (
    <Box ref={ref} data-testid={`savestate-preview-${size}`} data-frames={scene.frames.length} data-frame={at} sx={{ position: "absolute", inset: 0, bgcolor: stage?.colors.sky }}>
      <svg width="100%" height="100%" viewBox={camera[at]} style={{ display: "block" }} aria-hidden>
        <g transform="scale(1 -1)">
          {stage && <Stage stage={stage} />}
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
      {!isStill && (
        <Box sx={{ position: "absolute", left: 12, right: 12, bottom: 12, display: "flex", alignItems: "center", gap: "16px" }}>
          <Percent ckind={scene.hmn} value={frame.percents[0]} color={PINK_TEXT} />
          <Box sx={{ flex: 1 }}>{isLoop && <Progress done={done} />}</Box>
          <Percent ckind={scene.cpu} value={frame.percents[1]} color={THEM} />
        </Box>
      )}
      {isLoop && !isStill && (
        <ButtonBase
          disableRipple
          aria-label={isHeld ? "Play" : "Pause"}
          data-track="Pause or play preview"
          onClick={() => setIsHeld((held) => !held)}
          sx={{ position: "absolute", inset: 0, borderRadius: "13px", "&.Mui-focusVisible": { outline: "2px solid #7dd3fc", outlineOffset: "-2px" } }}
        >
          {isHeld && (
            <Box data-testid="paused" sx={{ ...ON_STAGE, position: "absolute", top: 12, right: 12, width: 40, display: "grid", placeItems: "center" }}>
              <PauseIcon sx={{ fontSize: 24 }} />
            </Box>
          )}
        </ButtonBase>
      )}
      {isLoop && isStill && (
        <Box sx={{ position: "absolute", left: 6, right: 6, bottom: 6 }}>
          <Progress done={done} />
        </Box>
      )}
    </Box>
  );
}

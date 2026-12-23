import { useEffect, useMemo, useRef, useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import PauseIcon from "@mui/icons-material/Pause";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import type { Scene, SceneFrame } from "@/vite-env";
import { STAGES } from "./stages";

/** Shape until the container has been measured. */
const DEFAULT_ASPECT = 440 / 260;
/** Game units shown across at the closest zoom, enough to see the ledge or platform they're near. */
const MIN_VIEW_WIDTH = 165;
const PAD = { side: 22, below: 16, above: 26 };
const FPS = 60;
/** Hold the first and last moments so the loop reads as start → finish. */
const HOLD_START_MS = 500;
const HOLD_END_MS = 700;

const YOU = "#ff3d9a";
/** A lighter pink, readable as text. */
const YOU_TEXT = "#ff6eb5";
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

/** The frame to show now. Pausing holds it there; it carries on from the same frame afterwards. */
function useLoop(count: number, isPaused: boolean) {
  const [frame, setFrame] = useState(0);
  const elapsed = useRef(0);
  useEffect(() => {
    if (isPaused || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const loopMs = HOLD_START_MS + (count / FPS) * 1000 + HOLD_END_MS;
    const start = performance.now() - elapsed.current;
    let raf = 0;
    const tick = (now: number) => {
      elapsed.current = Math.max(0, now - start) % loopMs;
      const at = Math.floor(((elapsed.current - HOLD_START_MS) / 1000) * FPS);
      setFrame(Math.max(0, Math.min(count - 1, at)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [count, isPaused]);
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

type Size = "still" | "small" | "large";
const PERCENT = {
  small: { icon: 22, font: 17, gap: "7px", side: 12, bottom: 10 },
  large: { icon: 30, font: 26, gap: "9px", side: 18, bottom: 16 },
};

function Percent({ ckind, value, color, size }: { ckind: number; value: number; color: string; size: "small" | "large" }) {
  const p = PERCENT[size];
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: p.gap }}>
      <CharacterIcon ckind={ckind} size={p.icon} />
      <Box component="span" sx={{ color, fontSize: `${p.font}px`, lineHeight: 1.2, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
        {value}%
      </Box>
    </Box>
  );
}

type SavestatePreviewProps = {
  scene: Scene;
  /** "still" is a list thumbnail: just the first moment, no percents. */
  size: Size;
  /** Holds it from outside, on top of the pause you get by clicking a large one. */
  isPaused?: boolean;
  /** Fades the picture back while something is shown on top of it. */
  isDimmed?: boolean;
};

/**
 * The savestate's stage and characters, filling its container: a loop when its movement is known,
 * otherwise its first moment. Give it a `key` per savestate so each one starts from the beginning.
 */
export function SavestatePreview({ scene, size, isPaused = false, isDimmed = false }: SavestatePreviewProps) {
  const isStill = size === "still";
  const [ref, aspect] = useAspect();
  const [isHeld, setIsHeld] = useState(false);
  const at = useLoop(isStill ? 1 : scene.frames.length, isPaused || isHeld);
  const frame = scene.frames[at];
  const camera = useMemo(() => cameraFor(isStill ? scene.frames.slice(0, 1) : scene.frames, aspect), [scene, aspect, isStill]);
  const stage = STAGES[scene.stage];
  const isLoop = !isStill && scene.frames.length > 1;

  return (
    <Box ref={ref} data-testid={`savestate-preview-${size}`} data-frames={scene.frames.length} data-frame={at} sx={{ position: "absolute", inset: 0 }}>
      <svg width="100%" height="100%" viewBox={camera[at]} style={{ display: "block", opacity: isDimmed ? 0.3 : 1 }} aria-hidden>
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
      {size !== "still" && (
        <Box sx={{ position: "absolute", left: PERCENT[size].side, right: PERCENT[size].side, bottom: PERCENT[size].bottom, display: "flex", justifyContent: "space-between" }}>
          <Percent ckind={scene.hmn} value={frame.percents[0]} color={YOU_TEXT} size={size} />
          <Percent ckind={scene.cpu} value={frame.percents[1]} color={THEM} size={size} />
        </Box>
      )}
      {isLoop && size === "large" && (
        <ButtonBase
          disableRipple
          aria-label={isHeld ? "Play" : "Pause"}
          data-track="Pause or play preview"
          onClick={() => setIsHeld((held) => !held)}
          sx={{ position: "absolute", inset: 0, borderRadius: "11px", "&.Mui-focusVisible": { outline: "2px solid #7dd3fc", outlineOffset: "-2px" } }}
        >
          {isHeld && !isDimmed && <PauseIcon data-testid="paused" sx={{ position: "absolute", top: 16, right: 18, fontSize: 28, color: "text.secondary" }} />}
        </ButtonBase>
      )}
      {isLoop && (
        <Box sx={{ position: "absolute", left: 0, bottom: 0, height: 3, bgcolor: YOU }} style={{ width: `${((at + 1) / scene.frames.length) * 100}%` }} />
      )}
    </Box>
  );
}

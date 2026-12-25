import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import PauseIcon from "@mui/icons-material/Pause";
import SportsEsportsOutlinedIcon from "@mui/icons-material/SportsEsportsOutlined";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import type { Scene, SceneFrame } from "@/vite-env";
import { FOCUS, PINK, PINK_TEXT, RADIUS, SIZE, picked } from "@/theme/tokens";
import { Tip } from "@/components/controls/Tip";
import { useHotkeys, type HotkeyId } from "@/hotkeys";
import { Controller } from "./Controller";
import { STAGES, type StageShape } from "./stages";
import { partBetween, type Part } from "./rhythm";
import { RHYTHM_HEIGHT, RhythmRows } from "./RhythmRows";
import { useClicks } from "./useClicks";
import { useHoldToRepeat } from "./useHoldToRepeat";
import { FPS, useLoop } from "./useLoop";
import { savedPart, useRhythm } from "./useRhythm";
import { useSavedToggle } from "./useSavedToggle";

/** Shape until the container has been measured. */
const DEFAULT_ASPECT = 440 / 260;
/** Game units shown across at the closest zoom, enough to see the ledge or platform they're near. */
const MIN_VIEW_WIDTH = 165;
const PAD = { side: 22, below: 16, above: 26 };
/** A still starts moving as soon as you point at it; its first moment was already on screen. */
const STILL_HOLD_START_MS = 100;
/** Frames a still takes to ease from its own framing into the clip's, so it doesn't jump. */
const STILL_EASE = 20;

const YOU = PINK;
const THEM = "#7cc4ff";
const OUTLINE = "#0b0716";
const HITBOX = "#ffc145";

type Bounds = [left: number, right: number, bottom: number, top: number];

/** Frames the camera looks ahead and behind, so it eases instead of jerking. */
const CAMERA_SMOOTHING = 24;

const boundsOf = (f: SceneFrame): Bounds => {
  const xs = f.sprites.map((s) => s.x);
  const ys = f.sprites.map((s) => s.y);
  return [Math.min(...xs) - PAD.side, Math.max(...xs) + PAD.side, Math.min(...ys, 0) - PAD.below, Math.max(...ys) + PAD.above];
};

/** How much of the picture's height the controllers and the row under them can cover, from the bottom. */
const CONTROLLERS_COVER = 0.3;
const RHYTHM_COVER = 0.24;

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
function cameraFor(frames: SceneFrame[], aspect: number, clear = 0): string[] {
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

/** Three seconds of clip a second while an arrow is held. */
const everySkip = () => 333;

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

type ScrubberProps = {
  at: number;
  count: number;
  part: Part | null;
  onSeek: (frame: number) => void;
  onPart: (part: Part | null) => void;
  onHold: (isHolding: boolean) => void;
};

/** What a drag on the timeline is doing. */
type Drag = { does: "seek" } | { does: "select"; from: number } | { does: "move"; from: number; part: Part };
/** How close to an end of the part counts as taking hold of it. */
const GRAB = 8;

/** The timeline: click or drag to go anywhere in the clip, which waits while you hold it. With Shift, drag picks a part to loop. */
function Scrubber({ at, count, part, onSeek, onPart, onHold }: ScrubberProps) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const place = (e: React.PointerEvent<HTMLElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const frame = Math.max(0, Math.min(count - 1, Math.round(((e.clientX - left) / width) * (count - 1))));
    const toEnd = (end: number) => Math.abs((end / (count - 1)) * width - (e.clientX - left));
    return { frame, toEnd };
  };
  const dragFor = (e: React.PointerEvent<HTMLElement>): Drag => {
    const { frame, toEnd } = place(e);
    if (part) {
      if (toEnd(part.from) <= GRAB) return { does: "select", from: part.to - 1 };
      if (toEnd(part.to - 1) <= GRAB) return { does: "select", from: part.from };
      if (e.shiftKey) return { does: "select", from: frame < part.from ? part.to - 1 : part.from };
      if (frame > part.from && frame < part.to) return { does: "move", from: frame, part };
    }
    return e.shiftKey ? { does: "select", from: at } : { does: "seek" };
  };
  const follow = (e: React.PointerEvent<HTMLElement>, now: Drag) => {
    const { frame } = place(e);
    if (now.does === "seek") onSeek(frame);
    else if (now.does === "select") {
      const next = partBetween(now.from, frame, count);
      if (next) onPart(next);
    } else {
      const by = Math.max(-now.part.from, Math.min(count - now.part.to, frame - now.from));
      onPart({ from: now.part.from + by, to: now.part.to + by });
    }
  };
  const pct = (frame: number) => `${(frame / (count - 1)) * 100}%`;
  return (
    <Box
      role="slider"
      aria-label="Timeline"
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={at + 1}
      data-track="Scrub preview"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const next = { ...dragFor(e) } as Drag;
        // Shift from nothing starts where you press, not where it's playing.
        if (next.does === "select" && !part) next.from = place(e).frame;
        // Going somewhere outside the part is done with it.
        if (next.does === "seek" && part) onPart(null);
        setDrag(next);
        onHold(true);
        if (next.does === "seek") follow(e, next);
      }}
      onPointerMove={(e) => drag && follow(e, drag)}
      onLostPointerCapture={() => {
        setDrag(null);
        onHold(false);
      }}
      sx={{
        position: "relative",
        flex: 1,
        minWidth: 0,
        height: 40,
        display: "flex",
        alignItems: "center",
        cursor: "pointer",
        touchAction: "none",
        "&:hover .knob, &:active .knob": { opacity: 1 },
      }}
    >
      <Progress done={at / (count - 1)} />
      {part && (
        <Box
          data-testid="part"
          sx={{ position: "absolute", top: 9, height: 22, minWidth: 12, boxSizing: "border-box", borderRadius: "5px", border: `2px solid ${PINK}`, borderInlineWidth: 5, bgcolor: "rgba(255, 61, 154, 0.2)", cursor: "grab", "&:active": { cursor: "grabbing" } }}
          style={{ left: pct(part.from), width: `${((part.to - 1 - part.from) / (count - 1)) * 100}%` }}
        />
      )}
      <Box
        className="knob"
        sx={{ position: "absolute", width: part ? 2 : 14, height: 14, ml: part ? "-1px" : "-7px", borderRadius: part ? 0 : "50%", bgcolor: "text.primary", opacity: part ? 1 : 0, pointerEvents: "none", transition: "opacity 120ms" }}
        style={{ left: pct(at) }}
      />
    </Box>
  );
}

type StageButtonProps = {
  label: string;
  /** What the tooltip says it does, when that changes. */
  does?: string;
  hotkey: HotkeyId;
  note?: string;
  track: string;
  isOn?: boolean;
  isUnavailable?: boolean;
  tipSide?: "top" | "bottom";
  onClick?: () => void;
  /** Called as the pointer goes down, for something that repeats while held. Give it with onStep. */
  onHold?: () => void;
  /** Once, from the keyboard. */
  onStep?: () => void;
  children: React.ReactNode;
};

function StageButton({ label, does = label, hotkey, note, track, isOn, isUnavailable, tipSide = "top", onClick, onHold, onStep, children }: StageButtonProps) {
  return (
    <Tip placement={tipSide} lines={[{ label: does, hotkeys: isUnavailable ? undefined : [hotkey] }]} note={note}>
      <ButtonBase
        aria-label={label}
        aria-pressed={isOn}
        aria-disabled={isUnavailable}
        data-track={track}
        onPointerDown={(e) => e.button === 0 && onHold?.()}
        // With onHold, a click only counts from the keyboard: the pointer already did it going down.
        onClick={(e) => !isUnavailable && (onHold ? e.detail === 0 && onStep?.() : onClick?.())}
        sx={{ ...ON_STAGE, flex: "none", width: 40, "&:hover": { bgcolor: "rgba(48, 34, 80, 0.85)" }, ...(isOn && picked(true)), ...(isUnavailable && { color: "text.disabled", cursor: "default" }), ...FOCUS }}
      >
        {children}
      </ButtonBase>
    </Tip>
  );
}

/** A fighter's swing with its hitboxes on it. */
function HitboxIcon() {
  return (
    <svg width={22} height={22} viewBox="0 0 22 22" aria-hidden>
      {[
        [6, 15, 3.6],
        [11.2, 10.4, 4],
        [16, 5.8, 3.4],
      ].map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} fill={HITBOX} fillOpacity={0.35} stroke={HITBOX} strokeWidth={1.4} />
      ))}
    </svg>
  );
}

function MetronomeIcon() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 3h6l4 18H5zM7.2 14h9.600M12 14l5.500-8" />
    </svg>
  );
}

/** Room for three digits whatever it shows, so nothing beside it moves. With the button next to it, as wide as a Controller. */
const PERCENT_WIDTH = 120;

function Percent({ ckind, costume, value, color }: { ckind: number; costume: number; value: number; color: string }) {
  return (
    <Box
      data-testid="percent"
      sx={{ ...ON_STAGE, flex: "none", width: PERCENT_WIDTH, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", color, fontSize: SIZE.big, lineHeight: 1, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
    >
      <CharacterIcon ckind={ckind} costume={costume} size={26} />
      <span>{value}%</span>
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
  /** The save's own id, to keep its rhythm. */
  id?: string;
};

/** How much of the picture's height the rhythm rows take, with the gap above them. */
const RHYTHM_COVERS = RHYTHM_HEIGHT + 8;

/**
 * The savestate's stage and characters, filling its container: a loop when its movement is known,
 * otherwise its first moment. Give it a `key` per savestate so each one starts from the beginning.
 */
export function SavestatePreview({ scene, size, isPaused = false, id }: SavestatePreviewProps) {
  const isStill = size === "still";
  const [ref, aspect] = useAspect();
  const [isHeld, setIsHeld] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [showsHitboxes, toggleHitboxes] = useSavedToggle("preview.showHitboxes");
  const [showsInputs, toggleInputs] = useSavedToggle("preview.showInputs");
  const hasInputs = Boolean(scene.frames[0].inputs);
  const [isRhythmOn, toggleRhythm] = useSavedToggle("preview.rhythm");
  const hasRhythm = !isStill && isRhythmOn && hasInputs;
  const [part, setPart] = useState<Part | null>(() => (hasRhythm ? savedPart(id) : null));
  const isStopped = isPaused || isHeld || isScrubbing;
  const [at, seek, clock] = useLoop(scene.frames.length, isStopped, part, isStill ? STILL_HOLD_START_MS : undefined);
  const rhythm = useRhythm(isStill ? undefined : id, scene);
  useClicks(rhythm.notes, clock, hasRhythm && !isStopped);
  const frame = scene.frames[at];
  const clear = Math.min(0.55, (showsInputs && hasInputs ? CONTROLLERS_COVER : 0) + (hasRhythm ? RHYTHM_COVER : 0));
  const camera = useMemo(() => (isStill ? easedFromStill(scene.frames, aspect) : cameraFor(scene.frames, aspect, clear)), [scene, aspect, isStill, clear]);
  const stage = STAGES[scene.stage];
  const isLoop = scene.frames.length > 1;

  // Above would cover the rhythm rows.
  const tipSide = hasRhythm ? "bottom" : "top";

  const step = (by: 1 | -1) => {
    setIsHeld(true);
    seek(at + by);
  };
  const { start: startStepping, stop: stopStepping } = useHoldToRepeat(step);
  const skip = (by: 1 | -1) => seek(at + by * FPS);
  const { start: startSkipping, stop: stopSkipping } = useHoldToRepeat(skip, everySkip);
  const canPlay = !isStill && isLoop;
  useHotkeys({
    ...(canPlay && {
      playPause: { down: () => setIsHeld((held) => !held) },
      frameBack: { down: () => startStepping(-1), up: stopStepping },
      frameForward: { down: () => startStepping(1), up: stopStepping },
      secondBack: { down: () => startSkipping(-1), up: stopSkipping },
      secondForward: { down: () => startSkipping(1), up: stopSkipping },
    }),
    ...(!isStill && { hitboxes: { down: toggleHitboxes } }),
    ...(!isStill && hasInputs && { inputs: { down: toggleInputs }, rhythm: { down: toggleRhythm } }),
    ...(!hasRhythm && part && { wholeClip: { down: () => setPart(null) } }),
  });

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
          {!isStill &&
            showsHitboxes &&
            frame.sprites.flatMap((s, i) =>
              (s.hitboxes ?? []).map(([x, y, r], k) => (
                <circle key={`${i}-${k}`} data-testid="hitbox" cx={x} cy={y} r={r} fill={HITBOX} fillOpacity={0.4} stroke={HITBOX} strokeWidth={0.5} />
              )),
            )}
          {frame.items?.map((it, i) => <circle key={i} cx={it.x} cy={it.y} r={1.6} fill="#ffe28a" />)}
        </g>
      </svg>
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
      {!isStill && showsInputs && frame.inputs && (
        <Box sx={{ position: "absolute", left: 12, right: 12, bottom: hasRhythm ? 60 + RHYTHM_COVERS : 60, display: "flex", justifyContent: "space-between", pointerEvents: "none" }}>
          {frame.inputs.map((input, i) => (
            <Box key={i} sx={{ ...ON_STAGE, height: "auto", visibility: input ? "visible" : "hidden" }}>
              {input && <Controller input={input} label={i ? "Their controller" : "Your controller"} />}
            </Box>
          ))}
        </Box>
      )}
      {hasRhythm && (
        <Box sx={{ position: "absolute", left: 12, right: 12, bottom: 60 }}>
          <RhythmRows
            notes={rhythm.notes}
            edits={rhythm.edits}
            onChange={(edits) => rhythm.change(edits, part)}
            at={at}
            count={scene.frames.length}
            part={part}
            onPart={setPart}
            onShow={(frame) => isStopped && seek(frame)}
          />
        </Box>
      )}
      {!isStill && (
        <Box sx={{ position: "absolute", left: 12, right: 12, bottom: 12, display: "flex", alignItems: "center", gap: "8px", pointerEvents: "none", "& button, & [role=slider]": { pointerEvents: "auto" } }}>
          <Percent ckind={scene.hmn} costume={scene.hmnCostume} value={frame.percents[0]} color={PINK_TEXT} />
          {isLoop && (
            <>
              <StageButton tipSide={tipSide} label="Back one frame" hotkey="frameBack" note="Hold to keep going" track="Back one frame" onStep={() => step(-1)} onHold={() => startStepping(-1)}>
                <ChevronLeftIcon />
              </StageButton>
              <StageButton tipSide={tipSide} label="Forward one frame" hotkey="frameForward" note="Hold to keep going" track="Forward one frame" onStep={() => step(1)} onHold={() => startStepping(1)}>
                <ChevronRightIcon />
              </StageButton>
              <Box sx={{ flex: 1, minWidth: 0, display: "flex", px: "8px" }}>
                <Tip
                  placement={tipSide}
                  isHidden={isScrubbing}
                  lines={[
                    { label: isHeld ? "Play" : "Pause", hotkeys: ["playPause"] },
                    { label: "Back or forward 1 second", hotkeys: ["secondBack", "secondForward"] },
                    part ? { label: "Loop the whole clip", hotkeys: ["wholeClip"] } : { label: "Loop a part", hotkeys: ["selectPart"] },
                  ]}
                >
                  <Box sx={{ flex: 1, minWidth: 0, display: "flex", pointerEvents: "auto" }}>
                    <Scrubber at={at} count={scene.frames.length} part={part} onSeek={seek} onPart={setPart} onHold={setIsScrubbing} />
                  </Box>
                </Tip>
              </Box>
            </>
          )}
          {!isLoop && <Box sx={{ flex: 1 }} />}
          <StageButton tipSide={tipSide} label="Show hitboxes" does={showsHitboxes ? "Hide hitboxes" : "Show hitboxes"} hotkey="hitboxes" note="Projectiles aren't included" track="Toggle hitboxes" isOn={showsHitboxes} onClick={toggleHitboxes}>
            <HitboxIcon />
          </StageButton>
          <StageButton
            tipSide={tipSide}
            label="Show controller inputs"
            does={!hasInputs ? "No controller inputs recorded in this one" : showsInputs ? "Hide controller inputs" : "Show controller inputs"}
            hotkey="inputs"
            track="Toggle controller inputs"
            isOn={showsInputs && hasInputs}
            isUnavailable={!hasInputs}
            onClick={toggleInputs}
          >
            <SportsEsportsOutlinedIcon sx={{ fontSize: 24 }} />
          </StageButton>
          <StageButton
            tipSide={tipSide}
            label="Rhythm"
            does={!hasInputs ? "No controller inputs recorded in this one" : isRhythmOn ? "Stop the rhythm" : "Hear your inputs as a rhythm"}
            hotkey="rhythm"
            note={hasInputs ? "Moving inputs changes the rhythm, not the scenario" : undefined}
            track="Toggle rhythm"
            isOn={hasRhythm}
            isUnavailable={!hasInputs}
            onClick={toggleRhythm}
          >
            <MetronomeIcon />
          </StageButton>
          <Percent ckind={scene.cpu} costume={scene.cpuCostume} value={frame.percents[1]} color={THEM} />
        </Box>
      )}
      {isLoop && isStill && (
        <Box sx={{ position: "absolute", left: 6, right: 6, bottom: 6 }}>
          <Progress done={(at + 1) / scene.frames.length} />
        </Box>
      )}
    </Box>
  );
}

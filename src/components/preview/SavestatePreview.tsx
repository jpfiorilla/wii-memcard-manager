import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Box, ButtonBase } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import PauseIcon from "@mui/icons-material/Pause";
import SportsEsportsOutlinedIcon from "@mui/icons-material/SportsEsportsOutlined";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import type { Scene, SceneFrame } from "@/vite-env";
import { PINK, PINK_TEXT, SIZE } from "@/theme/tokens";
import { Tip } from "@/components/controls/Tip";
import { useHotkeys } from "@/hotkeys";
import { Controller } from "./Controller";
import { ScenePicture, HITBOX, THEM } from "./ScenePicture";
import { cameraFor, coveredBy } from "./camera";
import { FrameDataButton } from "./FrameDataButton";
import { FrameLanes, FrameStrip } from "./FrameDataView";
import { percentShake } from "./frameCount";
import { ON_STAGE, StageButton } from "./StageButton";
import { STAGES } from "./stages";
import { KEEPS_AWAKE, useAwake } from "./useAwake";
import type { Part } from "./part";
import { useHoldToRepeat } from "./useHoldToRepeat";
import { FPS, useLoop } from "./useLoop";
import { SHOWS_FRAME_DATA, SHOWS_HITBOXES, SHOWS_INPUTS, useFrameDataMode, useSavedToggle } from "./useSavedToggle";

/** Shape until the container has been measured. */
const DEFAULT_ASPECT = 440 / 260;
/** A still starts moving as soon as you point at it; its first moment was already on screen. */
const STILL_HOLD_START_MS = 100;
/** Frames a still takes to ease from its own framing into the clip's, so it doesn't jump. */
const STILL_EASE = 20;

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

/** How far through the clip it is. */
function Progress({ done }: { done: number }) {
  return (
    <Box sx={{ width: "100%", height: 3, borderRadius: 2, overflow: "hidden", bgcolor: "rgba(255, 255, 255, 0.18)" }}>
      <Box sx={{ height: "100%", borderRadius: 2, bgcolor: "text.secondary" }} style={{ width: `${done * 100}%` }} />
    </Box>
  );
}

/** The timeline: click or drag to go anywhere in the clip, which waits while you hold it. */
function Scrubber({ at, count, part, onSeek, onHold }: { at: number; count: number; part: Part | null; onSeek: (frame: number) => void; onHold: (isHolding: boolean) => void }) {
  const seekTo = (e: React.PointerEvent<HTMLElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    onSeek(Math.round(((e.clientX - left) / width) * (count - 1)));
  };
  const release = () => onHold(false);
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
        onHold(true);
        seekTo(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && seekTo(e)}
      onLostPointerCapture={release}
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
          sx={{ position: "absolute", height: 15, minWidth: 4, borderRadius: "3px", bgcolor: "rgba(255, 61, 154, 0.28)", boxShadow: `inset 0 0 0 1px ${PINK}`, pointerEvents: "none" }}
          style={{ left: `${(part.from / (count - 1)) * 100}%`, width: `${((part.to - 1 - part.from) / (count - 1)) * 100}%` }}
        />
      )}
      <Box
        className="knob"
        sx={{ position: "absolute", width: 14, height: 14, ml: "-7px", borderRadius: "50%", bgcolor: "text.primary", opacity: 0, transition: "opacity 120ms" }}
        style={{ left: `${(at / (count - 1)) * 100}%` }}
      />
    </Box>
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

/** Room for three digits whatever it shows, so nothing beside it moves. With the button next to it, as wide as a Controller. */
const PERCENT_WIDTH = 120;

type PercentProps = { ckind: number; costume: number; value: number; color: string; shake: [x: number, y: number] };

function Percent({ ckind, costume, value, color, shake }: PercentProps) {
  return (
    <Box
      data-testid="percent"
      sx={{ ...ON_STAGE, flex: "none", width: PERCENT_WIDTH, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", color, fontSize: SIZE.big, lineHeight: 1, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
    >
      <CharacterIcon ckind={ckind} costume={costume} size={26} />
      <span style={{ transform: `translate(${shake[0]}px, ${shake[1]}px)` }}>{value}%</span>
    </Box>
  );
}

type SavestatePreviewProps = {
  scene: Scene;
  /** "still" is a list thumbnail: no percents, and nothing to click. */
  size: "still" | "large";
  /** Holds it from outside, on top of the pause you get by clicking a large one. */
  isPaused?: boolean;
  /** Somewhere to go from outside: one frame waits there, a part goes round until they do something else. */
  goTo?: Part | null;
  /** They went somewhere else in it themselves. */
  onLeave?: () => void;
  /** Kept at the frame on screen, for whoever needs to know. */
  frameRef?: RefObject<number>;
};

/** A click leaves nothing focused, so the next hotkey doesn't light up the button and keep it from fading. */
const unfocus = (e: React.MouseEvent) => {
  e.preventDefault();
  (document.activeElement as HTMLElement | null)?.blur();
};

/** The buttons only show for the pointer, the keyboard or an open menu. Without them, the timeline runs from percent to percent. */
const FADES = {
  "& .controls": { flex: "none", transition: "opacity 200ms" },
  "& .timeline": { transition: "margin 200ms" },
  "&:not(.awake):not(:has(:focus-visible, [aria-expanded=true]))": {
    "& .controls": { opacity: 0 },
    // As wide as the buttons on that side, and the gap beside them.
    "& .timeline": { zIndex: 1, ml: "-96px", mr: "-144px" },
  },
};

/**
 * The savestate's stage and characters, filling its container: a loop when its movement is known,
 * otherwise its first moment. Give it a `key` per savestate so each one starts from the beginning.
 */
export function SavestatePreview({ scene, size, isPaused = false, goTo = null, onLeave, frameRef }: SavestatePreviewProps) {
  const isStill = size === "still";
  const [ref, aspect] = useAspect();
  const [isHeld, setIsHeld] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [showsHitboxes, toggleHitboxes] = useSavedToggle(SHOWS_HITBOXES);
  const [showsInputs, toggleInputs] = useSavedToggle(SHOWS_INPUTS);
  const [showsFrameData, toggleFrameData] = useSavedToggle(SHOWS_FRAME_DATA);
  const [frameDataMode, setFrameDataMode] = useFrameDataMode();
  const { isAwake, awakeProps } = useAwake();
  const hasInputs = Boolean(scene.frames[0].inputs);
  const { states } = scene;
  const part = goTo && goTo.to - goTo.from > 1 ? goTo : null;
  const [at, jump] = useLoop(scene.frames.length, isPaused || isHeld || isScrubbing, part, isStill ? STILL_HOLD_START_MS : undefined);
  /** On their own, so it's no longer where they were sent. */
  const seek = (to: number) => {
    onLeave?.();
    jump(to);
  };
  useEffect(() => {
    if (frameRef) frameRef.current = at;
  }, [frameRef, at]);
  const [sentTo, setSentTo] = useState<Part | null>(null);
  if (goTo !== sentTo) {
    setSentTo(goTo);
    if (goTo) setIsHeld(!part);
  }
  useEffect(() => {
    if (goTo && goTo.to - goTo.from === 1) jumpRef.current(goTo.from);
  }, [goTo]);
  const jumpRef = useRef(jump);
  useEffect(() => {
    jumpRef.current = jump;
  });
  const frame = scene.frames[at];
  const frameData = !isStill && showsFrameData && states ? frameDataMode : null;
  const clear = coveredBy(showsInputs && hasInputs, frameData);
  const camera = useMemo(() => (isStill ? easedFromStill(scene.frames, aspect) : cameraFor(scene.frames, aspect, clear)), [scene, aspect, isStill, clear]);
  const stage = STAGES[scene.stage];
  const isLoop = scene.frames.length > 1;

  const playPause = () => {
    // Carrying on from the frame they were sent to is leaving it; stopping partway through a part isn't.
    if (!part) onLeave?.();
    setIsHeld((held) => !held);
  };
  const step = (by: 1 | -1) => {
    setIsHeld(true);
    seek(at + by);
  };
  const { start: startStepping, stop: stopStepping } = useHoldToRepeat(step);
  const skip = (by: 1 | -1) => seek(at + by * FPS);
  const { start: startSkipping, stop: stopSkipping } = useHoldToRepeat(skip, everySkip);
  const pickFrameData = (mode: typeof frameDataMode) => {
    setFrameDataMode(mode);
    if (!showsFrameData) toggleFrameData();
  };
  const canPlay = !isStill && isLoop;
  useHotkeys({
    ...(canPlay && {
      playPause: { down: playPause },
      frameBack: { down: () => startStepping(-1), up: stopStepping },
      frameForward: { down: () => startStepping(1), up: stopStepping },
      secondBack: { down: () => startSkipping(-1), up: stopSkipping },
      secondForward: { down: () => startSkipping(1), up: stopSkipping },
    }),
    ...(!isStill && { hitboxes: { down: toggleHitboxes } }),
    ...(!isStill && hasInputs && { inputs: { down: toggleInputs } }),
    ...(!isStill && states && { frameData: { down: toggleFrameData }, frameDataMode: { down: () => pickFrameData(frameDataMode === "move" ? "clip" : "move") } }),
  });

  return (
    <Box ref={ref} data-testid={`savestate-preview-${size}`} data-frames={scene.frames.length} data-frame={at} {...(!isStill && awakeProps)} sx={{ position: "absolute", inset: 0, bgcolor: stage?.colors.sky }}>
      <ScenePicture scene={scene} at={at} camera={camera[at]} showsHitboxes={!isStill && showsHitboxes} />
      {isLoop && !isStill && (
        <ButtonBase
          disableRipple
          aria-label={isHeld ? "Play" : "Pause"}
          data-track="Pause or play preview"
          onClick={playPause}
          sx={{ position: "absolute", inset: 0, borderRadius: "13px", "&.Mui-focusVisible": { outline: "2px solid #7dd3fc", outlineOffset: "-2px" } }}
        >
          {isHeld && (
            <Box data-testid="paused" sx={{ ...ON_STAGE, position: "absolute", top: 12, right: 12, width: 40, display: "grid", placeItems: "center" }}>
              <PauseIcon sx={{ fontSize: 24 }} />
            </Box>
          )}
        </ButtonBase>
      )}
      {!isStill && (
        <Box sx={{ position: "absolute", left: 12, right: 12, bottom: 60, display: "flex", flexDirection: "column", gap: "8px", pointerEvents: "none" }}>
          {showsInputs && frame.inputs && (
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
              {frame.inputs.map((input, i) => (
                <Box key={i} sx={{ ...ON_STAGE, height: "auto", visibility: input ? "visible" : "hidden" }}>
                  {input && <Controller input={input} label={i ? "Their controller" : "Your controller"} />}
                </Box>
              ))}
            </Box>
          )}
          {states && frameData === "move" && (
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
              <FrameStrip states={states[0]} at={at} color={PINK} label="You" />
              <FrameStrip states={states[1]} at={at} color={THEM} label="Them" />
            </Box>
          )}
          {states && frameData === "clip" && <FrameLanes states={states} at={at} count={scene.frames.length} />}
        </Box>
      )}
      {!isStill && (
        <Box
          {...KEEPS_AWAKE}
          onMouseDown={unfocus}
          className={isAwake || isScrubbing ? "awake" : undefined}
          sx={{ position: "absolute", left: 12, right: 12, bottom: 12, display: "flex", alignItems: "center", gap: "8px", pointerEvents: "none", "& button, & [role=slider]": { pointerEvents: "auto" }, ...FADES }}
        >
          <Percent ckind={scene.hmn} costume={scene.hmnCostume} value={frame.percents[0]} color={PINK_TEXT} shake={percentShake(scene.frames, at, 0)} />
          {isLoop && (
            <>
              <Box className="controls" sx={{ display: "flex", gap: "8px" }}>
                <StageButton label="Frame back" hotkey="frameBack" note="Hold to keep going" track="Back one frame" onStep={() => step(-1)} onHold={() => startStepping(-1)}>
                  <ChevronLeftIcon />
                </StageButton>
                <StageButton label="Frame advance" hotkey="frameForward" note="Hold to keep going" track="Forward one frame" onStep={() => step(1)} onHold={() => startStepping(1)}>
                  <ChevronRightIcon />
                </StageButton>
              </Box>
              <Box className="timeline" sx={{ flex: 1, minWidth: 0, display: "flex", px: "8px" }}>
                <Tip
                  placement="top"
                  isHidden={isScrubbing}
                  lines={[
                    { label: isHeld ? "Play" : "Pause", hotkeys: ["playPause"] },
                    { label: "Back or forward 1 second", hotkeys: ["secondBack", "secondForward"] },
                  ]}
                >
                  <Box sx={{ flex: 1, minWidth: 0, display: "flex", pointerEvents: "auto" }}>
                    <Scrubber at={at} count={scene.frames.length} part={part} onSeek={seek} onHold={setIsScrubbing} />
                  </Box>
                </Tip>
              </Box>
            </>
          )}
          {!isLoop && <Box sx={{ flex: 1 }} />}
          <Box className="controls" sx={{ display: "flex", gap: "8px" }}>
            <StageButton label="Show hitboxes" does={showsHitboxes ? "Hide hitboxes" : "Show hitboxes"} hotkey="hitboxes" note="Projectiles aren't included" track="Toggle hitboxes" isOn={showsHitboxes} onClick={toggleHitboxes}>
              <HitboxIcon />
            </StageButton>
            <StageButton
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
            <FrameDataButton mode={frameDataMode} isOn={showsFrameData} isUnavailable={!states} onToggle={toggleFrameData} onPick={pickFrameData} />
          </Box>
          <Percent ckind={scene.cpu} costume={scene.cpuCostume} value={frame.percents[1]} color={THEM} shake={percentShake(scene.frames, at, 1)} />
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

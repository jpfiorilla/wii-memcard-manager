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
import { HITBOX, THEM } from "./colors";
import { ScenePicture } from "./ScenePicture";
import { cameraFor, coveredBy } from "./camera";
import { Marks, USUAL_WIDTH } from "./StageMarks";
import { cameraWith, roomyCamera, drawingsFor, type Mark } from "./marks";
import { FrameDataButton } from "./FrameDataButton";
import { FrameLanes, FrameStrip } from "./FrameDataView";
import { percentShake } from "./frameCount";
import { ON_STAGE, StageButton } from "./StageButton";
import { STAGES } from "./stages";
import { aheadAt, roomFor } from "./hitstun";
import { WhereTo, WhereToLabels } from "./HitstunMarks";
import { useEasedCamera } from "./useEasedCamera";
import { KEEPS_AWAKE, useAwake } from "./useAwake";
import { partBetween, type Part } from "./part";
import { RHYTHM_HEIGHT, RhythmRows } from "./RhythmRows";
import type { PlayerState } from "@/lastState";
import { useHoldToRepeat } from "./useHoldToRepeat";
import { useInputSounds } from "./useInputSounds";
import { FPS, useLoop } from "./useLoop";
import { savedPart, useRhythm } from "./useRhythm";
import { SHOWS_FRAME_DATA, SHOWS_HITBOXES, SHOWS_INPUTS, useFrameDataMode, useSavedToggle } from "./useSavedToggle";

/** Shape until the container has been measured. */
const DEFAULT_ASPECT = 440 / 260;
/** A still starts moving as soon as you point at it; its first moment was already on screen. */
const STILL_HOLD_START_MS = 100;
/** Slow enough to follow what's being drawn, and time to take in where it ends up. */
const POINTING = { speed: 0.5, gapMs: 1500 };
/** Frames a still takes to ease from its own framing into the clip's, so it doesn't jump. */
const STILL_EASE = 20;

/** How much of the picture's height the rhythm rows cover, on top of the controllers. */
const RHYTHM_COVER = 0.24;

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

/** How far an arrow key goes, and how often while it's held. */
const SKIP_SECONDS = 3;
const everySkip = () => 500;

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

type PercentProps = { ckind: number; costume: number; value: number; color: string; shake: [x: number, y: number] };

function Percent({ ckind, costume, value, color, shake }: PercentProps) {
  return (
    <Box
      data-testid="percent"
      sx={{ ...ON_STAGE, flex: "none", width: PERCENT_WIDTH, "@container (max-width: 640px)": { width: 92 }, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", color, fontSize: SIZE.big, lineHeight: 1, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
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
  /** The save's own id, to keep its rhythm. */
  id?: string;
  /** Somewhere to go from outside: one frame waits there, a part goes round until they do something else. */
  goTo?: Part | null;
  /** What an answer is pointing at there. */
  mark?: Mark | null;
  /** They went somewhere else in it themselves. */
  onLeave?: () => void;
  /** Kept at the frame on screen, for whoever needs to know. */
  frameRef?: RefObject<number>;
  /** Kept at whether it's paused. */
  heldRef?: RefObject<boolean>;
  /** How it was when the app was last open: it starts from there. */
  resume?: PlayerState | null;
  /** The part that's picked on the timeline, or null for the whole clip. */
  onPart?: (part: Part | null) => void;
};

/** A click leaves nothing focused, so the next hotkey doesn't light up the button and keep it from fading. */
const unfocus = (e: React.MouseEvent) => {
  e.preventDefault();
  (document.activeElement as HTMLElement | null)?.blur();
};

/** Too narrow for every button and a timeline worth dragging, so the two with the simplest hotkeys go. */
const NARROW = "@container (max-width: 640px)";

/** The buttons only show for the pointer, the keyboard or an open menu. Without them, the timeline runs from percent to percent. */
const FADES = {
  "& .controls": { flex: "none", transition: "opacity 200ms" },
  "& .timeline": { transition: "margin 200ms" },
  "&:not(.awake):not(:has(:focus-visible, [aria-expanded=true]))": {
    "& .controls": { opacity: 0 },
    // As wide as the buttons on that side, and the gap beside them.
    "& .timeline": { zIndex: 1, ml: "-96px", mr: "-192px", [NARROW]: { ml: 0 } },
  },
  [NARROW]: { "& .frame-buttons": { display: "none" } },
};

/** How much of the picture's height the rhythm rows take, with the gap above them. */
const RHYTHM_COVERS = RHYTHM_HEIGHT + 8;

/**
 * The savestate's stage and characters, filling its container: a loop when its movement is known,
 * otherwise its first moment. Give it a `key` per savestate so each one starts from the beginning.
 */
export function SavestatePreview({ scene, size, id, goTo = null, mark = null, onLeave, frameRef, heldRef, resume = null, onPart }: SavestatePreviewProps) {
  const isStill = size === "still";
  const [ref, aspect] = useAspect();
  const [isHeld, setIsHeld] = useState(resume?.isHeld ?? false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [showsHitboxes, toggleHitboxes] = useSavedToggle(SHOWS_HITBOXES);
  const [showsInputs, toggleInputs] = useSavedToggle(SHOWS_INPUTS);
  const [showsFrameData, toggleFrameData] = useSavedToggle(SHOWS_FRAME_DATA);
  const [frameDataMode, setFrameDataMode] = useFrameDataMode();
  const { isAwake, awakeProps } = useAwake();
  const hasInputs = Boolean(scene.frames[0].inputs);
  const { states } = scene;
  const [isRhythmOn, toggleRhythm] = useSavedToggle("preview.rhythm");
  const hasRhythm = !isStill && isRhythmOn && hasInputs;
  const [part, setPartOnly] = useState<Part | null>(() => (resume ? resume.part : hasRhythm ? savedPart(id) : null));
  const isStopped = isHeld || isScrubbing;
  const [at, jump, clock] = useLoop(scene.frames.length, isStopped, part, isStill ? { holdStartMs: STILL_HOLD_START_MS } : mark ? POINTING : undefined, resume?.frame);
  /** On their own, so it's no longer where they were sent. */
  const setPart = (next: Part | null) => {
    onLeave?.();
    setPartOnly(next);
  };
  const seek = (to: number) => {
    if (!goTo) return jump(to);
    setPart(null);
    return jump(to, true);
  };
  useEffect(() => {
    if (frameRef) frameRef.current = at;
    if (heldRef) heldRef.current = isHeld;
  }, [frameRef, heldRef, at, isHeld]);
  useEffect(() => {
    onPart?.(part);
    return () => onPart?.(null);
  }, [onPart, part]);
  // Already there, when it starts where it was.
  const [sentTo, setSentTo] = useState<Part | null>(resume ? goTo : null);
  if (goTo !== sentTo) {
    setSentTo(goTo);
    if (goTo) {
      const isRange = goTo.to - goTo.from > 1;
      setIsHeld(!isRange);
      setPartOnly(isRange ? goTo : null);
    }
    // Done pointing, so it isn't going round for a reason anymore.
    else if (part !== null && part === sentTo) setPartOnly(null);
  }
  const resumed = useRef(resume ? goTo : null);
  const jumpRef = useRef(jump);
  useEffect(() => {
    jumpRef.current = jump;
  });
  useEffect(() => {
    if (goTo && goTo !== resumed.current && goTo.to - goTo.from === 1) jumpRef.current(goTo.from, true);
  }, [goTo]);
  const rhythm = useRhythm(isStill ? undefined : id, scene);
  // The stick is half of all inputs and drowns out the presses, so it's silent until it's wanted.
  const [hearsStick, toggleStick] = useSavedToggle("rhythm.hearsStick");
  const [mutesPresses, togglePresses] = useSavedToggle("rhythm.mutesPresses");
  const isMuted = { stick: !hearsStick, press: mutesPresses };
  const playFrame = useInputSounds(rhythm.notes.filter((n) => !isMuted[n.row]), clock, hasRhythm && !isStopped);
  const frame = scene.frames[at];
  const frameData = !isStill && showsFrameData && states ? frameDataMode : null;
  const clear = Math.min(0.55, coveredBy(showsInputs && hasInputs, frameData) + (hasRhythm ? RHYTHM_COVER : 0));
  const camera = useMemo(() => (isStill ? easedFromStill(scene.frames, aspect) : cameraFor(scene.frames, aspect, clear)), [scene, aspect, isStill, clear]);
  const drawings = useMemo(() => (mark ? drawingsFor(scene, mark, at) : []), [scene, mark, at]);
  /** Makes room for all of it from the start, so the camera doesn't chase it. */
  const whole = useMemo(() => (mark ? drawingsFor(scene, mark) : []), [scene, mark]);
  /** Only stopped on a frame. While it plays it would give away what's next, and there's no time to read it. */
  const ahead = useMemo(() => (!isStill && isHeld && !isScrubbing && !mark ? aheadAt(scene, at) : []), [scene, at, isStill, isHeld, isScrubbing, mark]);
  const wide = ahead.length ? roomyCamera(camera[at], roomFor(ahead)) : null;
  const view = useEasedCamera(cameraWith(camera[at], [...whole, ...drawings]), wide);
  const scale = Math.max(1, Number(view.split(" ")[2]) / USUAL_WIDTH);
  const stage = STAGES[scene.stage];
  const isLoop = scene.frames.length > 1;
  // Whenever they're finding or talking about a frame. Otherwise the picture stays clean.
  const showsFrame = isHeld || isScrubbing || isAwake || part !== null;

  // Above would cover the rhythm rows.
  const tipSide = hasRhythm ? "bottom" : "top";

  const playPause = () => {
    // Carrying on from the frame they were sent to is leaving it; stopping partway through a part isn't.
    if (!part) onLeave?.();
    setIsHeld((held) => !held);
  };
  const step = (by: 1 | -1) => {
    setIsHeld(true);
    // What's drawn stays, so they can watch themselves come up to it.
    const next = mark ? jump(at + by, true) : seek(at + by);
    if (hasRhythm && next !== at) playFrame(next);
  };
  const { start: startStepping, stop: stopStepping } = useHoldToRepeat(step);
  const skip = (by: 1 | -1) => seek(at + by * SKIP_SECONDS * FPS);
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
      skipBack: { down: () => startSkipping(-1), up: stopSkipping },
      skipForward: { down: () => startSkipping(1), up: stopSkipping },
    }),
    ...(!isStill && { hitboxes: { down: toggleHitboxes } }),
    ...(!isStill && hasInputs && { inputs: { down: toggleInputs }, rhythm: { down: toggleRhythm } }),
    ...(!hasRhythm && part && { wholeClip: { down: () => setPart(null) } }),
    ...(!isStill && states && { frameData: { down: toggleFrameData }, frameDataMode: { down: () => pickFrameData(frameDataMode === "move" ? "clip" : "move") } }),
  });

  return (
    <Box ref={ref} data-testid={`savestate-preview-${size}`} data-frames={scene.frames.length} data-frame={at} {...(!isStill && awakeProps)} sx={{ position: "absolute", inset: 0, containerType: "inline-size", bgcolor: stage?.colors.sky }}>
      <ScenePicture scene={scene} at={at} camera={view} showsHitboxes={!isStill && (showsHitboxes || mark?.does === "move")} behind={ahead.length > 0 && <WhereTo scene={scene} ahead={ahead} scale={scale} />}>
        {ahead.length > 0 && <WhereToLabels scene={scene} at={at} ahead={ahead} scale={scale} />}
        {drawings.length > 0 && <Marks scene={scene} drawings={drawings} camera={view} />}
      </ScenePicture>
      {isLoop && !isStill && (
        <ButtonBase
          disableRipple
          aria-label={isHeld ? "Play" : "Pause"}
          data-track="Pause or play preview"
          onClick={playPause}
          sx={{ position: "absolute", inset: 0, borderRadius: "13px", "&.Mui-focusVisible": { outline: "2px solid #7dd3fc", outlineOffset: "-2px" } }}
        >
          <Box
            data-testid="frame-number"
            sx={{ ...ON_STAGE, position: "absolute", top: 12, right: 12, px: "12px", display: "flex", alignItems: "center", gap: "8px", fontSize: SIZE.title, lineHeight: 1, fontWeight: 700, fontVariantNumeric: "tabular-nums", transition: "opacity 200ms", opacity: showsFrame ? 1 : 0 }}
          >
            {isHeld && <PauseIcon data-testid="paused" sx={{ fontSize: 24, ml: "-4px" }} />}
            {/* As wide as the last one, so it doesn't shift while it counts. */}
            <Box component="span" sx={{ minWidth: `${String(scene.frames.length).length}ch`, textAlign: "right" }}>
              {at + 1}
            </Box>
            <Box component="span" sx={{ fontSize: SIZE.body, fontWeight: 500, color: "text.secondary" }}>/ {scene.frames.length}</Box>
          </Box>
        </ButtonBase>
      )}
      {!isStill && (
        <Box sx={{ position: "absolute", left: 12, right: 12, bottom: hasRhythm ? 60 + RHYTHM_COVERS : 60, display: "flex", flexDirection: "column", gap: "8px", pointerEvents: "none" }}>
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
            isMuted={isMuted}
            onMute={(row) => (row === "stick" ? toggleStick() : togglePresses())}
            onShow={(frame) => isStopped && seek(frame)}
          />
        </Box>
      )}
      {!isStill && (
        <Box
          {...KEEPS_AWAKE}
          onMouseDown={unfocus}
          className={isAwake || isScrubbing ? "awake" : undefined}
          sx={{ position: "absolute", left: 12, right: 12, bottom: 12, containerType: "inline-size", display: "flex", alignItems: "center", gap: "8px", pointerEvents: "none", "& button, & [role=slider]": { pointerEvents: "auto" }, ...FADES }}
        >
          <Percent ckind={scene.hmn} costume={scene.hmnCostume} value={frame.percents[0]} color={PINK_TEXT} shake={percentShake(scene.frames, at, 0)} />
          {isLoop && (
            <>
              <Box className="controls frame-buttons" sx={{ display: "flex", gap: "8px" }}>
                <StageButton tipSide={tipSide} label="Frame back" hotkey="frameBack" note="Hold to keep going" track="Back one frame" onStep={() => step(-1)} onHold={() => startStepping(-1)}>
                  <ChevronLeftIcon />
                </StageButton>
                <StageButton tipSide={tipSide} label="Frame advance" hotkey="frameForward" note="Hold to keep going" track="Forward one frame" onStep={() => step(1)} onHold={() => startStepping(1)}>
                  <ChevronRightIcon />
                </StageButton>
              </Box>
              <Box className="timeline" sx={{ flex: 1, minWidth: 0, display: "flex", px: "8px" }}>
                <Tip
                  placement={tipSide}
                  isHidden={isScrubbing}
                  lines={[
                    { label: isHeld ? "Play" : "Pause", hotkeys: ["playPause"] },
                    { label: `Back or forward ${SKIP_SECONDS} seconds`, hotkeys: ["skipBack", "skipForward"] },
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
          <Box className="controls" sx={{ display: "flex", gap: "8px" }}>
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

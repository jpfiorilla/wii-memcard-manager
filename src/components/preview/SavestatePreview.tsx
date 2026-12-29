import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Box, ButtonBase } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import PauseIcon from "@mui/icons-material/Pause";
import SportsEsportsOutlinedIcon from "@mui/icons-material/SportsEsportsOutlined";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import type { GameOf, Scene, SceneFrame } from "@/vite-env";
import { PINK, PINK_TEXT, SIZE } from "@/theme/tokens";
import { Tip } from "@/components/controls/Tip";
import { useHotkeys } from "@/hotkeys";
import { Controller } from "./Controller";
import { HITBOX, HITSTUN, THEM } from "./colors";
import { ScenePicture } from "./ScenePicture";
import { cameraFor, camerasWithRoom, coveredBy } from "./camera";
import { Marks, USUAL_WIDTH } from "./StageMarks";
import { cameraWith, roomyCamera, drawingsFor, drawingsForGhost, type Mark } from "./marks";
import type { Ghost } from "./tries";
import { FrameDataButton } from "./FrameDataButton";
import { FrameLanes, FrameStrip } from "./FrameDataView";
import { percentShake } from "./frameCount";
import { ON_STAGE, StageButton } from "./StageButton";
import { STAGES } from "./stages";
import { aheadAt, roomFor, roomWhilePlaying, sentAt } from "./hitstun";
import { DiStickMark } from "./DiStickMark";
import { diSticks } from "./diStick";
import { WhereTo } from "./HitstunMarks";
import { driftsAt } from "./drift";
import { floatsAt } from "./float";
import { risesAt } from "./rises";
import { FadingDrifts } from "./FadingDrifts";
import { useEasedCamera } from "./useEasedCamera";
import { useAspect } from "./useAspect";
import { KEEPS_AWAKE, useAwake } from "./useAwake";
import { RHYTHM_HEIGHT, RhythmRows } from "./RhythmRows";
import { lCancelTags } from "./lCancel";
import { LCancelMark } from "./LCancelMark";
import { MOVE_SIZE, PLUS_SIZE, plusTag } from "./plusMinus";
import { PunishMarks } from "./PunishMarks";
import { StockMarks, StocksNow, stocksAt } from "./StockMarks";
import { clock } from "./clock";
import { missedIn } from "./punishes";
import { StageText } from "./StageText";
import { partBetween, type Part } from "./part";
import type { PlayerState } from "@/lastState";
import { useHoldToRepeat } from "./useHoldToRepeat";
import { useInputSounds } from "./useInputSounds";
import { FPS, useLoop } from "./useLoop";
import { savedPart, useRhythm } from "./useRhythm";
import { useScrub, type ScrubProps } from "./useScrub";
import { SHOWS_FRAME_DATA, SHOWS_HITBOXES, SHOWS_INPUTS, SHOWS_PLUS, useDiMode, useDriftMode, useFrameDataMode, useSavedToggle } from "./useSavedToggle";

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

/** How far the arrows go, and J and L on either side of K. Then how often while one is held. */
const SKIP_SECONDS = 2;
const FAR_SKIP_SECONDS = 4;
const everySkip = () => 500;

/** How far through the clip it is. */
function Progress({ done }: { done: number }) {
  return (
    <Box sx={{ width: "100%", height: 3, borderRadius: 2, overflow: "hidden", bgcolor: "rgba(255, 255, 255, 0.18)" }}>
      <Box sx={{ height: "100%", borderRadius: 2, bgcolor: "text.secondary" }} style={{ width: `${done * 100}%` }} />
    </Box>
  );
}

/** What it goes by at the ends while trimming. */
const GRIP = { content: '""', position: "absolute", top: "50%", width: 2, height: 10, mt: "-5px", borderRadius: 1, bgcolor: "#0b0716" };

/** The timeline: click or drag to go anywhere in the clip. */
function Scrubber({ at, count, part, ...on }: ScrubProps) {
  const isTrimming = Boolean(on.onEnd);
  const scrubProps = useScrub({ at, count, part, ...on }, "points");
  const pct = (frame: number) => `${(frame / (count - 1)) * 100}%`;
  return (
    <Box
      aria-label="Timeline"
      data-track="Scrub preview"
      {...scrubProps}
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
          sx={
            isTrimming
              ? // Around the part, so what's kept is between the handles and none of it is under them.
                { position: "absolute", top: 3, height: 28, mx: "-12px", boxSizing: "content-box", borderRadius: "7px", border: `solid ${PINK}`, borderWidth: "3px 12px", "&::before": { ...GRIP, left: -7 }, "&::after": { ...GRIP, right: -7 } }
              : { position: "absolute", top: 9, height: 22, minWidth: 12, boxSizing: "border-box", borderRadius: "5px", border: `2px solid ${PINK}`, borderInlineWidth: 5, bgcolor: "rgba(255, 61, 154, 0.2)", cursor: "grab", "&:active": { cursor: "grabbing" } }
          }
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

/** Everywhere from one end of DI to the other. */
/** With the stick on it when that's showing. */
const DiIcon = ({ hasStick }: { hasStick: boolean }) => (
  <svg width={22} height={22} viewBox="0 0 22 22" fill="none" stroke={HITSTUN} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M4 19 5.5 3.5A15 15 0 0 1 19.5 17.5Z" fill={HITSTUN} fillOpacity={0.35} stroke="none" />
    <path d="M5.5 3.5A15 15 0 0 1 19.5 17.5" strokeWidth={2} />
    <path d="M4 19 13 9.5" strokeWidth={2.2} strokeDasharray="0 3.9" />
    {hasStick && (
      <g stroke="#fff" strokeWidth={1.3}>
        <circle cx={16.5} cy={5.5} r={4.3} fill="#0b0716" />
        <circle cx={17.8} cy={4.4} r={1.3} fill={HITSTUN} stroke="none" />
      </g>
    )}
  </svg>
);

/** The cone under someone falling, and the box in it. With jumps, the one over them too. */
const DriftIcon = ({ hasJumps }: { hasJumps: boolean }) => (
  <svg width={22} height={22} viewBox="0 0 22 22" fill="none" stroke={THEM} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M11 2.5 3 19.5H19Z" fill={THEM} fillOpacity={0.25} stroke="none" />
    <path d="M11 2.5 3 19.5M11 2.5 19 19.5" strokeWidth={1.8} />
    <rect x={6} y={9} width={10} height={5.5} rx={1.8} fill="#0b0716" strokeWidth={1.8} />
    {hasJumps && <path d="M3.5 1.5 7.5 6M18.5 1.5 14.5 6" stroke="#c6c9d6" strokeWidth={1.8} />}
  </svg>
);

/** A plus over a minus, corner to corner. */
const PlusMinusIcon = () => (
  <svg width={22} height={22} viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
    <path d="M6.5 2.5v8M2.5 6.5h8M11.5 16h8" />
    <path d="M17.5 3 4.5 19" strokeWidth={1.3} opacity={0.6} />
  </svg>
);

/** Room for three digits whatever it shows, so nothing beside it moves. With the button next to it, as wide as a Controller. */
const PERCENT_WIDTH = 120;

type PercentProps = { ckind: number; costume: number; value: number; color: string; shake: [x: number, y: number]; children?: ReactNode };

function Percent({ ckind, costume, value, color, shake, children }: PercentProps) {
  return (
    <Box
      data-testid="percent"
      sx={{ ...ON_STAGE, position: "relative", flex: "none", width: PERCENT_WIDTH, "@container (max-width: 640px)": { width: 92 }, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", color, fontSize: SIZE.big, lineHeight: 1, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
    >
      <CharacterIcon ckind={ckind} costume={costume} size={26} />
      <span style={{ transform: `translate(${shake[0]}px, ${shake[1]}px)` }}>{value}%</span>
      {children}
    </Box>
  );
}

type SavestatePreviewProps = {
  scene: Scene;
  /** How it went, when it's a whole game. */
  game?: GameOf;
  /** "still" is a list thumbnail: no percents, and nothing to click. */
  size: "still" | "large";
  /** The save's own id, to keep its rhythm. */
  id?: string;
  /** Somewhere to go from outside: one frame waits there, a part goes round until they do something else. */
  goTo?: Part | null;
  /** What an answer is pointing at there. */
  mark?: Mark | null;
  /** What a move it tried looks like, when that's what it's pointing at. */
  ghost?: Ghost | null;
  /** They went somewhere else in it themselves. */
  onLeave?: () => void;
  /** Kept at the frame on screen, for whoever needs to know. */
  frameRef?: RefObject<number>;
  /** Kept at whether it's paused. */
  heldRef?: RefObject<boolean>;
  /** How it was when the app was last open: it starts from there. */
  resume?: PlayerState | null;
  /** Picking what to keep of a clip, starting from this much of it. */
  trimming?: Part | null;
  /** The part that's picked on the timeline, or null for the whole clip. */
  onPart?: (part: Part | null) => void;
};

/** A click leaves nothing focused, so the next hotkey doesn't light up the button and keep it from fading. */
const unfocus = (e: React.MouseEvent) => {
  e.preventDefault();
  (document.activeElement as HTMLElement | null)?.blur();
};

/**
 * The buttons only show for the pointer, the keyboard or an open menu. They're up top, away from the timeline, because
 * pointing at something should never move or resize what's already there.
 */
const FADES = {
  "& .controls": { flex: "none", transition: "opacity 200ms" },
  "&:not(.awake):not(:has(:focus-visible, [aria-expanded=true])) .controls": { opacity: 0 },
};

/** How much of the picture's height the rhythm rows take, with the gap above them. */
const RHYTHM_COVERS = RHYTHM_HEIGHT + 8;

/**
 * The savestate's stage and characters, filling its container: a loop when its movement is known,
 * otherwise its first moment. Give it a `key` per savestate so each one starts from the beginning.
 */
export function SavestatePreview({ scene, game, size, id, goTo = null, mark = null, ghost = null, onLeave, frameRef, heldRef, resume = null, trimming = null, onPart }: SavestatePreviewProps) {
  const isStill = size === "still";
  const [ref, aspect] = useAspect();
  const [isHeld, setIsHeld] = useState(resume?.isHeld ?? false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [showsHitboxes, toggleHitboxes] = useSavedToggle(SHOWS_HITBOXES);
  const [diMode, turnDi] = useDiMode();
  const showsDi = diMode !== "off";
  const showsDiStick = diMode === "stick";
  const [showsInputs, toggleInputs] = useSavedToggle(SHOWS_INPUTS);
  const [driftMode, turnDrift] = useDriftMode();
  const showsDrift = driftMode !== "off";
  const showsJumps = driftMode === "jumps";
  const [showsPlus, togglePlus] = useSavedToggle(SHOWS_PLUS);
  const [showsFrameData, toggleFrameData] = useSavedToggle(SHOWS_FRAME_DATA);
  const [frameDataMode, setFrameDataMode] = useFrameDataMode();
  const { isAwake, awakeProps } = useAwake();
  const hasInputs = Boolean(scene.frames[0].inputs);
  const { states } = scene;
  const [isRhythmOn, toggleRhythm] = useSavedToggle("preview.rhythm");
  const hasRhythm = !isStill && !game && isRhythmOn && hasInputs && !trimming;
  const [part, setPartOnly] = useState<Part | null>(() => trimming ?? (resume ? resume.part : hasRhythm ? savedPart(id) : null));
  const isWaiting = isHeld || isScrubbing;
  const [played, jump, loopClock] = useLoop(scene.frames.length, isWaiting, part, isStill ? { holdStartMs: STILL_HOLD_START_MS } : mark ? POINTING : undefined, resume?.frame);
  /** While you drag an end, the frame it's on, so you can see what you're cutting. */
  const [end, setEnd] = useState<{ frame: number; is: "start" | "end" } | null>(null);
  const at = end?.frame ?? played;
  /** On their own, so it's no longer where they were sent. */
  const setPart = (next: Part | null) => {
    if (trimming && !next) return;
    onLeave?.();
    setPartOnly(next);
  };
  const seek = (to: number) => {
    // Past the ends too, to look for a better one.
    if (trimming) return jump(to, true);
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
  const playFrame = useInputSounds(rhythm.notes.filter((n) => !isMuted[n.row]), loopClock, hasRhythm && !isWaiting);
  const frame = scene.frames[at];
  // All of a game at once is too fine to read.
  const frameData = !isStill && showsFrameData && states ? (game ? "move" : frameDataMode) : null;
  const clear = Math.min(0.55, coveredBy(showsInputs && hasInputs, frameData) + (hasRhythm ? RHYTHM_COVER : 0));
  const camera = useMemo(() => (isStill ? easedFromStill(scene.frames, aspect) : cameraFor(scene.frames, aspect, clear)), [scene, aspect, isStill, clear]);
  const drawings = useMemo(() => (ghost ? drawingsForGhost(scene, ghost, at) : mark ? drawingsFor(scene, mark, at) : []), [scene, mark, ghost, at]);
  /** Makes room for all of it from the start, so the camera doesn't chase it. */
  const whole = useMemo(() => (ghost ? drawingsForGhost(scene, ghost) : mark ? drawingsFor(scene, mark) : []), [scene, mark, ghost]);
  const isStopped = isHeld && !isScrubbing;
  /** Stopped on a frame it's always there. While it plays it gives away what's next, so that's up to them. */
  const ahead = useMemo(() => (isStill || mark ? [] : isStopped ? aheadAt(scene, at) : showsDi ? sentAt(scene, at) : []), [scene, at, isStill, isStopped, showsDi, mark]);
  const drifts = useMemo(() => (isStill || mark || !showsDrift ? [] : driftsAt(scene, at)), [scene, at, isStill, showsDrift, mark]);
  const floats = useMemo(() => (isStill || mark || !showsDrift ? [] : floatsAt(scene, at)), [scene, at, isStill, showsDrift, mark]);
  const rises = useMemo(() => (isStill || mark || !showsJumps ? [] : risesAt(scene, at)), [scene, at, isStill, showsJumps, mark]);
  const roomy = useMemo(() => (!isStill && showsDi && scene.states ? camerasWithRoom(camera, roomWhilePlaying(scene, showsDiStick), aspect) : null), [camera, scene, aspect, isStill, showsDi, showsDiStick]);
  const playing = useEasedCamera(camera[at], roomy && !mark ? roomy[at] : null);
  const wide = ahead.length && isStopped ? roomyCamera(playing, roomFor(ahead, showsDiStick)) : null;
  const view = useEasedCamera(cameraWith(playing, [...whole, ...drawings]), wide);
  const scale = Math.max(1, Number(view.split(" ")[2]) / USUAL_WIDTH);
  const plus = isStill || mark || !showsPlus ? null : plusTag(scene, at, view, scale, isHeld && !isScrubbing);
  const lCancels = isStill || mark || !showsPlus ? [] : lCancelTags(scene, at, view, scale, clear, plus);
  const missed = useMemo(() => missedIn(scene.punishes), [scene]);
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
  /** Stopped, so it says what there was. */
  /** Letting go of the start plays it from there. The end plays the last second up to it. Paused, it stays on the one you let go of. */
  const onEnd = (frame: number | null, is: "start" | "end" = "start") => {
    if (frame !== null) return setEnd({ frame, is });
    if (end && part) jump(end.is === "start" ? part.from : isHeld ? part.to - 1 : Math.max(part.from, part.to - FPS));
    setEnd(null);
  };
  /** The frame on screen becomes the first or the last one that's kept. */
  const endAt = (is: "start" | "end") => {
    if (!part) return;
    const next = is === "start" ? partBetween(at, part.to - 1, scene.frames.length) : partBetween(part.from, at, scene.frames.length);
    if (!next || (is === "start" ? next.from !== at : next.to !== at + 1)) return;
    setPart(next);
    // It would go back to the start otherwise.
    requestAnimationFrame(() => jumpRef.current(at));
  };
  const playFrom = (frame: number) => {
    setPart(null);
    setIsHeld(false);
    jump(frame, true);
  };
  const goToMissed = (frame: number) => {
    setPart(null);
    setIsHeld(true);
    jump(frame, true);
  };
  const { start: startStepping, stop: stopStepping } = useHoldToRepeat(step);
  const skip = (seconds: number) => seek(at + seconds * FPS);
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
      skipBack: { down: () => startSkipping(-SKIP_SECONDS), up: stopSkipping },
      skipForward: { down: () => startSkipping(SKIP_SECONDS), up: stopSkipping },
      skipFarBack: { down: () => startSkipping(-FAR_SKIP_SECONDS), up: stopSkipping },
      skipFarForward: { down: () => startSkipping(FAR_SKIP_SECONDS), up: stopSkipping },
    }),
    ...(trimming && { startHere: { down: () => endAt("start") }, endHere: { down: () => endAt("end") } }),
    ...(!isStill && { hitboxes: { down: toggleHitboxes } }),
    ...(!isStill && states && { di: { down: turnDi }, drift: { down: turnDrift } }),
    ...(!isStill && hasInputs && { inputs: { down: toggleInputs } }),
    ...(!isStill && hasInputs && !game && { rhythm: { down: toggleRhythm } }),
    ...(!hasRhythm && part && !trimming && { wholeClip: { down: () => setPart(null) } }),
    ...(!isStill && states && { plusMinus: { down: togglePlus }, frameData: { down: toggleFrameData } }),
    ...(!isStill && states && !game && { frameDataMode: { down: () => pickFrameData(frameDataMode === "move" ? "clip" : "move") } }),
  });

  return (
    <Box ref={ref} data-testid={`savestate-preview-${size}`} data-frames={scene.frames.length} data-frame={at} {...(!isStill && awakeProps)} sx={{ position: "absolute", inset: 0, containerType: "inline-size", bgcolor: stage?.colors.sky }}>
      <ScenePicture scene={scene} at={at} camera={view} showsHitboxes={!isStill && (showsHitboxes || mark?.does === "move")} ghost={ghost} behind={
        <>
          {!isStill && <FadingDrifts drifts={drifts} floats={floats} rises={rises} scale={scale} isPaused={isStopped} />}
          {ahead.length > 0 && <WhereTo scene={scene} ahead={ahead} scale={scale} />}
        </>
      }>
        {lCancels.map((tag) => (
          <LCancelMark key={tag.who} tag={tag} scale={scale} isPaused={isHeld && !isScrubbing} />
        ))}
        {plus && (
          <StageText testId="plus" x={plus.x} y={plus.y} size={PLUS_SIZE} color={plus.who === "you" ? PINK_TEXT : THEM} scale={scale} opacity={plus.opacity} after={plus.move ? { text: plus.move, size: MOVE_SIZE } : undefined}>
            {plus.text}
          </StageText>
        )}
        {showsDiStick && diSticks(scene, at, ahead, view, scale, plus).map((stick, i) => <DiStickMark key={i} mark={stick} scale={scale} />)}
        {drawings.length > 0 && <Marks scene={scene} drawings={drawings} camera={view} />}
      </ScenePicture>
      {isLoop && !isStill && (
        <ButtonBase
          disableRipple
          aria-label={isHeld ? "Play" : "Pause"}
          data-track="Pause or play preview"
          onClick={playPause}
          sx={{ position: "absolute", inset: 0, borderRadius: "13px", "&.Mui-focusVisible": { outline: "2px solid #7dd3fc", outlineOffset: "-2px" } }}
        />
      )}
      {!isStill && (
        <Box
          {...KEEPS_AWAKE}
          onMouseDown={unfocus}
          className={isAwake || isScrubbing ? "awake" : undefined}
          sx={{ position: "absolute", left: 12, right: 12, top: 12, display: "flex", alignItems: "center", gap: "8px", pointerEvents: "none", "& button": { pointerEvents: "auto" }, ...FADES }}
        >
          <Box className="controls" sx={{ display: "flex", gap: "8px" }}>
            {/* From what changes the picture least while it plays to what changes it most: DI moves the camera. */}
            <StageButton label="Show hitboxes" does={showsHitboxes ? "Hide hitboxes" : "Show hitboxes"} hotkey="hitboxes" note="Projectiles aren't included" track="Toggle hitboxes" isOn={showsHitboxes} onClick={toggleHitboxes}>
              <HitboxIcon />
            </StageButton>
            <StageButton label="Show plus/minus" does={!states ? "No plus/minus without its replay" : showsPlus ? "Hide plus/minus" : "Show plus/minus"} hotkey="plusMinus" note={states ? "And missed L-cancels" : undefined} track="Toggle plus/minus" isOn={showsPlus && Boolean(states)} isUnavailable={!states} onClick={togglePlus}>
              <PlusMinusIcon />
            </StageButton>
            <FrameDataButton mode={game ? "move" : frameDataMode} canPick={!game} isOn={showsFrameData} isUnavailable={!states} onToggle={toggleFrameData} onPick={pickFrameData} />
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
            <StageButton
              label="Show drift"
              does={!states ? "No drift without its replay" : { off: "Show drift", on: "Add jumps", jumps: "Hide drift" }[driftMode]}
              hotkey="drift"
              note={states ? "Everywhere they can still go when they're falling without a jump. The box is 15 frames from now, and the lines are 30 and 45. When Peach floats, the outline is where she can hit in 15 frames, and the thick line is where she can be. Jumps are in gray, up to the top of the next one" : undefined}
              track="Toggle drift"
              isOn={showsDrift && Boolean(states)}
              isUnavailable={!states}
              onClick={turnDrift}
            >
              <DriftIcon hasJumps={showsJumps} />
            </StageButton>
            <StageButton
              label="Show DI while it plays"
              does={!states ? "No DI without its replay" : { off: "Show DI while it plays", on: "Add the stick they held", stick: "Only show DI when paused" }[diMode]}
              hotkey="di"
              note={states ? "Where a hit sends them, and could have" : undefined}
              track="Toggle DI"
              isOn={showsDi && Boolean(states)}
              isUnavailable={!states}
              onClick={turnDi}
            >
              <DiIcon hasStick={showsDiStick} />
            </StageButton>
            <StageButton
              label="Rhythm"
              does={!hasInputs ? "No controller inputs recorded in this one" : game ? "Only for scenarios and clips" : isRhythmOn ? "Stop the rhythm" : "Hear your inputs as a rhythm"}
              hotkey="rhythm"
              note={hasInputs && !game ? "Moving inputs changes the rhythm, not the scenario" : undefined}
              track="Toggle rhythm"
              isOn={hasRhythm}
              isUnavailable={!hasInputs || Boolean(game)}
              onClick={toggleRhythm}
            >
              <MetronomeIcon />
            </StageButton>
          </Box>
          <Box sx={{ flex: 1 }} />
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
              <Box
                data-testid="frame-number"
                sx={{ ...ON_STAGE, px: "12px", display: "flex", alignItems: "center", gap: "8px", fontSize: SIZE.title, lineHeight: 1, fontWeight: 700, fontVariantNumeric: "tabular-nums", transition: "opacity 200ms", opacity: showsFrame ? 1 : 0 }}
              >
                {/* Keeps its room while it plays, so the buttons beside it stay put when it stops. */}
                <PauseIcon data-testid={isHeld ? "paused" : undefined} sx={{ fontSize: 24, ml: "-4px", visibility: isHeld ? "visible" : "hidden" }} />
                {/* As wide as the last one, so it doesn't shift while it counts. */}
                <Box component="span" sx={{ minWidth: `${(game ? clock(at) : String(scene.frames.length)).length}ch`, textAlign: "right" }}>
                  {game ? clock(at) : at + 1}
                </Box>
                <Box component="span" sx={{ fontSize: SIZE.body, fontWeight: 500, color: "text.secondary", "@container (max-width: 570px)": { display: "none" } }}>/ {game ? clock(scene.frames.length) : scene.frames.length}</Box>
              </Box>
            </>
          )}
        </Box>
      )}
      {!isStill && (
        <Box sx={{ position: "absolute", left: 12, right: 12, bottom: hasRhythm ? 60 + RHYTHM_COVERS : game ? 80 : 60, display: "flex", flexDirection: "column", gap: "8px", pointerEvents: "none" }}>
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
            <Box {...KEEPS_AWAKE} onMouseDown={unfocus} sx={{ display: "flex", justifyContent: "space-between" }}>
              <FrameStrip states={states[0]} at={at} color={PINK} label="You" onSeek={seek} onHold={setIsScrubbing} />
              <FrameStrip states={states[1]} at={at} color={THEM} label="Them" onSeek={seek} onHold={setIsScrubbing} />
            </Box>
          )}
          {states && frameData === "clip" && (
            <Box {...KEEPS_AWAKE} onMouseDown={unfocus} sx={{ pointerEvents: "auto" }}>
              <FrameLanes states={states} at={at} count={scene.frames.length} part={part} onSeek={seek} onPart={setPart} onHold={setIsScrubbing} onEnd={trimming ? onEnd : undefined} />
            </Box>
          )}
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
            onShow={(frame) => isWaiting && seek(frame)}
          />
        </Box>
      )}
      {!isStill && (
        <Box
          {...KEEPS_AWAKE}
          onMouseDown={unfocus}
          sx={{ position: "absolute", left: 12, right: 12, bottom: 12, display: "flex", alignItems: "center", gap: "8px", pointerEvents: "none", "& button, & [role=slider]": { pointerEvents: "auto" } }}
        >
          <Percent ckind={scene.hmn} costume={scene.hmnCostume} value={frame.percents[0]} color={PINK_TEXT} shake={percentShake(scene.frames, at, 0)}>
            {game && <StocksNow count={stocksAt(game, "you", at)} ckind={scene.hmn} costume={scene.hmnCostume} />}
          </Percent>
          {isLoop && (
            <Box sx={{ flex: 1, minWidth: 0, display: "flex", px: trimming ? "20px" : "8px" }}>
              <Box sx={{ position: "relative", flex: 1, minWidth: 0, display: "flex" }}>
                <Tip
                  placement={tipSide}
                  isHidden={isScrubbing}
                  lines={[
                    { label: isHeld ? "Play" : "Pause", hotkeys: ["playPause"] },
                    { label: `Back or forward ${SKIP_SECONDS} seconds`, hotkeys: ["skipBack", "skipForward"] },
                    { label: `Back or forward ${FAR_SKIP_SECONDS} seconds`, hotkeys: ["skipFarBack", "skipFarForward"] },
                    ...(trimming
                      ? [
                          { label: "Start here", hotkeys: ["startHere" as const] },
                          { label: "End here", hotkeys: ["endHere" as const] },
                        ]
                      : [part ? { label: `Loop the whole ${game ? "game" : "clip"}`, hotkeys: ["wholeClip" as const] } : { label: "Loop a part", hotkeys: ["selectPart" as const] }]),
                  ]}
                >
                  <Box sx={{ flex: 1, minWidth: 0, display: "flex", pointerEvents: "auto" }}>
                    <Scrubber at={at} count={scene.frames.length} part={part} onSeek={seek} onPart={setPart} onHold={setIsScrubbing} onEnd={trimming ? onEnd : undefined} />
                  </Box>
                </Tip>
                {game ? <StockMarks game={game} scene={scene} onGoTo={playFrom} /> : <PunishMarks missed={missed} count={scene.frames.length} onGoTo={goToMissed} />}
              </Box>
            </Box>
          )}
          {!isLoop && <Box sx={{ flex: 1 }} />}
          <Percent ckind={scene.cpu} costume={scene.cpuCostume} value={frame.percents[1]} color={THEM} shake={percentShake(scene.frames, at, 1)}>
            {game && <StocksNow count={stocksAt(game, "them", at)} ckind={scene.cpu} costume={scene.cpuCostume} isRight />}
          </Percent>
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

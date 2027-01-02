import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Box, ButtonBase } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import PauseIcon from "@mui/icons-material/Pause";
import type { GameOf, Scene, SceneFrame } from "@/vite-env";
import { PINK, PINK_TEXT, SIZE } from "@/theme/tokens";
import { Tip } from "@/components/controls/Tip";
import { useHotkeys } from "@/hotkeys";
import { Controller } from "./Controller";
import { THEM } from "./colors";
import { ScenePicture } from "./ScenePicture";
import { cameraFor, camerasWithRoom, coveredBy } from "./camera";
import { Marks, USUAL_WIDTH } from "./StageMarks";
import { cameraWith, roomyCamera, drawingsFor, drawingsForGhost, type Mark } from "./marks";
import type { Ghost } from "./tries";
import { OverlayButtons } from "./OverlayButtons";
import { FrameLanes, FrameStrip } from "./FrameDataView";
import { percentShake } from "./frameCount";
import { ON_STAGE, StageButton } from "./StageButton";
import { Progress, Scrubber } from "./Scrubber";
import { STAGES } from "./stages";
import { aheadAt, roomFor, roomWhilePlaying, sentAt } from "./hitstun";
import { DiStickMark } from "./DiStickMark";
import { diSticks } from "./diStick";
import { WhereTo } from "./HitstunMarks";
import { driftsAt } from "./drift";
import { floatsAt } from "./float";
import { risesAt } from "./rises";
import { stuckAt, threatsAt } from "./weave";
import { FadingDrifts } from "./FadingDrifts";
import { useEasedCamera } from "./useEasedCamera";
import { useAspect } from "./useAspect";
import { KEEPS_AWAKE, useAwake } from "./useAwake";
import { RHYTHM_HEIGHT, RhythmRows } from "./RhythmRows";
import { lCancelTags } from "./lCancel";
import { LCancelMark } from "./LCancelMark";
import { MOVE_SIZE, PLUS_SIZE, plusTag } from "./plusMinus";
import { Percent } from "./Percent";
import { PunishMarks } from "./PunishMarks";
import { StockMarks, StocksNow, stocksAt } from "./StockMarks";
import { clock } from "./clock";
import { missedIn } from "./punishes";
import { StageText } from "./StageText";
import { partBetween, type Part } from "./part";
import type { PlayerState } from "@/lastState";
import { useCopyFrame } from "./useCopyFrame";
import { useHoldToRepeat } from "./useHoldToRepeat";
import { useInputSounds } from "./useInputSounds";
import { FPS, useLoop } from "./useLoop";
import { savedPart, useRhythm } from "./useRhythm";
import { useSavedToggle } from "./useSavedToggle";
import { useOverlays } from "./useOverlays";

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

function MetronomeIcon() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 3h6l4 18H5zM7.2 14h9.600M12 14l5.500-8" />
    </svg>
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
  const { isCopying, copy } = useCopyFrame(ref);
  const overlays = useOverlays();
  const { showsHitboxes, showsDi, showsDiStick, showsInputs, showsDrift, showsJumps, showsPlus, showsFrameData, frameDataMode } = overlays;
  const { isAwake, awakeProps } = useAwake();
  const hasInputs = Boolean(scene.frames[0].inputs);
  const { states } = scene;
  const [isRhythmOn, toggleRhythm] = useSavedToggle("preview.rhythm");
  const hasRhythm = !isStill && !game && isRhythmOn && hasInputs && !trimming;
  const [part, setPartOnly] = useState<Part | null>(() => trimming ?? (resume ? resume.part : hasRhythm ? savedPart(id) : null));
  const isWaiting = isHeld || isScrubbing || isCopying;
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
  const threats = useMemo(() => (isStill || mark || !showsDrift ? [] : threatsAt(scene, at)), [scene, at, isStill, showsDrift, mark]);
  const stuck = useMemo(() => (isStill || mark || !showsDrift ? [] : stuckAt(scene, at)), [scene, at, isStill, showsDrift, mark]);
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
    ...(!isStill && { hitboxes: { down: overlays.toggleHitboxes }, copyFrame: { down: () => void copy() } }),
    ...(!isStill && states && { di: { down: overlays.turnDi }, drift: { down: overlays.turnDrift } }),
    ...(!isStill && hasInputs && { inputs: { down: overlays.toggleInputs } }),
    ...(!isStill && hasInputs && !game && { rhythm: { down: toggleRhythm } }),
    ...(!hasRhythm && part && !trimming && { wholeClip: { down: () => setPart(null) } }),
    ...(!isStill && states && { plusMinus: { down: overlays.togglePlus }, frameData: { down: overlays.toggleFrameData } }),
    ...(!isStill && states && !game && { frameDataMode: { down: () => overlays.pickFrameData(frameDataMode === "move" ? "clip" : "move") } }),
  });

  return (
    <Box ref={ref} data-testid={`savestate-preview-${size}`} data-frames={scene.frames.length} data-frame={at} {...(!isStill && awakeProps)} sx={{ position: "absolute", inset: 0, containerType: "inline-size", bgcolor: stage?.colors.sky }}>
      <ScenePicture scene={scene} at={at} camera={view} showsHitboxes={!isStill && (showsHitboxes || mark?.does === "move")} ghost={ghost} behind={
        <>
          {!isStill && <FadingDrifts drifts={drifts} floats={floats} threats={threats} stuck={stuck} rises={rises} scale={scale} isPaused={isStopped} />}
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
            <OverlayButtons overlays={overlays} hasStates={Boolean(states)} hasInputs={hasInputs} isGame={Boolean(game)} />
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
                    { label: "Copy this frame", hotkeys: ["copyFrame"] },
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

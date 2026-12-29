import SportsEsportsOutlinedIcon from "@mui/icons-material/SportsEsportsOutlined";
import { HITBOX, HITSTUN, THEM } from "./colors";
import { FrameDataButton } from "./FrameDataButton";
import { StageButton } from "./StageButton";
import type { Overlays } from "./useOverlays";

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

/** Everywhere from one end of DI to the other, with the stick on it when that's showing. */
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

type OverlayButtonsProps = { overlays: Overlays; /** What they're doing is known from its replay. */ hasStates: boolean; hasInputs: boolean; isGame: boolean };

/** What there is to turn on over the stage, top left. */
export function OverlayButtons({ overlays, hasStates, hasInputs, isGame }: OverlayButtonsProps) {
  return (
    <>
      {/* From what changes the picture least while it plays to what changes it most: DI moves the camera. */}
      <StageButton label="Show hitboxes" does={overlays.showsHitboxes ? "Hide hitboxes" : "Show hitboxes"} hotkey="hitboxes" note="Projectiles aren't included" track="Toggle hitboxes" isOn={overlays.showsHitboxes} onClick={overlays.toggleHitboxes}>
        <HitboxIcon />
      </StageButton>
      <StageButton label="Show plus/minus" does={!hasStates ? "No plus/minus without its replay" : overlays.showsPlus ? "Hide plus/minus" : "Show plus/minus"} hotkey="plusMinus" note={hasStates ? "And missed L-cancels" : undefined} track="Toggle plus/minus" isOn={overlays.showsPlus && hasStates} isUnavailable={!hasStates} onClick={overlays.togglePlus}>
        <PlusMinusIcon />
      </StageButton>
      <FrameDataButton mode={isGame ? "move" : overlays.frameDataMode} canPick={!isGame} isOn={overlays.showsFrameData} isUnavailable={!hasStates} onToggle={overlays.toggleFrameData} onPick={overlays.pickFrameData} />
      <StageButton
        label="Show controller inputs"
        does={!hasInputs ? "No controller inputs recorded in this one" : overlays.showsInputs ? "Hide controller inputs" : "Show controller inputs"}
        hotkey="inputs"
        track="Toggle controller inputs"
        isOn={overlays.showsInputs && hasInputs}
        isUnavailable={!hasInputs}
        onClick={overlays.toggleInputs}
      >
        <SportsEsportsOutlinedIcon sx={{ fontSize: 24 }} />
      </StageButton>
      <StageButton
        label="Show drift"
        does={!hasStates ? "No drift without its replay" : { off: "Show drift", on: "Add jumps", jumps: "Hide drift" }[overlays.driftMode]}
        hotkey="drift"
        note={hasStates ? "Everywhere they can still go when they're falling without a jump. The box is 15 frames from now, and the lines are 30 and 45. Yellow is where Peach in float, or Puff with bAir, can hit in 15 frames. After Puff misses, the box is everywhere she can be until she can act. Jumps are in gray, up to the top of the next one" : undefined}
        track="Toggle drift"
        isOn={overlays.showsDrift && hasStates}
        isUnavailable={!hasStates}
        onClick={overlays.turnDrift}
      >
        <DriftIcon hasJumps={overlays.showsJumps} />
      </StageButton>
      <StageButton
        label="Show DI while it plays"
        does={!hasStates ? "No DI without its replay" : { off: "Show DI while it plays", on: "Add the stick they held", stick: "Only show DI when paused" }[overlays.diMode]}
        hotkey="di"
        note={hasStates ? "Where a hit sends them, and could have" : undefined}
        track="Toggle DI"
        isOn={overlays.showsDi && hasStates}
        isUnavailable={!hasStates}
        onClick={overlays.turnDi}
      >
        <DiIcon hasStick={overlays.showsDiStick} />
      </StageButton>
    </>
  );
}

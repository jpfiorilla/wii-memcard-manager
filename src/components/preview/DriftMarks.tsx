import { useId } from "react";
import { PINK_TEXT } from "@/theme/tokens";
import { THEM } from "./colors";
import { HORIZON, REACTION, type Drift } from "./drift";
import type { Faded } from "./driftFade";
import { FloatLine } from "./FloatMarks";
import { MIDDLE } from "./hitstun";

/** About half as wide as someone, and as tall. */
export const BODY = { half: 6.5, tall: 16 };
/** The frames that are marked on it, from when they can act. The lines are for falling slowly: a fastfall gets there sooner. */
const STEPS = [REACTION, 30, 45];
/** Any closer to the floor than this and a line runs into where they land. */
const CLEAR = 6;
/** It says less the further ahead it is, so it fades: how much is left of it on these frames. */
export const FADES: [frame: number, left: number][] = [[0, 1], [15, 0.85], [30, 0.5], [45, 0.25], [60, 0.09], [HORIZON, 0]];
const leftAt = (frame: number) => {
  const i = FADES.findIndex(([f]) => f >= frame);
  if (i < 0) return 0;
  if (!i) return 1;
  const [[a, from], [b, to]] = [FADES[i - 1], FADES[i]];
  return from + ((to - from) * (frame - a)) / (b - a);
};

const path = (points: [number, number][]) => points.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L");

/** Where someone without a jump can still go: all of it, where they are by the time you react, and where they can land. */
export function DriftMarks({ drifts, scale, isPaused }: { drifts: Faded<Drift>[]; scale: number; isPaused: boolean }) {
  const id = useId();
  return drifts.map(({ it: { who, since, reach, landings, dodge, line, isAhead }, opacity, box }) => {
    const color = who === "you" ? PINK_TEXT : THEM;
    const [now, soon] = [reach[0], reach[REACTION]];
    const floor = landings.some((l) => l.y === 0) ? 0 : -Infinity;
    const landed = reach.findIndex((r) => r.high <= floor);
    // From their middle to where their feet land.
    const heights = reach.map((r, i) => Math.max(floor, r.high) + MIDDLE * (landed < 0 ? 1 : Math.max(0, 1 - i / landed)));
    const bottom = Math.min(...heights);
    const top = now.high + MIDDLE;
    const shown = landed < 0 ? reach.length : landed + 1;
    const sides = (["left", "right"] as const).map((side) => reach.slice(0, shown).map((r, i): [number, number] => [r[side], heights[i]]));
    const fade = `${id}${who}${since}`;
    const low = Math.max(floor, soon.low);
    const high = Math.max(floor, soon.high);
    const hasBox = box > 0 && soon.low > floor;
    // The box is the first one. In hitstun there isn't one, so it's a line like the others.
    const steps = STEPS.filter((frame) => heights[frame] > floor + CLEAR && (frame > REACTION || isAhead));
    return (
      <g key={`${who}${since}`} data-testid="drift" data-who={who} opacity={opacity}>
        <linearGradient id={fade} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={top} y2={bottom}>
          {FADES.filter(([frame]) => landed < 0 || frame < landed).map(([frame, left]) => (
            <stop key={frame} offset={top > bottom ? (top - Math.min(top, heights[frame])) / (top - bottom) : 0} stopColor={color} stopOpacity={left} />
          ))}
          {landed >= 0 && <stop offset={1} stopColor={color} stopOpacity={leftAt(landed)} />}
        </linearGradient>
        <path d={`M${path([...sides[0], ...sides[1].toReversed()])}Z`} fill={`url(#${fade})`} opacity={0.26} />
        {sides.map((side, i) => (
          <path key={i} d={`M${path(side)}`} fill="none" stroke={`url(#${fade})`} strokeWidth={0.8 * scale} strokeLinejoin="round" />
        ))}
        {line && <FloatLine reach={line} color={color} scale={scale} />}
        {landings.map(({ left, right, y, soonest }) => (
          <path key={`${y} ${left}`} data-testid="landing" d={`M${left} ${y}H${right}`} stroke={color} strokeWidth={2.2 * scale} strokeLinecap="round" opacity={0.35 + 0.6 * leftAt(soonest)} />
        ))}
        {steps.map((frame) => (
          <path key={frame} data-testid="step" d={`M${reach[frame].left} ${heights[frame]}H${reach[frame].right}`} stroke={color} strokeWidth={0.8 * scale} opacity={0.25 + 0.75 * leftAt(frame)} />
        ))}
        {hasBox && (
          <rect data-testid="soon" opacity={box} x={soon.left - BODY.half} width={soon.right - soon.left + BODY.half * 2} y={low} height={high - low + BODY.tall} rx={6} fill={color} fillOpacity={0.3} stroke={color} strokeWidth={0.9 * scale} />
        )}
        {isPaused && dodge && <circle data-testid="dodge" cx={dodge.x} cy={dodge.y + MIDDLE} r={dodge.r} fill="none" stroke="#fff" strokeWidth={0.9 * scale} strokeLinecap="round" strokeDasharray={`0 ${2.4 * scale}`} />}
      </g>
    );
  });
}

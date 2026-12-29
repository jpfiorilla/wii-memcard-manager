import { useId } from "react";
import { PINK_TEXT } from "@/theme/tokens";
import { HITBOX, THEM } from "./colors";
import { BODY, FADES } from "./DriftMarks";
import { HORIZON, REACTION, type Reach } from "./drift";
import type { Faded } from "./driftFade";
import type { Float } from "./float";
import { MIDDLE } from "./hitstun";

/** Where she can drift to at that height. The thick part is where she is in 15 frames, whatever she does. */
export function FloatLine({ reach, color, scale }: { reach: Reach[]; color: string; scale: number }) {
  const id = useId();
  const y = reach[0].high + MIDDLE;
  const [soon, end] = [reach[REACTION], reach[HORIZON]];
  const [from, to] = [end.left - BODY.half, end.right + BODY.half];
  const stops = [...FADES.map(([frame, left]) => [reach[frame].left - BODY.half, left] as const).toReversed(), ...FADES.map(([frame, left]) => [reach[frame].right + BODY.half, left] as const)]
    // On the way back from drifting, the first ones are still behind her.
    .filter(([x]) => x <= soon.left - BODY.half || x >= soon.right + BODY.half)
    .toSorted((a, b) => a[0] - b[0]);
  return (
    <g data-testid="float-line">
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={from} x2={to} y1={0} y2={0}>
        {stops.map(([x, left], i) => (
          <stop key={i} offset={(x - from) / (to - from)} stopColor={color} stopOpacity={left} />
        ))}
      </linearGradient>
      <rect x={from} y={y - 0.4 * scale} width={to - from} height={0.8 * scale} fill={`url(#${id})`} />
      <path data-testid="float-soon" d={`M${soon.left - BODY.half} ${y}H${soon.right + BODY.half}`} stroke={color} strokeWidth={2.6 * scale} strokeLinecap="round" />
    </g>
  );
}

/** Peach in float: that line, and around it everywhere she can hit before anyone would react. */
export function FloatMarks({ floats, scale }: { floats: Faded<Float>[]; scale: number }) {
  return floats.map(({ it: { who, since, reach, range }, opacity, box }) => {
    const color = who === "you" ? PINK_TEXT : THEM;
    return (
      <g key={`${who}${since}`} data-testid="float" data-who={who} opacity={opacity}>
        {box > 0 && <path data-testid="float-range" opacity={box} d={`M${range.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}Z`} fill={HITBOX} fillOpacity={0.15} stroke={HITBOX} strokeWidth={0.9 * scale} strokeLinejoin="round" />}
        <FloatLine reach={reach} color={color} scale={scale} />
      </g>
    );
  });
}

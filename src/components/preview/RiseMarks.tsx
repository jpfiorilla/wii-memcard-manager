import { useId } from "react";
import type { Faded } from "./driftFade";
import { MIDDLE } from "./hitstun";
import type { Rise } from "./rises";

/** Hardly there on purpose: someone can nearly always jump. */
const GRAY = "#c6c9d6";

/** Where the next jump could take them, up to the top of it. */
export function RiseMarks({ rises, scale }: { rises: Faded<Rise>[]; scale: number }) {
  const id = useId();
  return rises.map(({ it: { who, since, left, right }, opacity }) => {
    const line = (points: [number, number][]) => points.map(([x, y]) => `${x.toFixed(2)} ${(y + MIDDLE).toFixed(2)}`).join("L");
    const fade = `${id}${who}${since}`;
    const top = left[left.length - 1][1] + MIDDLE;
    return (
      <g key={`${who}${since}`} data-testid="rise" data-who={who} opacity={opacity}>
        <linearGradient id={fade} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={left[0][1] + MIDDLE} y2={top}>
          <stop offset={0} stopColor={GRAY} stopOpacity={1} />
          <stop offset={1} stopColor={GRAY} stopOpacity={0.35} />
        </linearGradient>
        <path d={`M${line([...left, ...right.toReversed()])}Z`} fill={`url(#${fade})`} opacity={0.07} />
        <path d={`M${line(left)}M${line(right)}`} fill="none" stroke={`url(#${fade})`} strokeWidth={0.6 * scale} strokeLinejoin="round" opacity={0.28} />
      </g>
    );
  });
}

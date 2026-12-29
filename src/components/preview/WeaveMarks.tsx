import { PINK_TEXT } from "@/theme/tokens";
import { HITBOX, THEM } from "./colors";
import { BODY } from "./DriftMarks";
import type { Faded } from "./driftFade";
import type { Stuck, Threat } from "./weave";

/** Yellow is where they can hit, like a hitbox. Their own color is where they can be. */
export function RangeOutline({ range, scale, opacity, testId }: { range: [x: number, y: number][]; scale: number; opacity: number; testId: string }) {
  return <path data-testid={testId} opacity={opacity} d={`M${range.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}Z`} fill={HITBOX} fillOpacity={0.15} stroke={HITBOX} strokeWidth={0.9 * scale} strokeLinejoin="round" />;
}

/** Puff: stay out of it while it's yellow, and go while it's the box. It closes in on her as her time runs out. */
export function WeaveMarks({ threats, stuck, scale }: { threats: Faded<Threat>[]; stuck: Faded<Stuck>[]; scale: number }) {
  return (
    <>
      {threats.map(({ it: { who, since, range }, opacity }) => (
        <RangeOutline key={`${who}${since}`} testId="threat" range={range} scale={scale} opacity={opacity} />
      ))}
      {stuck.map(({ it: { who, since, left, right, low, high }, opacity }) => {
        const color = who === "you" ? PINK_TEXT : THEM;
        return (
          <rect key={`${who}${since}`} data-testid="stuck" opacity={opacity} x={left - BODY.half} width={right - left + BODY.half * 2} y={low} height={high - low + BODY.tall} rx={6} fill={color} fillOpacity={0.3} stroke={color} strokeWidth={0.9 * scale} />
        );
      })}
    </>
  );
}

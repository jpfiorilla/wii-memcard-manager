import { useId } from "react";
import { DIGIT_HEIGHT, drained } from "./plusMinus";

type StageTextProps = { x: number; y: number; size: number; color: string; scale: number; testId: string; children: string; /** Smaller, right after it. */ after?: { text: string; size: number }; opacity?: number; /** How far up it's filled, from 1 to 0. */ left?: number };

/** Words on the stage with nothing behind them, only an edge dark enough to read over anything. */
export function StageText({ x, y, size, color, scale, testId, children, after, opacity, left = 1 }: StageTextProps) {
  const id = useId();
  const text = (
    <text
      data-testid={testId}
      transform={`translate(${x} ${y}) scale(${scale} ${-scale})`}
      textAnchor="middle"
      fontFamily='"DM Sans", system-ui, sans-serif'
      fontWeight={700}
      fontSize={size}
      fill={left < 1 ? `url(#${id})` : color}
      stroke="#0b0716"
      strokeWidth={1.8}
      strokeLinejoin="round"
      paintOrder="stroke"
      opacity={opacity}
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      {children}
      {after && (
        <tspan dx={size * 0.25} fontSize={after.size} fill={color}>
          {after.text}
        </tspan>
      )}
    </text>
  );
  if (left >= 1) return text;
  const edge = 1 - left;
  return (
    <>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={-size * DIGIT_HEIGHT} y2={0}>
        <stop offset={edge} stopColor={drained(color, opacity ?? 1)} />
        <stop offset={edge} stopColor={color} />
      </linearGradient>
      {text}
    </>
  );
}

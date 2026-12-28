type StageTextProps = { x: number; y: number; size: number; color: string; scale: number; testId: string; children: string; /** Smaller, right after it. */ after?: { text: string; size: number }; opacity?: number };

/** Words on the stage with nothing behind them, only an edge dark enough to read over anything. */
export function StageText({ x, y, size, color, scale, testId, children, after, opacity }: StageTextProps) {
  return (
    <text
      data-testid={testId}
      transform={`translate(${x} ${y}) scale(${scale} ${-scale})`}
      textAnchor="middle"
      fontFamily='"DM Sans", system-ui, sans-serif'
      fontWeight={700}
      fontSize={size}
      fill={color}
      stroke="#0b0716"
      strokeWidth={1.8}
      strokeLinejoin="round"
      paintOrder="stroke"
      opacity={opacity}
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      {children}
      {after && (
        <tspan dx={size * 0.25} fontSize={after.size}>
          {after.text}
        </tspan>
      )}
    </text>
  );
}

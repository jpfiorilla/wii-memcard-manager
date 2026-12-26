type StageTextProps = { x: number; y: number; size: number; color: string; scale: number; testId: string; children: string };

/** Words on the stage with nothing behind them, only an edge dark enough to read over anything. */
export function StageText({ x, y, size, color, scale, testId, children }: StageTextProps) {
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
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      {children}
    </text>
  );
}

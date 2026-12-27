import { PINK, PINK_TEXT } from "@/theme/tokens";
import { THEM } from "./colors";
import { LCANCEL_SIZE, windowMarks, type LCancelTag } from "./lCancel";
import { StageText } from "./StageText";

const CELL = { width: 3, height: 4.4, step: 3.8 };
/** From the words down to the frames. */
const DOWN = 3;

/** How far off a missed L-cancel was. Paused, also the frames there were to press it, and when they did. */
export function LCancelMark({ tag, scale, isPaused }: { tag: LCancelTag; scale: number; isPaused: boolean }) {
  const { text, who, x, y, off } = tag;
  const marks = isPaused && off !== undefined ? windowMarks(off) : [];
  const wide = marks.length * CELL.step + 1.6;
  return (
    <>
      <StageText testId="l-cancel" x={x} y={y} size={LCANCEL_SIZE} color={who === "you" ? PINK_TEXT : THEM} scale={scale}>
        {text}
      </StageText>
      {marks.length > 0 && (
        <g data-testid="l-cancel-window" transform={`translate(${x} ${y - DOWN * scale}) scale(${scale} ${-scale})`}>
          <rect x={-wide / 2} width={wide} height={CELL.height + 2.4} rx={1.8} fill="#0b0716" fillOpacity={0.8} />
          {marks.map(({ x: n, is }) =>
            is === "between" ? (
              <circle key={n} cx={n * CELL.step} cy={1.2 + CELL.height / 2} r={0.5} fill="#fff" fillOpacity={0.4} />
            ) : (
              <rect key={n} x={n * CELL.step - CELL.width / 2} y={1.2} width={CELL.width} height={CELL.height} rx={0.7} fill={is === "window" ? "#fff" : who === "you" ? PINK : THEM} fillOpacity={is === "window" ? 0.4 : 1} />
            ),
          )}
        </g>
      )}
    </>
  );
}

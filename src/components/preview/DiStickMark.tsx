import { HITSTUN } from "./colors";
import { GATE, MARKS, STICK_SIZE, type DiStick } from "./diStick";

const INK = "#0b0716";
const FULL = 80;
const GATE_POINTS = Array.from({ length: 8 }, (_, i) => `${(GATE * Math.cos((i * Math.PI) / 4)).toFixed(2)},${(GATE * Math.sin((i * Math.PI) / 4)).toFixed(2)}`).join(" ");

/** The stick they held for DI in its gate, with a mark on each side where it's the most DI. In the middle is none. */
export const DiStickMark = ({ mark: { at, stick, most }, scale }: { mark: DiStick; scale: number }) => {
  const [x, y] = stick.map((v) => (v / FULL) * GATE * 0.86);
  return (
    <g data-testid="di-stick" data-stick={stick.join()} transform={`translate(${at.join(" ")}) scale(${scale * STICK_SIZE})`} strokeLinecap="round" strokeLinejoin="round">
      {most?.map((angle) => (
        <g key={angle} transform={`rotate(${angle})`} data-testid="most-di">
          <path d={`M${MARKS.from} 0H${MARKS.to}`} stroke={INK} strokeWidth={3.4} />
          <path d={`M${MARKS.from} 0H${MARKS.to}`} stroke="#fff" strokeWidth={1.7} />
        </g>
      ))}
      <polygon points={GATE_POINTS} fill={INK} fillOpacity={0.8} stroke={INK} strokeWidth={2.2} />
      <polygon points={GATE_POINTS} fill="none" stroke="#fff" strokeOpacity={0.75} strokeWidth={0.7} />
      <path d={`M0 0L${x} ${y}`} stroke={HITSTUN} strokeWidth={1.5} />
      <circle cx={x} cy={y} r={2.2} fill={HITSTUN} stroke={INK} strokeWidth={0.8} />
    </g>
  );
};

import type { ControllerInput } from "@/vite-env";

/** Button bits as tm_replay writes them, which every scenario with a clip was made by. It has X and Y the other way around from TM:CE. */
const BUTTON = { z: 0x01, r: 0x02, l: 0x04, y: 0x08, x: 0x10, b: 0x20, a: 0x40 };
const STICK_MAX = 80;
const TRIGGER_MAX = 140;

const IDLE = "rgba(255, 255, 255, 0.3)";
const GREY = "#e9e4f5";
const GREEN = "#3fd49a";
const RED = "#ff7a7a";
const YELLOW = "#ffd84d";
const PURPLE = "#a78bfa";

const octagon = (cx: number, cy: number, r: number) =>
  Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

function Stick({ cx, cy, gate, knob, x, y, color }: { cx: number; cy: number; gate: number; knob: number; x: number; y: number; color: string }) {
  const isMoved = x !== 0 || y !== 0;
  const kx = cx + (x / STICK_MAX) * (gate - 3);
  const ky = cy - (y / STICK_MAX) * (gate - 3);
  return (
    <>
      <polygon points={octagon(cx, cy, gate)} fill="none" stroke={IDLE} strokeWidth={1.5} strokeLinejoin="round" />
      <line x1={cx} y1={cy} x2={kx} y2={ky} stroke={color} strokeWidth={2.5} strokeLinecap="round" opacity={isMoved ? 0.6 : 0} />
      <circle cx={kx} cy={ky} r={knob} fill={color} opacity={isMoved ? 1 : 0.4} />
    </>
  );
}

/** What a player is holding on one frame, laid out like a GameCube controller. */
export function Controller({ input, label }: { input: ControllerInput; label: string }) {
  const [buttons, x, y, cx, cy, trigger] = input;
  const look = (name: keyof typeof BUTTON, color: string) => {
    const isDown = (buttons & BUTTON[name]) !== 0;
    return { "data-button": name, "data-down": isDown, fill: isDown ? color : "none", stroke: isDown ? color : IDLE, strokeWidth: 1.5 };
  };
  return (
    <svg width={168} height={88} viewBox="0 0 168 88" role="img" aria-label={label} style={{ display: "block" }}>
      <rect x={12} y={10} width={36} height={8} rx={4} {...look("l", GREY)} />
      <rect x={120} y={10} width={36} height={8} rx={4} {...look("r", GREY)} />
      {/* How far a trigger is pressed. The recording doesn't say which one. */}
      <rect x={56} y={12.5} width={56} height={3} rx={1.5} fill={IDLE} opacity={0.5} />
      <rect x={56} y={12.5} width={56 * Math.min(1, trigger / TRIGGER_MAX)} height={3} rx={1.5} fill={GREY} />
      <Stick cx={36} cy={54} gate={20} knob={9} x={x} y={y} color={GREY} />
      <Stick cx={82} cy={64} gate={14} knob={6} x={cx} y={cy} color={YELLOW} />
      <rect x={132} y={24} width={24} height={6} rx={3} {...look("z", PURPLE)} />
      <circle cx={128} cy={58} r={11} {...look("a", GREEN)} />
      <circle cx={107} cy={70} r={6.5} {...look("b", RED)} />
      <ellipse cx={148} cy={55} rx={5} ry={9.5} transform="rotate(14 148 55)" {...look("x", GREY)} />
      <ellipse cx={122} cy={38.5} rx={9.5} ry={5} transform="rotate(-18 122 38.5)" {...look("y", GREY)} />
    </svg>
  );
}

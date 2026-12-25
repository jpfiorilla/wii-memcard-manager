import type { Scene, SceneFrame } from "@/vite-env";
import example from "./example.json";

/** The example is kept at 20 frames a second to stay small; scenes play at 60. */
const STEPS = 3;
const MARTH = 9;
const FOX = 1;

type Sprite = [outline: number, x: number, y: number, scale: number, turn: number, you: number, ...shield: number[]];
type Moment = { s: Sprite[]; p: [number, number] };
const moments = example.frames as unknown as Moment[];

const between = (a: number, b: number, t: number) => a + (b - a) * t;

function frameAt(i: number, t: number): SceneFrame {
  const now = moments[i];
  const next = moments[Math.min(i + 1, moments.length - 1)];
  return {
    percents: now.p,
    sprites: now.s.map(([o, x0, y0, scale, turn, you, ...shield], n) => {
      const x = between(x0, next.s[n]?.[1] ?? x0, t);
      const y = between(y0, next.s[n]?.[2] ?? y0, t);
      const spin = turn ? ` translate(0 8) rotate(${turn}) translate(0 -8)` : "";
      return {
        o,
        x,
        y,
        you: Boolean(you),
        t: `translate(${x} ${y})${spin} scale(${scale * 0.1} ${-Math.abs(scale) * 0.1}) translate(-500 -500)`,
        ...(shield.length === 3 && { shield: shield as [number, number, number] }),
      };
    }),
  };
}

const base = { stage: example.stage, hmn: MARTH, cpu: FOX, hmnCostume: 0, cpuCostume: 0, outlines: example.outlines };
const still = (i: number): Scene => ({ ...base, frames: [frameAt(i, 0)] });

/** One real moment, three ways: during the game, when the button is pressed, and played again. */
export const example3 = {
  game: still(20),
  press: still(moments.length - 1),
  again: { ...base, frames: moments.flatMap((_, i) => Array.from({ length: STEPS }, (_, n) => frameAt(i, n / STEPS))) } satisfies Scene,
};

/**
 * Pokemon Stadium's transformations: what there is to stand on, from the stage's own collision, and how it comes and goes.
 * Every one is a single shape that's stretched up out of the floor, so how tall it is and how far down says it all. Checked against
 * everyone who stood on it in 19 games: docs/stories/stadium.md.
 */
import type { Platform } from "./stages";

export type Form = "normal" | "fire" | "grass" | "rock" | "water";
/** One of them, how tall it is (1 is all of it), and how far under the floor it starts. `turn` is how far the windmill has turned, in degrees. */
export type Standing = { form: Form; tall: number; down?: number; turn?: number };

type Point = [x: number, y: number];
type FormShape = {
  surface: string;
  /** What you can't go through, left to right. It goes down to `PIT`. */
  ground: Point[];
  platforms: Platform[];
  /** Ones that aren't flat. */
  slopes?: Point[][];
};

export const STADIUM = 3;
/** The middle of the stage without any of them on it goes down to here, this far to each side. */
export const PIT = { depth: -5, reach: 70 };

export const FORMS: Record<Form, FormShape> = {
  normal: { surface: "#2f7346", ground: [[-70, 0], [70, 0]], platforms: [[-55, -25, 25], [25, 55, 25]] },
  fire: {
    surface: "#8a4a30",
    ground: [
      [-70, 0], [-65, 2.5], [-48, 2.5], [-45, 5.5], [-45, 8.5], [-46.5, 11.5], [-49.5, 14.5], [-57, 19], [-60, 23.5], [-62.25, 37.75],
      [-54.25, 37.75], [-52.5, 29.5], [-49.5, 26.5], [-40.5, 23.5], [-37.5, 20.5], [-36, 20.5], [-33, 26.5], [-33, 50],
      [-24, 50], [-24, 5.5], [-21, 2.5], [-20, 2.5], [-10, -4], [5, -4], [12.25, 4.5], [54.25, 4.5], [56.75, 2.5], [67.375, 2.5], [74, -0.75],
    ],
    platforms: [[-78, -62.25, 37.75], [-54.25, -48, 37.75], [7.75, 53.75, 26]],
  },
  grass: {
    surface: "#4f8a3a",
    ground: [[-76.5, -0.75], [-70, 2.5], [-25, 2.5], [-20, -1], [-10, -1], [-7.5, 0], [20, 0], [25, 5], [70, 5], [76.5, -1.5]],
    platforms: [[-33.75, -3.75, 53], [-15.75, 14.25, 29.25]],
    slopes: [[[32.75, 26], [34.75, 30], [42, 31], [49.25, 30], [51.25, 26]]],
  },
  rock: {
    surface: "#7d6b4f",
    ground: [
      [-74.5, -2], [-77.25, 18], [-74.75, 24], [-74.75, 69], [-67.75, 69], [-67.75, 75], [-56, 75], [-46.75, 72], [-42, 69], [-32.75, 48], [-32.75, 28.5],
      [-28, 16.5], [-28, 1.5], [-25.25, 0], [-5, 0], [-3.75, 12.75], [-3.75, 27.75], [-1.25, 27.75], [-1.25, 21.5], [19.25, 0], [56, 0], [77.25, -2.25],
    ],
    platforms: [[-35.5, -19.75, 52.5], [-31.5, -15, 21], [-1.25, 22.5, 27.75]],
    slopes: [[[-4, 42.75], [21.25, 49.5]]],
  },
  water: {
    surface: "#36718f",
    ground: [
      [-70, 0], [-67.5, 0], [-52.75, 5], [-21.75, 5], [-5.5, -4.5], [16.75, -4.5], [17.75, -3.5], [22.25, -3.5], [23.25, -4.5],
      [51.75, -4.5], [52.75, -3.5], [57.25, -3.5], [58.25, -4.5], [65, -4.5], [70, 0],
    ],
    platforms: [[7.5, 32.5, 20], [42.5, 67.5, 35]],
  },
};

/** Four sails around a middle that you can stand on as they go by. */
export const MILL = { x: -45, y: 51, reach: 40, thick: 2, hub: 3.5 };

/** Lower than this and it's as good as gone. */
const UNDER = 0.9;

/** Flat things to stand on, where they are at that moment. */
export const platformsOf = (standing: Standing[]): Platform[] =>
  standing.flatMap(({ form, tall, down = 0 }) => FORMS[form].platforms.map(([l, r, y]): Platform => [l, r, y * tall - down])).filter(([, , y]) => y > UNDER);

/** Every height there's a floor at, there: the ground, and the tops of what stands up from it. */
export function floorsAt(standing: Standing[], x: number): number[] {
  const ups = standing.flatMap(({ form, tall, down = 0 }) => {
    const { ground } = FORMS[form];
    return ground.slice(1).flatMap(([bx, by], i) => {
      const [ax, ay] = ground[i];
      return bx > ax && x >= ax && x <= bx ? [(ay + ((by - ay) * (x - ax)) / (bx - ax)) * tall - down] : [];
    });
  });
  return Math.abs(x) >= PIT.reach ? [0, ...ups] : ups;
}

/** Stage outlines from Slippi Lab (MIT, see electron/main/preview/SLIPPILAB-LICENSE), in game units. */
import { floorsAt, type Standing } from "./stadium";

/** The real stage's colors, dimmed to sit in the app, so you know the stage at a glance. */
type StageColors = {
  sky: string;
  /** What you stand on: grass, water, trim. */
  surface: string;
  body: string;
  platforms: string;
};

export type Platform = [left: number, right: number, height: number];

export type StageShape = {
  colors: StageColors;
  ground: string;
  platforms: Platform[];
  /** Platform heights change during a match, so these are only where they start. Replays say where they were. */
  moving?: boolean;
};

type Moment = { platforms?: Platform[]; randall?: Platform; stadium?: Standing[] };

/** What there is to stand on besides the stage itself. Platforms that move are left out when it isn't known where they were. */
export function platformsOn(stage: number, moment: Moment = {}): Platform[] {
  const platforms = moment.platforms ?? (STAGES[stage]?.moving ? [] : (STAGES[stage]?.platforms ?? []));
  return moment.randall ? [...platforms, moment.randall] : platforms;
}

/** The heights of the stage itself there, without its platforms. Only Pokemon Stadium has any but 0. */
export const floorsOn = (moment: Moment = {}, x: number): number[] => (moment.stadium ? floorsAt(moment.stadium, x) : [0]);

/** Where whoever stands there would run out of ground, or null when it can't be told. */
export function groundUnder(stage: number, x: number, y: number, moment?: Moment): [left: number, right: number] | null {
  const shape = STAGES[stage];
  if (!shape) return null;
  const platform = platformsOn(stage, moment).find(([left, right, height]) => x >= left - 1 && x <= right + 1 && Math.abs(y - height) < 1);
  if (platform) return [platform[0], platform[1]];
  const isOnFloor = y < 5 || floorsOn(moment, x).some((height) => Math.abs(y - height) < 1);
  const corners = shape.ground.split(" ").map((p) => p.split(",").map(Number));
  const across = corners.filter(([, cy]) => cy > -6).map(([cx]) => cx);
  return isOnFloor && across.length ? [Math.min(...across), Math.max(...across)] : null;
}

/** Keyed by Melee's external stage id. */
export const STAGES: Record<number, StageShape> = {
  // Fountain of Dreams
  2: {
    colors: { sky: "#24132e", surface: "#80afb1", body: "#4f4768", platforms: "#b6aacd" },
    ground:
      "-63.33,.62 -53.5,.62 -51,0 51,0 53.5,.62 63.33,.62 63.35,-4.5 59.33,-15 56.9,-19.5 55,-27 52,-32 48,-38 41,-42 19,-49.5 13,-54.5 10,-62 8.8,-72 8.8,-150 -8.8,-150 -8.8,-72 -10,-62 -13,-54.5 -19,-49.5 -41,-42 -48,-38 -52,-32 -55,-27 -56.9,-19.5 -59.33,-15 -63.35,-4.5",
    platforms: [
      [-49.5, -21, 16.125],
      [21, 49.5, 22.125],
      [-14.25, 14.25, 42.75],
    ],
    moving: true,
  },
  // Pokemon Stadium
  3: {
    colors: { sky: "#182529", surface: "#2f7346", body: "#3f4344", platforms: "#9fa6a7" },
    ground:
      "87.75,0 87.75,-4 73.75,-15 73.75,-17.75 60,-17.75 60,-38 15,-60 15,-112 -15,-112 -15,-60 -60,-38 -60,-17.75 -73.75,-17.75 -73.75,-15 -87.75,-4 -87.75,0",
    platforms: [
      [-55, -25, 25],
      [25, 55, 25],
    ],
  },
  // Yoshi's Story
  8: {
    colors: { sky: "#1c4256", surface: "#687e3d", body: "#6e3f30", platforms: "#ad6c64" },
    ground:
      "-54,-91 -54,-47 -53,-46 -53,-31 -54,-30 -54,-28 -53,-27 -53,-12 -54,-11 -55,-8 -56,-7 -56,-3.5 -39,0 39,0 56,-3.5 56,-7 55,-8 54,-11 53,-12 53,-27 54,-28 54,-30 53,-31 53,-46 54,-47 54,-91",
    platforms: [
      [-59.5, -28, 23.45],
      [28, 59.5, 23.45],
      [-15.75, 15.75, 42],
    ],
  },
  // Dream Land
  28: {
    colors: { sky: "#22406e", surface: "#397243", body: "#614326", platforms: "#aa8c6a" },
    ground: "-76.5,-11 -77.25,0 77.25,0 76.5,-11 65.75,-36 -65.75,-36",
    platforms: [
      [-61.393, -31.725, 30.142],
      [31.704, 63.075, 30.243],
      [-19.018, 19.017, 51.425],
    ],
  },
  // Battlefield
  31: {
    colors: { sky: "#0d0a13", surface: "#7657a3", body: "#443060", platforms: "#a48fcf" },
    ground:
      "-68.4,0 68.4,0 65,-6 36,-19 39,-21 33,-25 30,-29 29,-35 10,-40 10,-30 -10,-30 -10,-40 -29,-35 -30,-29 -33,-25 -39,-21 -36,-19 -65,-6",
    platforms: [
      [-57.6, -20, 27.2],
      [20, 57.6, 27.2],
      [-18.8, 18.8, 54.4],
    ],
  },
  // Final Destination
  32: {
    colors: { sky: "#181644", surface: "#85468f", body: "#303448", platforms: "#a398ba" },
    ground:
      "-85.6,0 85.6,0 85.6,-10 65,-20 65,-30 60,-47 50,-55 45,-56 -45,-56 -50,-55 -60,-47 -65,-30 -65,-20 -85.6,-10",
    platforms: [],
  },
};

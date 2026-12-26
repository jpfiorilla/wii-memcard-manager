/**
 * Hitstun, for drawing it on the characters: how much is left, where a launch goes from here, and everywhere DI could have
 * sent it. Pure. The stories are in docs/stories/hitstun.md.
 */
import type { FrameState, Scene, SceneSprite } from "@/vite-env";
import type { Point, Who } from "./marks";
import { STAGES } from "./stages";

/** Tumble starts at this much hitstun. Less than that doesn't send anyone. */
const TUMBLE = 32;
/** About the middle of a body, where a launch is followed from. */
export const MIDDLE = 8;

/** Gravity and fall speed by CKIND, from SmashWiki. */
const AIR: [gravity: number, fallSpeed: number][] = [
  [0.13, 2.9], // Falcon
  [0.1, 2.4], // DK
  [0.23, 2.8], // Fox
  [0.095, 1.7], // G&W
  [0.08, 1.6], // Kirby
  [0.13, 1.9], // Bowser
  [0.11, 2.13], // Link
  [0.069, 1.6], // Luigi
  [0.095, 1.7], // Mario
  [0.085, 2.2], // Marth
  [0.082, 1.5], // Mewtwo
  [0.09, 1.83], // Ness
  [0.08, 1.5], // Peach
  [0.11, 1.9], // Pikachu
  [0.1, 1.6], // ICs
  [0.064, 1.3], // Puff
  [0.066, 1.4], // Samus
  [0.093, 1.93], // Yoshi
  [0.073, 1.4], // Zelda
  [0.12, 2.13], // Sheik
  [0.17, 3.1], // Falco
  [0.11, 2.13], // Young Link
  [0.095, 1.7], // Doc
  [0.114, 2.4], // Roy
  [0.11, 1.9], // Pichu
  [0.13, 2], // Ganon
];
/** What a launch loses each frame. */
const DECAY = 0.051;
/** The most DI can turn a launch, in degrees. */
const MOST_DI = 18;
/** Stick values go to 80, and less than this is nothing. */
const STICK = { most: 80, deadzone: 23 };

/** How much of their hitstun is left, from 1 to 0. All of it in hitlag, where it hasn't started. */
export function hitstunLeft(state: FrameState | undefined, at: number): number {
  if (state?.kind !== "hitstun" || !state.length) return 0;
  const count = state.counts[at - state.from] ?? state.length;
  return Math.max(0, Math.min(1, 1 - count / state.length));
}

/** `go` is the first frame out of hitlag, and `to` the first after hitstun. */
export type Launch = { who: Who; go: number; to: number; length: number };

const spriteOf = (scene: Scene, who: Who, at: number): SceneSprite | undefined => scene.frames[at]?.sprites.find((s) => s.you === (who === "you") && !s.follower && !s.isGone);
const middle = (s: SceneSprite): Point => [s.x, s.y + MIDDLE];

const found = new WeakMap<Scene, Launch[]>();
/** Every hit that sent someone. */
export function launchesOf(scene: Scene): Launch[] {
  const known = found.get(scene);
  if (known) return known;
  const launches = (scene.states ?? []).flatMap((states, i) =>
    states.flatMap((s): Launch[] => {
      if (s.kind !== "hitstun" || !s.length || s.length < TUMBLE) return [];
      const lag = s.counts.findIndex((n) => n > 0);
      return lag < 0 ? [] : [{ who: i ? "them" : "you", go: s.from + lag, to: s.to, length: s.length }];
    }),
  );
  found.set(scene, launches);
  return launches;
}

/** Frames a puff lasts, and how often there's one. */
const PUFF = { lasts: 34, every: 2 };
export type Puff = { at: Point; size: number; opacity: number };

/** The trail behind whoever got sent. Harder hits leave more of it, and it hangs around for a bit after. */
export function smokeAt(scene: Scene, at: number): Puff[] {
  return launchesOf(scene).flatMap(({ who, go, to, length }) => {
    if (at < go || at > to + PUFF.lasts) return [];
    const hard = Math.min(1.7, length / 40);
    const puffs: Puff[] = [];
    for (let k = go; k < Math.min(at, to); k += PUFF.every) {
      const age = at - k;
      const s = spriteOf(scene, who, k);
      if (!s || age >= PUFF.lasts) continue;
      const [x, y] = middle(s);
      // Each a little off the line, always the same way.
      puffs.push({ at: [x + Math.sin(k * 2.4) * 1.3, y + Math.cos(k * 1.7) * 1.3], size: (2.2 + Math.min(age, 14) * 0.17) * hard, opacity: 0.62 * (1 - age / PUFF.lasts) });
    }
    return puffs;
  });
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const degreesOf = (x: number, y: number) => (Math.atan2(y, x) * 180) / Math.PI;

/** How far a stick turns a launch: most when it's straight across it. */
function turnedBy(stick: Point, launch: number): number {
  const [x, y] = stick;
  const pushed = Math.min(1, Math.hypot(x, y) / STICK.most);
  const across = pushed * Math.sin(radians(degreesOf(x, y) - launch));
  return MOST_DI * Math.sign(across) * across ** 2;
}

/** Further off than this from where they really went, and something else got in the way: a platform, a wall, a ledge. */
const TRUSTED = 3;

/** Tucked up in the air, their feet are above where the game says they are, so that goes this far under the floor before they land. */
const SINK = 4.5;

/** Every way DI could have sent them, from the least turned to the most, each up to the first frame they can act. */
export type DiRange = Point[][];

/** Null when it can't be worked out. */
export function diRange(scene: Scene, { who, go, to }: Launch): DiRange | null {
  const air = AIR[who === "you" ? scene.hmn : scene.cpu];
  const [start, a, b, last] = [go, go + 1, go + 2, to].map((k) => spriteOf(scene, who, k));
  const input = scene.frames[Math.max(0, go - 1)]?.inputs?.[who === "you" ? 0 : 1];
  if (!air || !start || !a || !b || !last || !input || to - go < 4) return null;
  const [gravity, fallSpeed] = air;
  // The first step can have ASDI in it, so the launch is what comes after. Gravity has pulled twice by then.
  const vx = b.x - a.x;
  const vy = b.y - a.y + gravity * 2;
  const speed = Math.hypot(vx, vy) + DECAY;
  const went = degreesOf(vx, vy);
  const stick: Point = Math.hypot(input[1], input[2]) < STICK.deadzone ? [0, 0] : [input[1], input[2]];
  // The way it would have gone without DI: what turns into the way it went.
  let plain = went;
  for (let i = 0; i < 12; i++) plain = went - turnedBy(stick, plain);

  const stage = STAGES[scene.stage];
  const edge = stage ? Math.max(...stage.ground.split(" ").map((p) => p.split(",").map(Number)).filter(([, y]) => y > -5).map(([x]) => x)) : 0;
  const fly = (angle: number): Point[] => {
    let kx = Math.cos(radians(angle)) * speed;
    let ky = Math.sin(radians(angle)) * speed;
    let falling = 0;
    let [x, y] = [start.x, start.y];
    const way: Point[] = [[x, y + MIDDLE]];
    for (let k = go; k < to; k++) {
      falling = Math.max(falling - gravity, -fallSpeed);
      const next = y + ky + falling;
      // The floor stops them.
      if (next <= -SINK && y > -SINK && Math.abs(x) <= edge) {
        way.push([x + (kx * (y + SINK)) / (y - next), MIDDLE]);
        break;
      }
      x += kx;
      y = next;
      // Drawn on the floor while they dip, not in it.
      way.push([x, (Math.abs(x) <= edge && y > -SINK ? Math.max(0, y) : y) + MIDDLE]);
      const now = Math.hypot(kx, ky);
      const slower = now ? Math.max(0, now - DECAY) / now : 0;
      kx *= slower;
      ky *= slower;
    }
    return way;
  };
  const [endX, endY] = fly(went).at(-1)!;
  if (Math.hypot(endX - last.x, endY - MIDDLE - last.y) > TRUSTED) return null;
  return Array.from({ length: 19 }, (_, i) => fly(plain - MOST_DI + i * 2));
}

export type Ahead = {
  launch: Launch;
  /** The rest of the way they went. */
  path: Point[];
  /** Every tenth frame before they can act, counting back. */
  tens: Point[];
  /** Them on the first frame after. */
  then: SceneSprite | null;
  label: string;
  range: DiRange | null;
};

const ranges = new WeakMap<Launch, DiRange | null>();

/** What's still to come for everyone who is being sent on this frame, hitlag included. */
export function aheadAt(scene: Scene, at: number): Ahead[] {
  return launchesOf(scene).flatMap((launch): Ahead[] => {
    const { who, go, to, length } = launch;
    const states = scene.states![who === "you" ? 0 : 1];
    const state = states.find((s) => s.to === to && s.kind === "hitstun")!;
    if (at < state.from || at >= to || to - go < 3) return [];
    const from = Math.max(at, go);
    const spots = Array.from({ length: to - from + 1 }, (_, i) => spriteOf(scene, who, from + i));
    const path = spots.flatMap((s) => (s ? [middle(s)] : []));
    const tens: Point[] = [];
    for (let k = to - 10; k > from + 4; k -= 10) {
      const s = spots[k - from];
      if (s) tens.push(middle(s));
    }
    const next = states.find((s) => s.from === to);
    const isWhole = (state.counts.at(-1) ?? 0) >= length - 1;
    const what = next?.kind === "hitstun" ? "Hit again" : isWhole ? "Can act" : (next?.name ?? "Can act");
    if (!ranges.has(launch)) ranges.set(launch, diRange(scene, launch));
    return [{ launch, path, tens, then: spots.at(-1) ?? null, label: `${what} ${to + 1}`, range: ranges.get(launch)! }];
  });
}

/** Everything that has to be in the picture for it. */
export const roomFor = (ahead: Ahead[]): Point[] =>
  ahead.flatMap(({ path, then, range }) => [...path, ...(then ? ([[then.x - 14, then.y - 9], [then.x + 14, then.y + 20]] as Point[]) : []), ...(range ?? []).flat().map(([x, y]): Point => [x, y + 6])]);

/** How many numbers each kind of piece takes. The last two are where it ends, except for h and v. */
const TAKES: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7 };

/** Where every piece of an outline ends. They're short, so that's as good as its shape. */
function cornersOf(outline: string): Point[] {
  const corners: Point[] = [];
  let [x, y] = [0, 0];
  let start: Point = [0, 0];
  for (const [, letter, numbers] of outline.matchAll(/([a-z])([^a-z]*)/gi)) {
    const kind = letter.toLowerCase();
    if (kind === "z") [x, y] = start;
    const takes = TAKES[kind];
    if (!takes) continue;
    const next = /-?(?:\d*\.\d+|\d+)/y;
    /** An arc has two flags that can be written up against what follows, like "01.5". */
    const flag = /[01]/y;
    let at = 0;
    const read = (isFlag: boolean) => {
      while (at < numbers.length && /[\s,]/.test(numbers[at])) at++;
      const form = isFlag ? flag : next;
      form.lastIndex = at;
      const m = form.exec(numbers);
      if (m) at = form.lastIndex;
      return m ? Number(m[0]) : null;
    };
    const [ox, oy] = letter === kind ? [1, 1] : [0, 0];
    for (let isFirst = true; ; isFirst = false) {
      const n = Array.from({ length: takes }, (_, i) => read(kind === "a" && (i === 3 || i === 4)));
      if (n.some((v) => v === null)) break;
      const [a, b] = n.slice(-2) as number[];
      if (kind === "h") x = a + ox * x;
      else if (kind === "v") y = a + oy * y;
      else [x, y] = [a + ox * x, b + oy * y];
      if (kind === "m" && isFirst) start = [x, y];
      corners.push([x, y]);
    }
  }
  return corners;
}

const corners = new Map<string, Point[]>();
/** How low and how high a sprite reaches (`t` is made in electron/main/preview/scene.ts), to drain it straight down however it's turned. */
export function reachOf(outline: string, t: string): [bottom: number, top: number] | null {
  const place = /^translate\(\S+ (\S+)\)(?: rotate\((\S+) 0 8\))? scale\((\S+) (\S+)\)/.exec(t);
  if (!place) return null;
  if (!corners.has(outline)) corners.set(outline, cornersOf(outline));
  const [y, turn, sx, sy] = place.slice(1).map((n) => Number(n ?? 0));
  const [sin, cos] = [Math.sin(radians(turn)), Math.cos(radians(turn))];
  let [bottom, top] = [Infinity, -Infinity];
  for (const [px, py] of corners.get(outline)!) {
    const at = y + MIDDLE + (px - 500) * 0.1 * sx * sin + ((500 - py) * 0.1 * sy - MIDDLE) * cos;
    if (at < bottom) bottom = at;
    if (at > top) top = at;
  }
  return bottom < top ? [bottom, top] : null;
}

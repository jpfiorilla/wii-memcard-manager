/**
 * Hitstun and shieldstun, for drawing them on the characters: how much is left, where they go from here, and everywhere DI
 * could have sent them. Pure. The stories are in docs/stories/hitstun.md and shieldstun.md.
 */
import type { FrameState, Scene, SceneSprite } from "@/vite-env";
import type { Point, Who } from "./marks";
import { STAGES } from "./stages";

/** Tumble starts at this much hitstun, and always sends them. */
const TUMBLE = 32;
/** Lighter hits that leave them on the floor don't change their height by more than this, even on a slope. There's no DI on those. */
const OFF_THE_FLOOR = 2;
/** About the middle of a body, where a launch is followed from. */
export const MIDDLE = 8;

/** Gravity and fall speed by CKIND, from SmashWiki. */
export const AIR: [gravity: number, fallSpeed: number][] = [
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
/** Stick values go to 80. Each way on its own is nothing until it's over 28%, like the game has it. */
const STICK = { most: 80, deadzone: 23 };
const held = (n: number) => (Math.abs(n) < STICK.deadzone ? 0 : n);

export type Stun = "hitstun" | "shieldstun";

/** What they're stuck in and how much of it is left, from 1 to 0. All of it in hitlag, where it hasn't started. */
export function stunLeft(state: FrameState | undefined, at: number): { stun: Stun; left: number } | null {
  if (!state || (state.kind !== "hitstun" && state.kind !== "shieldstun")) return null;
  // Not every shieldstun says how long it is, but it's over when they're out of it. Its last frame counts, so there's still some left on it.
  const length = state.kind === "hitstun" ? state.length : (state.length ?? state.counts[state.counts.length - 1]) + 1;
  if (!length) return null;
  const count = state.counts[at - state.from] ?? length;
  return { stun: state.kind, left: Math.max(0, Math.min(1, 1 - count / length)) };
}

/** Someone being sent, or pushed back in shield. `go` is the first frame out of hitlag, and `to` the first they're out of it. */
export type Launch = { stun: Stun; who: Who; go: number; to: number; length: number };

const spriteOf = (scene: Scene, who: Who, at: number): SceneSprite | undefined => scene.frames[at]?.sprites.find((s) => s.you === (who === "you") && !s.follower && !s.isGone);
const middle = (s: SceneSprite): Point => [s.x, s.y + MIDDLE];

/** Sent less far than this, and where they end up would be drawn right on top of them. */
const FAR_ENOUGH = 10;
/** Whether a hit too light to tumble still put them in the air, and far enough to be worth showing. */
function isSent(scene: Scene, who: Who, go: number, to: number): boolean {
  const spots = Array.from({ length: to - go + 1 }, (_, i) => spriteOf(scene, who, go + i)).filter((s) => s !== undefined);
  if (spots.length < 2) return false;
  const heights = spots.map((s) => s.y);
  const rise = Math.max(...heights) - Math.min(...heights);
  return rise > OFF_THE_FLOOR && Math.max(rise, Math.abs(spots.at(-1)!.x - spots[0].x)) >= FAR_ENOUGH;
}

const found = new WeakMap<Scene, Launch[]>();

/** Every hit that sent someone, on them or on their shield. */
export function launchesOf(scene: Scene): Launch[] {
  const known = found.get(scene);
  if (known) return known;
  const launches = (scene.states ?? []).flatMap((states, i) =>
    states.flatMap((s): Launch[] => {
      const who = i ? "them" : "you";
      const lag = s.counts.findIndex((n) => n > 0);
      if (lag < 0) return [];
      const [go, to] = [s.from + lag, s.to];
      if (s.kind === "shieldstun") {
        const [start, end] = [spriteOf(scene, who, go), spriteOf(scene, who, to)];
        return start && end && Math.abs(end.x - start.x) >= FAR_ENOUGH ? [{ stun: s.kind, who, go, to, length: to - go }] : [];
      }
      return s.kind === "hitstun" && s.length && (s.length >= TUMBLE || isSent(scene, who, go, to)) ? [{ stun: s.kind, who, go, to, length: s.length }] : [];
    }),
  );
  found.set(scene, launches);
  return launches;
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

/** A throw has no hitlag, so they're moving on its first frame, one before the count starts. */
const isThrow = (scene: Scene, { who, go, to }: Launch) => !scene.states![who === "you" ? 0 : 1].some((s) => s.to === to && s.from < go - 1);

/** The control stick on the last frame before they move, the only one DI is read from: ftCo_Damage_OnExitHitlag in the game's code. */
function heldAt(scene: Scene, launch: Launch): Point | null {
  const at = launch.go - (isThrow(scene, launch) ? 2 : 1);
  const input = scene.frames[Math.max(0, at)]?.inputs?.[launch.who === "you" ? 0 : 1];
  return input ? [held(input[1]), held(input[2])] : null;
}

/** The range, and the way they'd have gone without DI in degrees. Null when it can't be worked out. */
function diRange(scene: Scene, launch: Launch): { range: DiRange; plain: number } | null {
  const { stun, who, go, to } = launch;
  if (stun === "shieldstun") return null;
  const air = AIR[who === "you" ? scene.hmn : scene.cpu];
  const [start, a, b, last] = [go, go + 1, go + 2, to - 1].map((k) => spriteOf(scene, who, k));
  const stick = heldAt(scene, launch);
  if (!air || !start || !a || !b || !last || !stick || to - go < 4) return null;
  const [gravity, fallSpeed] = air;
  // Gravity has already pulled once on the first frame they move, and `go` is the one after that for a throw.
  const pulled = gravity * (isThrow(scene, launch) ? 2 : 1);
  // The first step can have ASDI in it, so the launch is what comes after.
  const vx = b.x - a.x;
  const vy = b.y - a.y + pulled + gravity * 2;
  const speed = Math.hypot(vx, vy) + DECAY;
  const went = degreesOf(vx, vy);
  // The way it would have gone without DI: what turns into the way it went.
  let plain = went;
  for (let i = 0; i < 12; i++) plain = went - turnedBy(stick, plain);

  const stage = STAGES[scene.stage];
  const edge = stage ? Math.max(...stage.ground.split(" ").map((p) => p.split(",").map(Number)).filter(([, y]) => y > -5).map(([x]) => x)) : 0;
  // Drawn on the floor while they dip, not in it.
  const onFloor = (x: number, y: number) => (Math.abs(x) <= edge && y > -SINK ? Math.max(0, y) : y);
  const fly = (angle: number): Point[] => {
    let kx = Math.cos(radians(angle)) * speed;
    let ky = Math.sin(radians(angle)) * speed;
    let falling = -pulled;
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
      way.push([x, onFloor(x, y) + MIDDLE]);
      const now = Math.hypot(kx, ky);
      const slower = now ? Math.max(0, now - DECAY) / now : 0;
      kx *= slower;
      ky *= slower;
    }
    return way;
  };
  // The frame before they can act, since on the next one they may have jumped or been hit again.
  const way = fly(went);
  const [endX, endY] = way[Math.min(way.length - 1, to - 1 - go)];
  if (Math.hypot(endX - last.x, endY - MIDDLE - onFloor(last.x, last.y)) > TRUSTED) return null;
  return { plain, range: Array.from({ length: 19 }, (_, i) => fly(plain - MOST_DI + i * 2)) };
}

export type Ahead = {
  launch: Launch;
  /** The rest of the way they went. */
  path: Point[];
  /** Every tenth frame before they can act, counting back. */
  tens: Point[];
  /** Them on the first frame after, or lying where they hit the floor. */
  then: Pick<SceneSprite, "o" | "t" | "x" | "y"> | null;
  /** They hit the floor before they did anything, so it's a tech or a missed one. */
  isDown: boolean;
  range: DiRange | null;
  /** What they held for DI, and the way it'd have gone without any, in degrees. Holding straight across that is the most DI. */
  held: { stick: Point; plain: number | null } | null;
};

const ranges = new WeakMap<Launch, ReturnType<typeof diRange>>();

/** What's still to come for everyone who is being sent on this frame, hitlag included. */
export function aheadAt(scene: Scene, at: number): Ahead[] {
  return launchesOf(scene).flatMap((launch): Ahead[] => {
    const { who, go, to } = launch;
    const states = scene.states![who === "you" ? 0 : 1];
    const state = states.find((s) => s.to === to && s.kind === launch.stun)!;
    if (at < state.from || at >= to || to - go < 3) return [];
    const from = Math.max(at, go);
    // The floor can be a few frames further on than their hitstun.
    const { down } = state;
    const spots = Array.from({ length: (down?.at ?? to) - from + 1 }, (_, i) => spriteOf(scene, who, from + i));
    const path = spots.flatMap((s) => (s ? [middle(s)] : []));
    const last = spots.at(-1) ?? null;
    const then = down && last ? { o: down.o, t: `translate(${last.x} ${last.y}) ${down.t}`, x: last.x, y: last.y } : last;
    const tens: Point[] = [];
    for (let k = to - 10; k > from + 4; k -= 10) {
      const s = spots[k - from];
      if (s) tens.push(middle(s));
    }
    if (!ranges.has(launch)) ranges.set(launch, diRange(scene, launch));
    const di = ranges.get(launch) ?? null;
    const stick = launch.stun === "hitstun" ? heldAt(scene, launch) : null;
    return [{ launch, path, tens, then, isDown: Boolean(down), range: di?.range ?? null, held: stick && { stick, plain: di?.plain ?? null } }];
  });
}

/** The same without shields, which there's no DI out of: for while it plays. */
export const sentAt = (scene: Scene, at: number): Ahead[] => aheadAt(scene, at).filter((a) => a.launch.stun === "hitstun");

const rooms = { bare: new WeakMap<Scene, Point[][]>(), stick: new WeakMap<Scene, Point[][]>() };
/** What should be in the picture on every frame while it plays, with where each launch started first. */
export function roomWhilePlaying(scene: Scene, hasStick = false): Point[][] {
  const kept = rooms[hasStick ? "stick" : "bare"];
  const known = kept.get(scene);
  if (known) return known;
  const room = scene.frames.map((): Point[] => []);
  for (const launch of launchesOf(scene)) {
    if (launch.stun !== "hitstun") continue;
    const all = sentAt(scene, launch.go).filter((a) => a.launch === launch);
    const points = all.length ? [all[0].path[0], ...roomFor(all, hasStick)] : [];
    const from = scene.states![launch.who === "you" ? 0 : 1].find((s) => s.to === launch.to && s.kind === launch.stun)!.from;
    // Both at once keep the first one's start, which is close enough: they're next to each other.
    for (let at = from; at < launch.to && at < room.length; at++) room[at] = [...room[at], ...points];
  }
  kept.set(scene, room);
  return room;
}

/** Clear of a head, for the stick over it. */
const OVER_HEAD = 31;

/** Everything that has to be in the picture for it. */
export const roomFor = (ahead: Ahead[], hasStick = false): Point[] =>
  ahead.flatMap(({ path, then, range, held }) => [...(hasStick && held ? path.map(([x, y]): Point => [x, y + OVER_HEAD - MIDDLE]) : []), ...path, ...(then ? ([[then.x - 14, then.y - 9], [then.x + 14, then.y + 20]] as Point[]) : []), ...(range ?? []).flat().map(([x, y]): Point => [x, y + 6])]);

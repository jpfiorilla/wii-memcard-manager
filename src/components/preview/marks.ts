/**
 * What Claude can point at. It only says what to look at ("height you 61"), and where that is comes from the replay, so
 * a drawing can't end up in the wrong place. Drawn by StageMarks.tsx.
 */
import type { Scene } from "@/vite-env";
import type { Part } from "./part";
import { stateAt } from "./frameCount";
import { STAGES } from "./stages";
import { AERIALS, GROUNDED, SPECIALS, couldStart, movesFor, partOfTry, type Ghost, type Move, type Verdict } from "./tries";

export type Who = "you" | "them";
const PLACES = ["left platform", "right platform", "top platform", "left ledge", "right ledge", "center stage"] as const;
type Place = (typeof PLACES)[number];

/** Frames count from 0 here, and from 1 in what Claude writes. */
export type Mark =
  | { does: "height"; who: Who; at: number }
  | { does: "move"; who: Who; at: number }
  | { does: "at"; who: Who | "both"; at: number }
  | { does: "gap"; way: "up" | "across"; at: number }
  | { does: "path"; who: Who | "both"; from: number; to: number }
  | { does: "launch"; at: number }
  | { does: "spot"; place: Place }
  /** A move that never happened. What it looks like comes from the main process, as a Ghost. */
  | { does: "try"; who: Who; move: Move; at: number };

const MOVES = [...AERIALS, ...GROUNDED, ...SPECIALS];
const WHO = "(you|them)";
const FORMS: [RegExp, (m: string[]) => Mark][] = [
  [new RegExp(`^height ${WHO} (\\d+)$`), (m) => ({ does: "height", who: m[1] as Who, at: +m[2] - 1 })],
  [new RegExp(`^move ${WHO} (\\d+)$`), (m) => ({ does: "move", who: m[1] as Who, at: +m[2] - 1 })],
  [/^at (you|them|both) (\d+)$/, (m) => ({ does: "at", who: m[1] as Who | "both", at: +m[2] - 1 })],
  [/^gap (up|across) (\d+)$/, (m) => ({ does: "gap", way: m[1] as "up" | "across", at: +m[2] - 1 })],
  [/^path (you|them|both) (\d+)-(\d+)$/, (m) => ({ does: "path", who: m[1] as Who | "both", from: +m[2] - 1, to: +m[3] })],
  [/^launch (\d+)$/, (m) => ({ does: "launch", at: +m[1] - 1 })],
  [
    new RegExp(`^try (?:${WHO} )?(${MOVES.join("|")}) (\\d+)$`, "i"),
    (m) => ({ does: "try", who: (m[1] ?? "you") as Who, move: MOVES.find((name) => name.toLowerCase() === m[2])!, at: +m[3] - 1 }),
  ],
  [new RegExp(`^spot (${PLACES.join("|")})$`), (m) => ({ does: "spot", place: m[1] as Place })],
];

/** Null when it's not something that can be drawn. */
export function markFrom(text: string): Mark | null {
  for (const [form, make] of FORMS) {
    const m = form.exec(text.trim().toLowerCase());
    if (m) return make(m);
  }
  return null;
}

/** [words](what to point at), as Claude writes it. */
export const POINTED = /\[([^\][]+)\]\(([^()]+)\)/g;

/** The answer the way it reads, without what the words point at. */
export const withoutMarks = (answer: string) => answer.replace(POINTED, "$1");

/** Frames played on the way to the moment itself: enough to see it coming. */
const RUN_UP = 40;
const LAUNCH = { before: 10, after: 26 };

export type Point = [x: number, y: number];
export type Drawing =
  | { is: "line"; y: number; who: Who; label: string }
  | { is: "ruler"; from: Point; to: Point; isAcross: boolean; label: string }
  /** From a player up to the end of a ruler. */
  | { is: "drop"; from: Point; to: Point; who: Who }
  | { is: "path"; who: Who; points: Point[] }
  | { is: "spot"; at: Point; label: string }
  /** Where a hit landed. */
  | { is: "burst"; at: Point }
  /** Over someone's head. */
  | { is: "player"; who: Who; at: Point; top: number; label: string }
  | { is: "protractor"; at: Point; who: Who; went: number; held: number | null; label: string; /** How much of the way they went is drawn, up to 1. */ done: number };

const spriteOf = (scene: Scene, who: Who, at: number) => scene.frames[at]?.sprites.find((s) => s.you === (who === "you") && !s.follower);
/** About the middle of a body: paths and launches go from there, not from the feet. */
const MIDDLE = 8;

const PARTS: [number, string][] = [[0, ""], [1 / 4, "¼"], [1 / 3, "⅓"], [1 / 2, "½"], [2 / 3, "⅔"], [3 / 4, "¾"], [1, ""]];
const plural = (name: string) => (/s$/.test(name) ? name : /x$/.test(name) ? `${name}es` : `${name}s`);

/** A distance the way you'd say it: "1⅓ Marths". */
export function inBodies(distance: number, height: number, name: string): string {
  const n = distance / height;
  const whole = Math.floor(n);
  const [part, sign] = PARTS.reduce((best, p) => (Math.abs(n - whole - p[0]) < Math.abs(n - whole - best[0]) ? p : best));
  const count = part === 1 ? whole + 1 : whole;
  if (count === 0) return sign ? `${sign} of a ${name}` : "Right there";
  return `${count}${sign} ${count === 1 && !sign ? name : plural(name)}`;
}

function placeOf(scene: Scene, place: Place, now: number): Point | null {
  const stage = STAGES[scene.stage];
  if (!stage) return null;
  if (place === "center stage") return [0, 0];
  if (place.endsWith("ledge")) {
    const edge = Math.max(...stage.ground.split(" ").map((p) => p.split(",").map(Number)).filter(([, y]) => y > -5).map(([x]) => x));
    return [place.startsWith("left") ? -edge : edge, 0];
  }
  const middle = ([l, r]: number[]) => (l + r) / 2;
  const found = (scene.frames[Math.min(now, scene.frames.length - 1)].platforms ?? stage.platforms).find((p) => (place.startsWith("top") ? Math.abs(middle(p)) < 5 : place.startsWith("left") ? middle(p) < -5 : middle(p) > 5));
  return found ? [middle(found), found[2]] : null;
}

const degrees = (x: number, y: number) => (Math.atan2(y, x) * 180) / Math.PI;
/** Less than this on the stick is nothing. */
const DEADZONE = 23;

/** Frames around a move: a little before it, and long enough after it connects to see that it did. */
const MOVE = { before: 12, after: 16 };

const moveAt = (scene: Scene, who: Who, at: number) => {
  const s = scene.states && stateAt(scene.states[who === "you" ? 0 : 1], at);
  return s && { ...s, hitOn: s.connected?.[0]?.[0] };
};

/** The hitbox closest to who it hit. */
function contactOf(scene: Scene, who: Who, at: number): Point | null {
  const them = spriteOf(scene, who === "you" ? "them" : "you", at);
  const boxes = spriteOf(scene, who, at)?.hitboxes ?? [];
  if (!them || !boxes.length) return null;
  const away = ([x, y]: number[]) => Math.hypot(x - them.x, y - them.y - MIDDLE);
  const [x, y] = boxes.reduce((a, b) => (away(b) < away(a) ? b : a));
  return [x, y];
}

type Launch = { who: Who; hit: number; go: number };
/** The hit on or around that frame: who got hit, when, and when they started moving. */
function launchAt(scene: Scene, at: number): Launch | null {
  for (const who of ["them", "you"] as const) {
    const states = scene.states?.[who === "you" ? 0 : 1] ?? [];
    const s = states.find((s) => s.kind === "hitstun" && at >= s.from - 2 && at < s.to);
    if (!s) continue;
    // Hitlag is counted as 0. They can shift in it, so moving isn't the same as going.
    const go = s.counts.findIndex((n) => n > 0);
    if (go >= 0 && spriteOf(scene, who, s.from) && spriteOf(scene, who, s.from + go + 3)) return { who, hit: s.from, go: s.from + go };
  }
  return null;
}

/** Frames the line takes to shoot out. */
const SHOOTS_OUT = 8;

function protractor(scene: Scene, { who, hit, go }: Launch, now: number): Drawing {
  const from = spriteOf(scene, who, hit)!;
  // The first step can be ASDI too, so the direction is what comes after it.
  const a = spriteOf(scene, who, go)!;
  const b = spriteOf(scene, who, go + 3)!;
  const input = scene.frames[Math.max(0, go - 1)].inputs?.[who === "you" ? 0 : 1];
  const held = input && Math.hypot(input[1], input[2]) >= DEADZONE ? degrees(input[1], input[2]) : null;
  const done = Math.max(0, Math.min(1, (now - go + 1) / SHOOTS_OUT));
  return { is: "protractor", at: [from.x, from.y + MIDDLE], who, went: degrees(b.x - a.x, b.y - a.y), held, label: who === "you" ? "You" : "They", done };
}

const bothOr = (who: Who | "both"): Who[] => (who === "both" ? ["you", "them"] : [who]);
/** "Them", with room on both sides. */
const LABEL_WIDTH = 16;

/**
 * Everything to draw for a mark on a frame, in game units, or all of it when there's no frame. It moves with them up to the
 * moment it's about, and stays as it was then. Empty when the clip doesn't have it.
 */
export function drawingsFor(scene: Scene, mark: Mark, now = Infinity): Drawing[] {
  const line = (who: Who, at: number, label: string): Drawing[] => {
    const s = spriteOf(scene, who, at);
    return s ? [{ is: "line", y: s.y, who, label }] : [];
  };
  const pathOf = (who: Who, from: number, to: number): Drawing[] => {
    const points = scene.frames.slice(from, to).flatMap((_, i): Point[] => {
      const s = spriteOf(scene, who, from + i);
      return s ? [[s.x, s.y + MIDDLE]] : [];
    });
    return points.length > 1 ? [{ is: "path", who, points }] : [];
  };
  switch (mark.does) {
    case "move": {
      const s = moveAt(scene, mark.who, mark.at);
      if (!s || now < s.from) return [];
      const on = spriteOf(scene, mark.who, Math.min(now, s.to - 1));
      const contact = s.hitOn !== undefined && now >= s.hitOn ? contactOf(scene, mark.who, s.hitOn) : null;
      return [
        ...(on ? [{ is: "player" as const, who: mark.who, at: [on.x, on.y] as Point, top: on.y + (scene.ruler?.height ?? 20) + 8, label: s.name }] : []),
        ...(contact ? [{ is: "burst" as const, at: contact }] : []),
      ];
    }
    case "at": {
      const height = scene.ruler?.height ?? 20;
      const found = bothOr(mark.who).flatMap((who): Extract<Drawing, { is: "player" }>[] => {
        const s = spriteOf(scene, who, Math.min(now, mark.at));
        return s ? [{ is: "player", who, at: [s.x, s.y], top: s.y + height + 4, label: who === "you" ? "You" : "Them" }] : [];
      });
      const [a, b] = found;
      // Side by side their labels would run into each other, so whoever is higher goes up one.
      if (b && Math.abs(a.at[0] - b.at[0]) < LABEL_WIDTH && Math.abs(a.top - b.top) < LABEL_ROOM) (a.top > b.top ? a : b).top = Math.min(a.top, b.top) + LABEL_ROOM;
      return found;
    }
    case "height":
      // The line waits for them, and they come up to it.
      return [...pathOf(mark.who, Math.max(0, mark.at - RUN_UP), Math.min(now, mark.at) + 1), ...line(mark.who, mark.at, mark.who === "you" ? "You" : "Them")];
    case "gap": {
      const at = Math.min(now, mark.at);
      const you = spriteOf(scene, "you", at);
      const them = spriteOf(scene, "them", at);
      const last = [spriteOf(scene, "you", mark.at), spriteOf(scene, "them", mark.at)].map((s) => s?.x ?? 0);
      const body = scene.ruler;
      if (!you || !them || !body) return [];
      const up = Math.abs(them.y - you.y);
      const across = Math.abs(them.x - you.x);
      if (mark.way === "across") {
        const y = Math.max(you.y, them.y) + body.height + 8;
        return [
          { is: "drop", from: [you.x, you.y], to: [you.x, y], who: "you" },
          { is: "drop", from: [them.x, them.y], to: [them.x, y], who: "them" },
          { is: "ruler", from: [Math.min(you.x, them.x), y], to: [Math.max(you.x, them.x), y], isAcross: true, label: inBodies(across, body.height, body.name) },
        ];
      }
      // On the side with more stage, so the camera has the least to pull back for. Doesn't move while they do.
      const x = last[0] + last[1] > 0 ? Math.min(...last) - RULER_WIDTH - 12 : Math.max(...last) + 24;
      return [...line("you", at, "You"), ...line("them", at, "Them"), { is: "ruler", from: [x, Math.min(you.y, them.y)], to: [x, Math.max(you.y, them.y)], isAcross: false, label: inBodies(up, body.height, body.name) }];
    }
    case "path":
      return bothOr(mark.who).flatMap((who) => pathOf(who, mark.from, Math.min(now + 1, mark.to)));
    case "launch": {
      const found = launchAt(scene, mark.at);
      return found && now >= found.hit ? [protractor(scene, found, now)] : [];
    }
    case "spot": {
      const at = placeOf(scene, mark.place, now);
      return at ? [{ is: "spot", at, label: "Here" }] : [];
    }
    case "try":
      return [];
  }
}

const HOW_IT_WENT: Record<Verdict, string> = { hits: " hits", close: ", too close to say", misses: " misses", shield: " hits shield", unknown: ", no telling" };

/** Over a move that never happened: that it's a what if, and how it went once it's there. */
export function drawingsForGhost(scene: Scene, ghost: Ghost, now = Infinity): Drawing[] {
  if (now < ghost.from) return [];
  const at = Math.min(now, ghost.on);
  // Specials go their own way, so not where they really were.
  const [x, y] = (/^translate\((\S+) ([^)]+)\)/.exec(ghost.frames[at - ghost.from]?.t ?? "") ?? []).slice(1).map(Number);
  if (y === undefined) return [];
  const label = at < ghost.on ? `What if ${ghost.move}` : `${ghost.move}${ghost.isBarely ? " barely" : ""}${HOW_IT_WENT[ghost.verdict]}`;
  return [{ is: "player", who: ghost.who, at: [x, y], top: y + (scene.ruler?.height ?? 20) + 8, label }];
}

/** Whether the clip has it: the frames are in it and there's something to draw. */
export function canDraw(scene: Scene, mark: Mark): boolean {
  const count = scene.frames.length;
  if (mark.does === "try") return movesFor(mark.who === "you" ? scene.hmn : scene.cpu).includes(mark.move) && Boolean(scene.states && couldStart(scene.states[mark.who === "you" ? 0 : 1], mark.move, mark.at));
  const isIn = mark.does === "spot" || (mark.does === "path" ? mark.from >= 0 && mark.to <= count && mark.to - mark.from > 1 : mark.at >= 0 && mark.at < count);
  return isIn && drawingsFor(scene, mark).length > 0;
}

/** From the ruler itself, past the bodies beside it, to the end of its label. */
const RULER_WIDTH = 50;
/** Room a label needs above what it's on. */
const LABEL_ROOM = 12;

/** The camera, pulled back if it has to be for everything drawn to fit. */
export function cameraWith(camera: string, drawings: Drawing[]): string {
  const [x, , width] = camera.split(" ").map(Number);
  const points = drawings.flatMap((d): Point[] => {
    if (d.is === "line") return [[x + width / 2, d.y]];
    if (d.is === "path") return d.points;
    if (d.is === "player") return [[d.at[0] - 10, d.at[1]], [d.at[0] + 10, d.top + 10]];
    if (d.is === "burst") return [d.at];
    if (d.is === "drop") return [d.from, d.to];
    if (d.is === "ruler") return [d.from, d.to, ...(d.isAcross ? [] : [[d.to[0] + RULER_WIDTH, d.to[1]] as Point])];
    if (d.is === "protractor") return [[d.at[0] - 44, d.at[1]], [d.at[0] + 44, d.at[1] + 38]];
    return [[d.at[0] - 10, d.at[1] - 22], [d.at[0] + 10, d.at[1]]];
  });
  return roomyCamera(camera, points);
}

/** The camera, pulled back if it has to be to have these in it. */
export function roomyCamera(camera: string, points: Point[]): string {
  if (!points.length) return camera;
  const [x, y, width, height] = camera.split(" ").map(Number);
  const left = Math.min(x, ...points.map((p) => p[0] - 6));
  const right = Math.max(x + width, ...points.map((p) => p[0] + 6));
  const top = Math.min(y, ...points.map((p) => -p[1] - LABEL_ROOM));
  const bottom = Math.max(y + height, ...points.map((p) => -p[1] + LABEL_ROOM));
  const wide = Math.max(right - left, (bottom - top) * (width / height));
  if (wide <= width) return camera;
  const tall = wide * (height / width);
  return [(left + right - wide) / 2, bottom - tall, wide, tall].map((n) => n.toFixed(2)).join(" ");
}

/** Nothing plays for someone who asked for less motion, so they get the moment itself. */
export const momentOf = ({ to }: Part): Part => ({ from: to - 1, to });

/** What the player plays to show it. A place on the stage doesn't belong to a frame, so that stays where it is. */
export function partFor(scene: Scene, mark: Mark, now: number): Part {
  if (mark.does === "spot") return { from: now, to: now + 1 };
  if (mark.does === "path") return { from: mark.from, to: mark.to };
  if (mark.does === "move") {
    const s = moveAt(scene, mark.who, mark.at);
    if (s) return { from: Math.max(0, s.from - MOVE.before), to: Math.min(scene.frames.length, Math.max(s.from + 2, s.hitOn === undefined ? s.to : s.hitOn + MOVE.after)) };
  }
  // Until it's known where it lands.
  if (mark.does === "try") return partOfTry(mark.at, mark.at);
  if (mark.does === "launch") {
    const found = launchAt(scene, mark.at);
    return { from: Math.max(0, (found?.hit ?? mark.at) - LAUNCH.before), to: Math.min(scene.frames.length, (found?.go ?? mark.at) + LAUNCH.after) };
  }
  return { from: Math.max(0, mark.at - RUN_UP), to: mark.at + 1 };
}

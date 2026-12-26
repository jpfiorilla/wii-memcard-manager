/**
 * What Claude can point at. It only says what to look at ("height you 61"), and where that is comes from the replay, so
 * a drawing can't end up in the wrong place. Drawn by StageMarks.tsx.
 */
import type { Scene } from "@/vite-env";
import type { Part } from "./part";
import { STAGES } from "./stages";

export type Who = "you" | "them";
const PLACES = ["left platform", "right platform", "top platform", "left ledge", "right ledge", "center stage"] as const;
type Place = (typeof PLACES)[number];

/** Frames count from 0 here, and from 1 in what Claude writes. */
export type Mark =
  | { does: "height"; who: Who; at: number }
  | { does: "at"; who: Who | "both"; at: number }
  | { does: "gap"; way: "up" | "across"; at: number }
  | { does: "path"; who: Who | "both"; from: number; to: number }
  | { does: "launch"; at: number }
  | { does: "spot"; place: Place };

const WHO = "(you|them)";
const FORMS: [RegExp, (m: string[]) => Mark][] = [
  [new RegExp(`^height ${WHO} (\\d+)$`), (m) => ({ does: "height", who: m[1] as Who, at: +m[2] - 1 })],
  [/^at (you|them|both) (\d+)$/, (m) => ({ does: "at", who: m[1] as Who | "both", at: +m[2] - 1 })],
  [/^gap (up|across) (\d+)$/, (m) => ({ does: "gap", way: m[1] as "up" | "across", at: +m[2] - 1 })],
  [/^path (you|them|both) (\d+)-(\d+)$/, (m) => ({ does: "path", who: m[1] as Who | "both", from: +m[2] - 1, to: +m[3] })],
  [/^launch (\d+)$/, (m) => ({ does: "launch", at: +m[1] - 1 })],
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

/** Where the player goes to show it. A place on the stage doesn't belong to a frame, so that stays where it is. */
export function frameFor(mark: Mark): number | null {
  if (mark.does === "spot") return null;
  if (mark.does === "path") return mark.to - 1;
  // A few frames in, so you see which way they went.
  return mark.does === "launch" ? mark.at + 8 : mark.at;
}

export type Point = [x: number, y: number];
export type Drawing =
  | { is: "line"; y: number; who: Who; label: string }
  | { is: "ruler"; from: Point; to: Point; isAcross: boolean; label: string }
  /** From a player up to the end of a ruler. */
  | { is: "drop"; from: Point; to: Point; who: Who }
  | { is: "path"; who: Who; points: Point[] }
  | { is: "spot"; at: Point; label: string }
  /** Over someone's head. */
  | { is: "player"; who: Who; at: Point; top: number; label: string }
  | { is: "protractor"; at: Point; who: Who; went: number; held: number | null; label: string };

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

function placeOf(scene: Scene, place: Place): Point | null {
  const stage = STAGES[scene.stage];
  if (!stage) return null;
  if (place === "center stage") return [0, 0];
  if (place.endsWith("ledge")) {
    const edge = Math.max(...stage.ground.split(" ").map((p) => p.split(",").map(Number)).filter(([, y]) => y > -5).map(([x]) => x));
    return [place.startsWith("left") ? -edge : edge, 0];
  }
  const middle = ([l, r]: number[]) => (l + r) / 2;
  const found = stage.platforms.find((p) => (place.startsWith("top") ? Math.abs(middle(p)) < 5 : place.startsWith("left") ? middle(p) < -5 : middle(p) > 5));
  return found ? [middle(found), found[2]] : null;
}

const degrees = (x: number, y: number) => (Math.atan2(y, x) * 180) / Math.PI;
/** Less than this on the stick is nothing. */
const DEADZONE = 23;

/** The hit on or around that frame: who got hit, and when they started moving. */
function launchAt(scene: Scene, at: number): Drawing | null {
  for (const who of ["them", "you"] as const) {
    const states = scene.states?.[who === "you" ? 0 : 1] ?? [];
    const hit = states.find((s) => s.kind === "hitstun" && at >= s.from - 2 && at < s.to);
    if (!hit) continue;
    const from = spriteOf(scene, who, hit.from);
    if (!from) continue;
    // Hitlag holds them still first.
    let go = hit.from + 1;
    const still = (n: number) => spriteOf(scene, who, n)?.x === spriteOf(scene, who, n - 1)?.x && spriteOf(scene, who, n)?.y === spriteOf(scene, who, n - 1)?.y;
    while (go < hit.to && still(go)) go++;
    // The first step can also be SDI or ASDI, so the direction is what comes after it.
    const a = spriteOf(scene, who, go);
    const b = spriteOf(scene, who, go + 3);
    if (!a || !b) continue;
    const input = scene.frames[Math.max(0, go - 1)].inputs?.[who === "you" ? 0 : 1];
    const held = input && Math.hypot(input[1], input[2]) >= DEADZONE ? degrees(input[1], input[2]) : null;
    return { is: "protractor", at: [from.x, from.y + MIDDLE], who, went: degrees(b.x - a.x, b.y - a.y), held, label: who === "you" ? "You" : "They" };
  }
  return null;
}

const bothOr = (who: Who | "both"): Who[] => (who === "both" ? ["you", "them"] : [who]);
/** "Them", with room on both sides. */
const LABEL_WIDTH = 16;

/** Everything to draw for a mark, in game units. Empty when the clip doesn't have it. */
export function drawingsFor(scene: Scene, mark: Mark): Drawing[] {
  const line = (who: Who, at: number, label: string): Drawing[] => {
    const s = spriteOf(scene, who, at);
    return s ? [{ is: "line", y: s.y, who, label }] : [];
  };
  switch (mark.does) {
    case "at": {
      const height = scene.ruler?.height ?? 20;
      const found = bothOr(mark.who).flatMap((who): Extract<Drawing, { is: "player" }>[] => {
        const s = spriteOf(scene, who, mark.at);
        return s ? [{ is: "player", who, at: [s.x, s.y], top: s.y + height + 4, label: who === "you" ? "You" : "Them" }] : [];
      });
      const [a, b] = found;
      // Side by side their labels would run into each other, so whoever is higher goes up one.
      if (b && Math.abs(a.at[0] - b.at[0]) < LABEL_WIDTH && Math.abs(a.top - b.top) < LABEL_ROOM) (a.top > b.top ? a : b).top = Math.min(a.top, b.top) + LABEL_ROOM;
      return found;
    }
    case "height":
      return line(mark.who, mark.at, mark.who === "you" ? "You" : "Them");
    case "gap": {
      const you = spriteOf(scene, "you", mark.at);
      const them = spriteOf(scene, "them", mark.at);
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
      // On the side with more stage, so the camera has the least to pull back for.
      const x = you.x + them.x > 0 ? Math.min(you.x, them.x) - RULER_WIDTH - 12 : Math.max(you.x, them.x) + 24;
      return [...line("you", mark.at, "You"), ...line("them", mark.at, "Them"), { is: "ruler", from: [x, Math.min(you.y, them.y)], to: [x, Math.max(you.y, them.y)], isAcross: false, label: inBodies(up, body.height, body.name) }];
    }
    case "path":
      return bothOr(mark.who).flatMap((who): Drawing[] => {
        const points = scene.frames.slice(mark.from, mark.to).flatMap((_, i): Point[] => {
          const s = spriteOf(scene, who, mark.from + i);
          return s ? [[s.x, s.y + MIDDLE]] : [];
        });
        return points.length > 1 ? [{ is: "path", who, points }] : [];
      });
    case "launch": {
      const found = launchAt(scene, mark.at);
      return found ? [found] : [];
    }
    case "spot": {
      const at = placeOf(scene, mark.place);
      return at ? [{ is: "spot", at, label: "Here" }] : [];
    }
  }
}

/** Whether the clip has it: the frames are in it and there's something to draw. */
export function canDraw(scene: Scene, mark: Mark): boolean {
  const count = scene.frames.length;
  const isIn = mark.does === "spot" || (mark.does === "path" ? mark.from >= 0 && mark.to <= count && mark.to - mark.from > 1 : mark.at >= 0 && mark.at < count);
  return isIn && drawingsFor(scene, mark).length > 0;
}

/** From the ruler itself, past the bodies beside it, to the end of its label. */
const RULER_WIDTH = 50;
/** Room a label needs above what it's on. */
const LABEL_ROOM = 12;

/** The camera, pulled back if it has to be for everything drawn to fit. */
export function cameraWith(camera: string, drawings: Drawing[]): string {
  const [x, y, width, height] = camera.split(" ").map(Number);
  const points = drawings.flatMap((d): Point[] => {
    if (d.is === "line") return [[x + width / 2, d.y]];
    if (d.is === "path") return d.points;
    if (d.is === "player") return [[d.at[0] - 10, d.at[1]], [d.at[0] + 10, d.top + 10]];
    if (d.is === "drop") return [d.from, d.to];
    if (d.is === "ruler") return [d.from, d.to, ...(d.isAcross ? [] : [[d.to[0] + RULER_WIDTH, d.to[1]] as Point])];
    if (d.is === "protractor") return [[d.at[0] - 44, d.at[1]], [d.at[0] + 44, d.at[1] + 38]];
    return [[d.at[0] - 10, d.at[1] - 22], [d.at[0] + 10, d.at[1]]];
  });
  if (!points.length) return camera;
  const left = Math.min(x, ...points.map((p) => p[0] - 6));
  const right = Math.max(x + width, ...points.map((p) => p[0] + 6));
  const top = Math.min(y, ...points.map((p) => -p[1] - LABEL_ROOM));
  const bottom = Math.max(y + height, ...points.map((p) => -p[1] + LABEL_ROOM));
  const wide = Math.max(right - left, (bottom - top) * (width / height));
  if (wide <= width) return camera;
  const tall = wide * (height / width);
  return [(left + right - wide) / 2, bottom - tall, wide, tall].map((n) => n.toFixed(2)).join(" ");
}

/** The part of the clip a mark is about, for the player. */
export const partFor = (mark: Mark, now: number): Part => {
  const at = frameFor(mark) ?? now;
  return { from: at, to: at + 1 };
};

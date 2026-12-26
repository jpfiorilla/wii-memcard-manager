/** A character outline as a shape: where its corners are on the stage. */
type Point = [x: number, y: number];

/** They turn around here, about the middle of a body. */
const MIDDLE = 8;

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
const PLACE = /^translate\((\S+) (\S+)\)(?: rotate\((\S+) 0 8\))? scale\((\S+) (\S+)\)/;

/** Its corners in game units, up being more. `t` is how the scene places it. */
export function shapeOf(outline: string, t: string): Point[] {
  const place = PLACE.exec(t);
  if (!place) return [];
  if (!corners.has(outline)) corners.set(outline, cornersOf(outline));
  const [x, y, turn, sx, sy] = place.slice(1).map((n) => Number(n ?? 0));
  const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
  return corners.get(outline)!.map(([px, py]): Point => {
    const across = (px - 500) * 0.1 * sx;
    const up = (500 - py) * 0.1 * sy - MIDDLE;
    return [x + across * cos - up * sin, y + MIDDLE + across * sin + up * cos];
  });
}

/** The way they face, from how the scene places them. */
export const facingOf = (t: string): 1 | -1 => (Number(PLACE.exec(t)?.[4] ?? 1) < 0 ? -1 : 1);

/** How low and how high it goes, or null when there's nothing to it. */
export function reachOf(outline: string, t: string): [bottom: number, top: number] | null {
  let [bottom, top] = [Infinity, -Infinity];
  for (const [, y] of shapeOf(outline, t)) {
    if (y < bottom) bottom = y;
    if (y > top) top = y;
  }
  return bottom < top ? [bottom, top] : null;
}

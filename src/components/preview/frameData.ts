/**
 * Draws frame data: what each character is doing, how far into it, and when they can act. The preview
 * and exported videos both draw it with this, so they always match. The colors and the cues borrowed
 * from the game are explained in docs/frame-data-plan.md and docs/melee-cues.md.
 */
import type { FrameState } from "@/vite-env";
import { ON_STAGE_BACKGROUND, PINK, PINK_TEXT, QUIET, TEXT } from "@/theme/tokens";
import { countOf, isHitting, isOnLedgeLine, isWithin, lastStuck, ledgeInvulText, stateAt } from "./frameCount";
import { HITBOX, HITSTUN, INVUL, SHIELDSTUN, THEM } from "./colors";
import { lCanceledLength, lMissText } from "./lCancel";

const LINE = "rgba(255, 255, 255, 0.2)";
const LEFTOVER = "rgba(255, 255, 255, 0.35)";
/** For the parts of the line that aren't happening now. */
const DIM = 0.55;
/** Solid, so the names read over any stage. */
const LANES_BACKGROUND = "#150a2c";
/** ON_STAGE_BACKGROUND without what's behind it. */
const COVER = "#0d0221";

export const STRIP = { width: 216, height: 48 };
export const LANES_HEIGHT = 66;
export const PAD = 12;
const CORNER = 10;
const font = (weight: number, size: number) => `${weight} ${size}px "DM Sans", system-ui, sans-serif`;
export const FRAME_DATA_FONTS = [font(600, 14), font(700, 14), font(500, 12)];

/** Invul left on the first frame they can be off the ledge. */
const LEDGE_LEFT = 29;

type Ctx = CanvasRenderingContext2D;
type Point = { x: number; y: number };

/** What a frame means for the other player: still a combo, stuck in shield, or can't be hit. Most mean nothing special. */
function colorOf(s: FrameState, frame: number): string | null {
  if (s.kind === "hitstun") return HITSTUN;
  if (s.kind === "shieldstun") return SHIELDSTUN;
  return isWithin(frame, s.invul) ? INVUL : null;
}

function box(ctx: Ctx, x: number, y: number, width: number, height: number, color: string, radius: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, width), height, radius);
  ctx.fill();
}

/** What an L-cancel would have cut off the lag. */
function extraLag(ctx: Ctx, x: number, y: number, width: number, height: number, color: string, opacity: number) {
  if (width <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  box(ctx, x, y, width, height, COVER, 0);
  ctx.globalAlpha = opacity;
  ctx.fillStyle = color;
  for (let left = x - height; left < x + width; left += 5) {
    ctx.beginPath();
    ctx.moveTo(left + height * 0.5, y);
    ctx.lineTo(left + height * 0.5 + 2.5, y);
    ctx.lineTo(left + 2.5, y + height);
    ctx.lineTo(left, y + height);
    ctx.fill();
  }
  ctx.restore();
}

/** Shieldstun's stripes. They move a step a frame, so they hold still when the clip does. */
function stripes(ctx: Ctx, x: number, y: number, width: number, height: number, step: number, opacity: number) {
  if (width <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 2);
  ctx.clip();
  ctx.fillStyle = SHIELDSTUN;
  ctx.globalAlpha = opacity * 0.45;
  ctx.fillRect(x, y, width, height);
  ctx.globalAlpha = opacity;
  const lean = height * 0.47;
  for (let left = x - 20 + ((step * 1.5) % 10); left < x + width + lean; left += 10) {
    ctx.beginPath();
    ctx.moveTo(left + lean, y);
    ctx.lineTo(left + lean + 5, y);
    ctx.lineTo(left + 5, y + height);
    ctx.lineTo(left, y + height);
    ctx.fill();
  }
  ctx.restore();
}

/** Thick is the 30 frames the ledge gives. Thin is what grabbing it, or a getup, adds to them. */
const [LEDGE_THICK, ADDED_THICK] = [9, 4];

/** The invul from the ledge, used up from the left. Up to the white mark they can't let go yet. */
function drawLedge(ctx: Ctx, [from, to]: [number, number], frame: number, x: number, y: number) {
  const width = STRIP.width - PAD * 2;
  const at = (f: number) => x + ((Math.max(from, Math.min(to, f)) - from) / (to - from)) * width;
  const grabTo = to - LEDGE_LEFT - 1;
  const bar = (a: number, b: number, thick: number, color: string) => box(ctx, at(a), y - thick / 2, at(b) - at(a), thick, color, 2);
  const both = (after: number, color: string) => {
    if (after < grabTo) bar(after, grabTo, ADDED_THICK, color);
    bar(Math.max(after, grabTo), to, LEDGE_THICK, color);
  };
  both(from, COVER);
  ctx.globalAlpha = 0.3;
  both(from, INVUL);
  ctx.globalAlpha = 1;
  both(frame, INVUL);
  // It's always 30 after the grab, so this works for Link too.
  box(ctx, at(to - LEDGE_LEFT) - 1.5, y - 7, 3, 14, TEXT, 1.5);
}

/** One character's current move: its name, the count, and a line of the whole move. */
export function drawStrip(ctx: Ctx, states: FrameState[], frame: number, { x, y }: Point, color: string) {
  box(ctx, x, y, STRIP.width, STRIP.height, ON_STAGE_BACKGROUND, CORNER);
  const s = stateAt(states, frame);
  if (!s) return;
  const special = colorOf(s, frame);
  if (special === INVUL) {
    ctx.globalAlpha = 0.2;
    box(ctx, x, y, STRIP.width, STRIP.height, INVUL, CORNER);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = INVUL;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, STRIP.width - 2, STRIP.height - 2, CORNER - 1);
    ctx.stroke();
  }
  const count = countOf(s, frame);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = font(600, 14);
  ctx.fillStyle = special ?? TEXT;
  ctx.fillText(s.name, x + PAD, y + 18);
  const invulText = ledgeInvulText(s, frame);
  if (invulText) {
    const after = x + PAD + ctx.measureText(s.name).width + 8;
    ctx.font = font(700, 14);
    ctx.fillStyle = TEXT;
    ctx.fillText(invulText, after, y + 18);
  }

  ctx.textAlign = "right";
  let right = x + STRIP.width - PAD;
  if (count.goal) {
    ctx.font = font(700, 14);
    ctx.fillStyle = TEXT;
    ctx.fillText(count.goal, right, y + 18);
    right -= ctx.measureText(count.goal).width;
  }
  ctx.font = font(count.isFree ? 700 : 600, 14);
  const countLeft = right - ctx.measureText(count.text).width;
  const hitting = isWithin(frame, s.connected) ? HITSTUN : isHitting(s, frame) ? HITBOX : null;
  ctx.fillStyle = hitting ?? (count.isFree ? TEXT : QUIET);
  ctx.fillText(count.text, right, y + 18);
  ctx.textAlign = "left";
  if (s.lCanceled === false) {
    const miss = lMissText(s);
    ctx.font = font(600, 14);
    const after = x + PAD + ctx.measureText(s.name).width + 8;
    ctx.font = font(700, 14);
    ctx.fillStyle = color === PINK ? PINK_TEXT : color;
    if (after + ctx.measureText(miss).width + 6 < countLeft) ctx.fillText(miss, after, y + 18);
  }
  if (isOnLedgeLine(s, frame)) return drawLedge(ctx, s.ledge!, frame, x + PAD, y + 33);
  if (!s.length) return;

  // Shivers while a smash is held, like the character does.
  const shiver = isWithin(frame, s.charging) ? Math.sin(frame * 2.4) * 1.5 : 0;
  const left = x + PAD + shiver;
  const width = STRIP.width - PAD * 2;
  const length = Math.max(s.length, s.iasa ?? 0);
  const at = (n: number) => left + (Math.max(0, Math.min(length, n)) / length) * width;
  const bar = (from: number, to: number, thick: number, fill: string, opacity = 1) => {
    ctx.globalAlpha = opacity;
    box(ctx, at(from), y + 33 - thick / 2, at(to) - at(from), thick, fill, thick > 3 ? 2 : thick / 2);
    ctx.globalAlpha = 1;
  };
  const n = s.counts[frame - s.from];
  if (s.kind === "shieldstun") {
    stripes(ctx, left, y + 29.5, width, 7, n, 0.42);
    stripes(ctx, left, y + 29.5, at(n) - left, 7, n, 1);
    return;
  }
  const end = s.iasa ? s.iasa - 1 : length;
  bar(0, end, 3, LINE);
  bar(end, length, 1, LEFTOVER);
  bar(0, Math.min(n, end), 3, s.kind === "hitstun" ? HITSTUN : color);
  if (n > end) bar(end, n, 3, TEXT);
  if (s.lCanceled === false) {
    const cut = at(lCanceledLength(s.length));
    extraLag(ctx, cut, y + 30, at(end) - cut, 6, TEXT, 0.45);
    extraLag(ctx, cut, y + 30, at(n) - cut, 6, color, 1);
  }
  for (const [first, last] of s.hits ?? []) {
    const isNow = n >= first && n <= last;
    bar(first - 1, last, 7, (isNow && hitting) || HITBOX, isNow ? 1 : DIM);
  }
  for (const [from, to] of s.invul ?? []) {
    const first = s.counts[from - s.from];
    const last = s.counts[to - 1 - s.from];
    const lit = frame >= from && frame < to ? 1 : DIM;
    const ledgeTo = s.invulTo === undefined ? last : Math.max(first - 1, Math.min(last, first - 1 + (s.ledge?.[1] ?? from) - from));
    // Covers the line first: green over their blue is hard to tell from blue.
    const piece = (a: number, b: number, thick: number) => {
      if (a >= b) return;
      bar(a, b, thick, COVER);
      bar(a, b, thick, INVUL, lit);
    };
    piece(first - 1, ledgeTo, LEDGE_THICK);
    piece(ledgeTo, last, ADDED_THICK);
  }
  if (s.iasa) box(ctx, at(end) - 1.5, y + 26, 3, 14, TEXT, 1.5);
}

/** Everything both of them do in the clip, over the timeline. */
export function drawLanes(ctx: Ctx, lanes: [FrameState[], FrameState[]], frame: number, count: number, { x, y }: Point, width: number) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, LANES_HEIGHT, CORNER);
  ctx.clip();
  ctx.fillStyle = LANES_BACKGROUND;
  ctx.fillRect(x, y, width, LANES_HEIGHT);
  const at = (f: number) => x + (f / count) * width;
  ctx.textBaseline = "middle";
  ctx.font = font(500, 12);
  lanes.forEach((states, player) => {
    const top = y + (player ? 36 : 6);
    for (const s of states) {
      const left = at(s.from);
      const wide = at(s.to) - left - 1;
      const stun = s.kind === "hitstun" ? HITSTUN : s.kind === "shieldstun" ? SHIELDSTUN : null;
      const color = stun ?? (player ? THEM : PINK);
      const free = s.counts.findIndex((n) => n > lastStuck(s));
      const stuckTo = s.kind === "open" && !s.iasa ? s.from : free < 0 || s.kind === "shieldstun" ? s.to : s.from + free;
      if (s.kind === "shieldstun") stripes(ctx, left, top, wide, 24, 0, 0.6);
      else {
        ctx.globalAlpha = stun ? 0.34 : 0.42;
        box(ctx, left, top, Math.min(wide, at(stuckTo) - left), 24, color, 3);
        ctx.globalAlpha = 1;
      }
      if (s.lCanceled === false && s.length) {
        const cut = s.counts.findIndex((n) => n > lCanceledLength(s.length!));
        if (cut >= 0) extraLag(ctx, at(s.from + cut), top, left + wide - at(s.from + cut), 24, color, 0.55);
      }
      // The whole height, because whether you can hit them is the first thing to know.
      const invul = (s.invul ?? []).map(([from, to]) => ({ x: at(from), width: Math.min(at(to), left + wide) - at(from) }));
      for (const i of invul) box(ctx, i.x, top, i.width, 24, INVUL, 3);
      const underline = (from: number, to: number, fill: string) => box(ctx, at(from), top + 20, Math.min(at(to), left + wide) - at(from), 4, fill, 1);
      for (const [first, last] of s.hits ?? []) {
        const on = s.counts.flatMap((n, i) => (n >= first && n <= last ? [s.from + i] : []));
        if (on.length) underline(on[0], on[on.length - 1] + 1, HITBOX);
      }
      ctx.strokeStyle = s.kind === "open" ? "rgba(255, 255, 255, 0.14)" : color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(left + 0.5, top + 0.5, Math.max(0, wide - 1), 23, 3);
      ctx.stroke();
      if (ctx.measureText(s.name).width + 10 > wide) continue;
      ctx.fillStyle = stun ?? (s.kind === "open" ? QUIET : TEXT);
      ctx.fillText(s.name, left + 5, top + 11);
      if (!invul.length) continue;
      // Again in dark where it's on green.
      ctx.save();
      ctx.beginPath();
      for (const i of invul) ctx.rect(i.x, top, i.width, 24);
      ctx.clip();
      box(ctx, left, top, wide, 24, INVUL, 3);
      ctx.fillStyle = COVER;
      ctx.fillText(s.name, left + 5, top + 11);
      ctx.restore();
    }
  });
  ctx.fillStyle = TEXT;
  ctx.fillRect(at(frame + 0.5) - 1, y, 2, LANES_HEIGHT);
  ctx.restore();
}

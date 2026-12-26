import { POINTED, markFrom, type Mark } from "../preview/marks";
import type { Part } from "@/components/preview/part";

/** Words that point at something on the stage. */
export type Pointing = { words: string; mark: Mark };

const PIECE = new RegExp(`${POINTED.source}|\\[(\\d+)(?:\\s*[-–]\\s*(\\d+))?\\]`, "g");

/**
 * Splits an answer into words, the frames in brackets ([113], or [90-109]) and words that point at something
 * ([your jump](height you 61)). Whatever the clip doesn't have stays words. "Here" always points: to where they both
 * were on `here`, the frame it was asked on, when Claude didn't say.
 */
export function piecesOf(text: string, frameCount: number, canDraw: (mark: Mark) => boolean = () => false, here?: number): (string | Part | Pointing)[] {
  const out: (string | Part | Pointing)[] = [];
  const asked: Mark | null = here === undefined ? null : { does: "at", who: "both", at: here };
  const say = (words: string) => {
    if (!asked || !canDraw(asked)) return out.push(words);
    // Kept apart from the words around it. "Here's" isn't a place.
    for (const w of words.split(/\b(here)\b(?!['’])/i)) if (w) out.push(/^here$/i.test(w) ? { words: w, mark: asked } : w);
  };
  let at = 0;
  for (const m of text.matchAll(PIECE)) {
    if (m.index > at) say(text.slice(at, m.index));
    if (m[1] !== undefined) {
      const mark = markFrom(m[2]);
      out.push(mark && canDraw(mark) ? { words: m[1], mark } : m[1]);
    } else {
      const from = Number(m[3]);
      const to = Number(m[4] ?? m[3]);
      out.push(from >= 1 && to >= from && to <= frameCount ? { from: from - 1, to } : m[0].slice(1, -1));
    }
    at = m.index + m[0].length;
  }
  if (at < text.length) say(text.slice(at));
  return out;
}

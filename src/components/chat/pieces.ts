import { POINTED, markFrom, type Mark } from "../preview/marks";
import type { Part } from "@/components/preview/part";

/** Words that point at something on the stage. */
export type Pointing = { words: string; mark: Mark };

const PIECE = new RegExp(`${POINTED.source}|\\[(\\d+)(?:\\s*[-–]\\s*(\\d+))?\\]`, "g");

/**
 * Splits an answer into words, the frames in brackets ([113], or [90-109]) and words that point at something
 * ([your jump](height you 61)). Whatever the clip doesn't have stays words.
 */
export function piecesOf(text: string, frameCount: number, canDraw: (mark: Mark) => boolean = () => false): (string | Part | Pointing)[] {
  const out: (string | Part | Pointing)[] = [];
  let at = 0;
  for (const m of text.matchAll(PIECE)) {
    if (m.index > at) out.push(text.slice(at, m.index));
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
  if (at < text.length) out.push(text.slice(at));
  return out;
}

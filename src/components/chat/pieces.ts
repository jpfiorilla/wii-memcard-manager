import type { Part } from "@/components/preview/part";

/** Splits an answer into words and the frames in brackets: [113], or [90-109]. Frames the clip doesn't have stay words. */
export function piecesOf(text: string, frameCount: number): (string | Part)[] {
  const out: (string | Part)[] = [];
  let at = 0;
  for (const m of text.matchAll(/\[(\d+)(?:\s*[-–]\s*(\d+))?\]/g)) {
    const from = Number(m[1]);
    const to = Number(m[2] ?? m[1]);
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push(from >= 1 && to >= from && to <= frameCount ? { from: from - 1, to } : m[0].slice(1, -1));
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

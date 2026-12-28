type Said = { lines: { at: number | null; name?: string; text: string }[]; turns: { line: number; who: "you" | "coach" }[] };
export type Paragraph = { from: number; to: number; who: "you" | "coach" | null; name?: string; /** Whether the one before it is by someone else. */ isNewTurn: boolean };

/** Captions are a few words a line. After this many it ends with the sentence, */
const LINES = 5;
/** or here if there's no end to it. */
const MOST_LINES = 10;

/** What was said in pieces that can be read: a new one for whoever talks next, and when someone goes on for long. */
export function paragraphsOf({ lines, turns }: Said): Paragraph[] {
  const found: Paragraph[] = [];
  const starts = new Map(turns.map((t) => [t.line, t.who]));
  let who: Paragraph["who"] = null;
  lines.forEach((line, i) => {
    who = starts.get(i) ?? who;
    const last = found.at(-1);
    const isNewTurn = !last || starts.has(i) || line.name !== last.name;
    const count = last ? last.to - last.from + 1 : 0;
    const isLong = count >= MOST_LINES || (count >= LINES && /[.?!]["”]?$/.test(lines[i - 1].text));
    if (isNewTurn || isLong) found.push({ from: i, to: i, who, name: line.name, isNewTurn });
    else last.to = i;
  });
  return found;
}

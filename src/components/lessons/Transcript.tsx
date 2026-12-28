import { useEffect, useRef, useState } from "react";
import { Box } from "@mui/material";
import { PINK_TEXT, QUIET, RAISED_ON, SIZE, TEXT } from "@/theme/tokens";
import type { LessonTakeaway } from "@/vite-env";
import { paragraphsOf } from "./paragraphs";

type Said = NonNullable<Awaited<ReturnType<typeof window.lessons.transcript>>>;

const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Everything that was said. You're pink. */
export function Transcript({ id, lit }: { id: string; /** Lines to point out, starting on the first. */ lit: LessonTakeaway["lines"] }) {
  const [said, setSaid] = useState<Said | null>(null);
  const target = useRef<HTMLElement>(null);
  useEffect(() => void window.lessons.transcript(id).then(setSaid), [id]);
  useEffect(() => void target.current?.scrollIntoView({ block: "center" }), [said, lit]);
  if (!said) return null;
  const first = Math.min(...lit.map(([from]) => from));
  return paragraphsOf(said).map((p) => {
    const { at } = said.lines[p.from];
    return (
      <Box key={p.from} sx={{ display: "flex", gap: "10px", pt: p.isNewTurn ? "14px" : "8px", userSelect: "text" }}>
        <Box component="span" sx={{ flex: "none", width: 38, fontSize: SIZE.small, lineHeight: "23px", color: QUIET, fontVariantNumeric: "tabular-nums" }}>
          {at !== null && time(at)}
        </Box>
        <Box component="span" sx={{ minWidth: 0, fontSize: SIZE.aside, lineHeight: "23px", color: p.who === "you" ? PINK_TEXT : TEXT, overflowWrap: "anywhere" }}>
          {p.isNewTurn && p.who === null && p.name && <b>{p.name}: </b>}
          {said.lines.slice(p.from, p.to + 1).map(({ text }, i) => {
            const line = p.from + i;
            const isLit = lit.some(([from, to]) => line >= from && line <= to);
            return (
              <Box key={line} component="span" ref={line === first ? target : undefined} sx={{ bgcolor: isLit ? RAISED_ON : undefined }}>
                {text}{" "}
              </Box>
            );
          })}
        </Box>
      </Box>
    );
  });
}

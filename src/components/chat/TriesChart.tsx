import { useState, type PointerEvent } from "react";
import { Box } from "@mui/material";
import { partOfTry, type Cell, type Tries } from "@/components/preview/tries";
import { FIELD, FOCUS, FOCUS_BLUE, LINE, PINK, QUIET, RADIUS, SIZE, TEXT } from "@/theme/tokens";
import type { Pointer } from "./AnswerText";

const SHIELD = "#b18cff";
const ROW = 22;
const NAMES = 62;

/** How tall and what color a frame is. A miss is only a line, so what hits stands out. */
const LOOKS = {
  hits: { height: 16, fill: PINK, opacity: 1 },
  barely: { height: 11, fill: PINK, opacity: 0.8 },
  close: { height: 5, fill: PINK, opacity: 0.55 },
  shield: { height: 16, fill: SHIELD, opacity: 1 },
  misses: { height: 2, fill: QUIET, opacity: 0.45 },
  unknown: { height: 2, fill: QUIET, opacity: 0.2 },
} as const;

const SAYS = { hits: "hits on", close: "is too close to say, nearest on", shield: "hits shield on", misses: "misses, nearest on", unknown: "" } as const;
const say = (move: string, frame: number, cell: Cell) => {
  if (!cell) return `Couldn't press ${move} on ${frame}`;
  if (cell.verdict === "unknown") return `${move} on ${frame}: no telling`;
  return `${move} on ${frame} ${cell.isBarely ? "barely " : ""}${SAYS[cell.verdict]} ${cell.on + 1}`;
};

/** Every move it tried, by the frame you'd have pressed it. Click or drag along one to see it on the stage. */
export function TriesChart({ tries, pointer: { mark, onGoTo, onLeave } }: { tries: Tries; pointer: Pointer }) {
  const { who } = tries;
  // Only the frames they could have pressed something on.
  const isAny = (i: number) => tries.rows.some((r) => r.cells[i]);
  const frames = tries.rows[0].cells.map((_, i) => i).filter(isAny);
  const [start, end] = [frames[0], frames[frames.length - 1] + 1];
  const from = tries.from + start;
  const rows = tries.rows.map((r) => ({ ...r, cells: r.cells.slice(start, end) }));
  const [hovered, setHovered] = useState<string | null>(null);
  const shown = mark?.does === "try" && mark.who === who ? mark : null;
  const count = rows[0].cells.length;
  const show = (move: Tries["rows"][number]["move"], i: number) => {
    const cell = rows.find((r) => r.move === move)?.cells[i];
    if (!cell || (shown?.move === move && shown.at === from + i)) return;
    onGoTo(partOfTry(from + i, cell.on), { does: "try", who, move, at: from + i });
  };
  const placeOf = (e: PointerEvent<HTMLElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(count - 1, Math.floor(((e.clientX - left) / width) * count)));
  };
  return (
    <Box data-testid="tries" sx={{ px: "12px", py: "10px", border: `1px solid ${LINE}`, borderRadius: RADIUS.control, bgcolor: FIELD, fontSize: SIZE.body }}>
      {rows.map(({ move, cells }) => {
        const onIt = shown?.move === move ? shown.at - from : -1;
        const best = cells.findIndex((c) => c?.verdict === "hits");
        const first = best >= 0 ? best : cells.findIndex(Boolean);
        return (
          <Box key={move} sx={{ display: "flex", alignItems: "center", height: ROW }}>
            <Box component="span" sx={{ flex: "none", width: NAMES, fontWeight: 600, color: best >= 0 ? TEXT : QUIET }}>
              {move}
            </Box>
              <Box
                role="slider"
                tabIndex={0}
                aria-label={`${move}, by the frame it's pressed on`}
                aria-valuemin={from + 1}
                aria-valuemax={from + count}
                aria-valuenow={(onIt >= 0 ? onIt : Math.max(0, first)) + from + 1}
                aria-valuetext={onIt >= 0 ? say(move, from + onIt + 1, cells[onIt]) : "Not shown"}
                data-track="Chat: show a move it tried"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const i = placeOf(e);
                  if (i === onIt) onLeave();
                  else show(move, i);
                }}
                onPointerMove={(e) => {
                  const i = placeOf(e);
                  setHovered(say(move, from + i + 1, cells[i]));
                  if (e.buttons === 1) show(move, i);
                }}
                onPointerLeave={() => setHovered(null)}
                onKeyDown={(e) => {
                  const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : e.key === "Enter" || e.key === " " ? 0 : null;
                  if (by === null) return;
                  e.preventDefault();
                  e.stopPropagation();
                  show(move, onIt < 0 ? first : onIt + by);
                }}
                sx={{ flex: 1, height: ROW, display: "grid", gridTemplateColumns: `repeat(${count}, 1fr)`, alignItems: "center", cursor: "pointer", touchAction: "none", borderRadius: "4px", ...FOCUS }}
              >
                {cells.map((cell, i) => {
                  const look = cell && LOOKS[cell.isBarely ? "barely" : cell.verdict];
                  return (
                    <Box key={i} sx={{ position: "relative", height: ROW, display: "grid", alignItems: "center" }}>
                      {look && <Box data-verdict={cell.verdict} sx={{ height: look.height, mx: "0.5px", borderRadius: "1.5px", bgcolor: look.fill, opacity: look.opacity }} />}
                      {i === onIt && <Box sx={{ position: "absolute", inset: "1px -1px", border: `2px solid ${FOCUS_BLUE}`, borderRadius: "3px" }} />}
                    </Box>
                  );
                })}
              </Box>
          </Box>
        );
      })}
      <Box sx={{ ml: `${NAMES}px`, mt: "2px", display: "flex", justifyContent: "space-between", fontSize: SIZE.small, lineHeight: "18px", color: hovered ? TEXT : QUIET, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
        {hovered ?? (
          <>
            <span>{from + 1}</span>
            <span>{who === "you" ? "Frame you press it" : "Frame they press it"}</span>
            <span>{from + count}</span>
          </>
        )}
      </Box>
    </Box>
  );
}

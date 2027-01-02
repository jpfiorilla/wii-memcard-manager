import { useState } from "react";
import { Box, ButtonBase, ListSubheader, Menu, MenuItem } from "@mui/material";
import UndoIcon from "@mui/icons-material/Undo";
import VolumeOffIcon from "@mui/icons-material/VolumeOff";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import ZoomOutMapIcon from "@mui/icons-material/ZoomOutMap";
import { Keycaps, Tip } from "@/components/controls/Tip";
import { useHotkeys } from "@/hotkeys";
import { FOCUS, PINK, QUIET, RADIUS, RAISED, SIZE, TEXT } from "@/theme/tokens";
import { NO_EDITS, addNote, changeOf, isEdited, moveNote, nameOf, toggleNote, type Note, type RhythmEdits, type Row } from "./rhythm";
import { partBetween, type Part } from "./part";
import { useWidth } from "./useWidth";

/** Solid, so the inputs read over any stage. */
const PANEL = "#150a2c";
const RULER = 20;
const ROW = 40;
export const RHYTHM_HEIGHT = RULER + ROW * 2 + 2;
const NOTE = 26;
/** Below this many pixels a frame, inputs are thin marks without their letter. */
const ROOM_FOR_LETTERS = 6;
/** The frames between two presses, written where there's room for it. */
const ROOM_FOR_GAP = NOTE + 18;

/** As on the controller overlay. */
const INK: Record<string, string> = { A: "#3fd49a", B: "#ff7a7a", Z: "#a78bfa" };
const C_STICK = "#ffd84d";
const GREY = "#e9e4f5";
const inkOf = (n: Pick<Note, "glyph" | "isCStick">) => (n.isCStick ? C_STICK : (INK[n.glyph] ?? GREY));

const ROWS: { row: Row; label: string; adds: string[] }[] = [
  { row: "stick", label: "Stick", adds: ["←", "→", "↑", "↓", "↙", "↘"] },
  { row: "press", label: "Press", adds: ["A", "B", "X", "Z", "L"] },
];
const middleOf = (row: Row) => RULER + ROW * (row === "stick" ? 0.5 : 1.5);

type RhythmRowsProps = {
  notes: Note[];
  edits: RhythmEdits;
  onChange: (edits: RhythmEdits) => void;
  /** The frame showing now. */
  at: number;
  count: number;
  part: Part | null;
  onPart: (part: Part | null) => void;
  isMuted: Record<Row, boolean>;
  onMute: (row: Row) => void;
  /** Shows a frame, paused. */
  onShow: (frame: number) => void;
};

type OpenMenu = { x: number; y: number; note: Note } | { x: number; y: number; row: Row; frame: number };

/** Your inputs over time, sticks above presses. Drag one to move it, drag across the rows to pick a part. */
export function RhythmRows({ notes, edits, onChange, at, count, part, onPart, isMuted, onMute, onShow }: RhythmRowsProps) {
  const [ref, width] = useWidth();
  const [picked, setPicked] = useState<string | null>(null);
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [drag, setDrag] = useState<{ note: Note; from: number } | null>(null);
  const [sweep, setSweep] = useState<{ from: number; to: number } | null>(null);
  const from = part?.from ?? 0;
  const length = (part?.to ?? count) - from;
  const perFrame = width / length;
  const hasLetters = perFrame >= ROOM_FOR_LETTERS;

  const x = (frame: number) => `${((frame - from + 0.5) / length) * 100}%`;
  const inside = (frame: number) => Math.max(from, Math.min(from + length - 1, frame));
  const frameAt = (e: React.MouseEvent) => {
    const box = ref.current!.getBoundingClientRect();
    return from + Math.floor(((e.clientX - box.left) / box.width) * length);
  };
  const shown = notes.filter((n) => n.at >= from && n.at < from + length);
  const selected = shown.find((n) => n.id === picked) ?? null;
  const presses = shown.filter((n) => n.row === "press" && !n.isOut).sort((a, b) => a.at - b.at);
  const gaps = presses.slice(1).flatMap((n, i) => {
    const frames = n.at - presses[i].at;
    return frames * perFrame >= ROOM_FOR_GAP ? [{ id: n.id, frames, middle: (n.at + presses[i].at) / 2 }] : [];
  });

  const move = (note: Note, frame: number) => {
    const next = inside(frame);
    if (next === note.at) return;
    onChange(moveNote(edits, note, next));
    onShow(next);
  };
  const toggle = (note: Note) => onChange(toggleNote(edits, note));
  const nudge = (by: 1 | -1) => () => selected && move(selected, selected.at + by);
  useHotkeys({
    ...(selected && { nudgeBack: { down: nudge(-1) }, nudgeForward: { down: nudge(1) } }),
    ...(part && { wholeClip: { down: () => onPart(null) } }),
  });

  const every = [1, 5, 10, 30, 60].find((n) => n * perFrame >= 34) ?? 120;
  const ruler = Array.from({ length: Math.floor(length / every) + 1 }, (_, i) => i * every).filter((n) => n < length);

  const tool = { width: 32, height: 32, borderRadius: RADIUS.small, color: QUIET, "&:hover": { bgcolor: "rgba(255, 255, 255, 0.1)" }, ...FOCUS };

  return (
    <Box
      data-testid="rhythm"
      data-track-area="Rhythm"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      sx={{ position: "relative", height: RHYTHM_HEIGHT, borderRadius: RADIUS.control, bgcolor: PANEL, pointerEvents: "auto", userSelect: "none" }}
    >
      {ROWS.map(({ row, label }) => (
        <Box key={row} sx={{ position: "absolute", left: 4, top: middleOf(row), transform: "translateY(-50%)" }}>
          <Tip placement="top" lines={[{ label: isMuted[row] ? "Unmute" : "Mute" }]}>
            <ButtonBase
              aria-label={`Mute ${label.toLowerCase()}`}
              aria-pressed={isMuted[row]}
              data-track={`Rhythm: mute ${row}`}
              onClick={() => onMute(row)}
              sx={{ ...tool, width: "auto", px: "6px", gap: "4px", fontSize: SIZE.small, color: isMuted[row] ? "#8b7aad" : TEXT }}
            >
              {isMuted[row] ? <VolumeOffIcon sx={{ fontSize: 16 }} /> : <VolumeUpIcon sx={{ fontSize: 16 }} />}
              {label}
            </ButtonBase>
          </Tip>
        </Box>
      ))}
      <Box sx={{ position: "absolute", right: 6, top: 8, bottom: 8, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <Tip placement="top" lines={[{ label: "Show the whole clip", hotkeys: ["wholeClip"] }]}>
          <ButtonBase aria-label="Show the whole clip" data-track="Rhythm: whole clip" onClick={() => onPart(null)} sx={{ ...tool, visibility: part ? "visible" : "hidden" }}>
            <ZoomOutMapIcon sx={{ fontSize: 18 }} />
          </ButtonBase>
        </Tip>
        <Tip placement="top" lines={[{ label: "Put everything back" }]}>
          <ButtonBase aria-label="Put everything back" data-track="Rhythm: put everything back" onClick={() => onChange(NO_EDITS)} sx={{ ...tool, visibility: isEdited(edits) ? "visible" : "hidden" }}>
            <UndoIcon sx={{ fontSize: 20 }} />
          </ButtonBase>
        </Tip>
      </Box>

      <Box
        ref={ref}
        data-testid="rhythm-rows"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setPicked(null);
          setSweep({ from: frameAt(e), to: frameAt(e) });
        }}
        onPointerMove={(e) => sweep && setSweep({ ...sweep, to: frameAt(e) })}
        onPointerUp={(e) => {
          if (!sweep) return;
          setSweep(null);
          const next = partBetween(sweep.from, frameAt(e), count);
          if (next) onPart(next);
          else onShow(inside(sweep.from));
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          const { top } = e.currentTarget.getBoundingClientRect();
          setMenu({ x: e.clientX, y: e.clientY, frame: inside(frameAt(e)), row: e.clientY - top < RULER + ROW ? "stick" : "press" });
        }}
        sx={{ position: "absolute", left: 82, right: 50, top: 0, bottom: 0, touchAction: "none", cursor: "crosshair" }}
      >
        {ruler.map((n) => (
          <Box key={n} aria-hidden sx={{ position: "absolute", left: x(from + n), top: 0, bottom: 0, borderLeft: "1px solid rgba(255, 255, 255, 0.07)" }}>
            <Box component="span" sx={{ position: "absolute", top: 3, transform: "translateX(-50%)", fontSize: SIZE.small, lineHeight: "14px", color: QUIET, fontVariantNumeric: "tabular-nums" }}>
              {n + 1}
            </Box>
          </Box>
        ))}
        {ROWS.map(({ row }) => (
          <Box key={row} aria-hidden sx={{ position: "absolute", left: 0, right: 0, top: middleOf(row), height: "1px", bgcolor: "rgba(255, 255, 255, 0.12)" }} />
        ))}
        {sweep && (
          <Box
            aria-hidden
            sx={{ position: "absolute", top: RULER, bottom: 0, borderRadius: "4px", bgcolor: "rgba(255, 61, 154, 0.25)" }}
            style={{ left: x(Math.min(sweep.from, sweep.to) - 0.5), width: `${((Math.abs(sweep.to - sweep.from) + 1) / length) * 100}%` }}
          />
        )}
        <Box aria-hidden data-testid="rhythm-now" sx={{ position: "absolute", top: RULER, bottom: 0, width: 2, ml: "-1px", bgcolor: PINK }} style={{ left: x(at) }} />
        {gaps.map((g) => (
          <Box
            key={g.id}
            component="span"
            sx={{ position: "absolute", top: middleOf("press"), transform: "translate(-50%, -50%)", px: "3px", bgcolor: PANEL, fontSize: SIZE.small, lineHeight: "14px", color: QUIET, fontVariantNumeric: "tabular-nums", pointerEvents: "none" }}
            style={{ left: x(g.middle) }}
          >
            {g.frames}
          </Box>
        ))}
        {hasLetters &&
          shown
            .filter((n) => n.at !== n.was && n.was >= from && n.was < from + length)
            .map((n) => (
              <Box
                key={n.id}
                aria-hidden
                sx={{ position: "absolute", top: middleOf(n.row), width: NOTE, height: NOTE, transform: "translate(-50%, -50%)", border: "1.5px dashed #8b7aad", borderRadius: n.row === "stick" ? "7px" : "50%", pointerEvents: "none" }}
                style={{ left: x(n.was) }}
              />
            ))}
        {shown.map((n) => {
          const ink = inkOf(n);
          const isPicked = n === selected;
          return (
            <ButtonBase
              key={n.id}
              disableRipple
              data-note={n.id}
              aria-label={`${nameOf(n)}, frame ${n.at - from + 1}${n.isOut ? ", left out" : ""}`}
              aria-pressed={isPicked}
              data-track="Rhythm: pick input"
              onPointerDown={(e) => {
                e.stopPropagation();
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setPicked(n.id);
                setDrag({ note: n, from: frameAt(e) });
              }}
              onPointerMove={(e) => drag?.note.id === n.id && move(n, drag.note.at + frameAt(e) - drag.from)}
              onPointerUp={(e) => {
                e.stopPropagation();
                setDrag(null);
              }}
              onLostPointerCapture={() => setDrag(null)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setPicked(n.id);
                setMenu({ x: e.clientX, y: e.clientY, note: n });
              }}
              onFocus={() => setPicked(n.id)}
              // Delete is about this input only while it's the one you're on; after that it's the scenario's again.
              onBlur={() => !menu && setPicked((now) => (now === n.id ? null : now))}
              onKeyDown={(e) => {
                if (e.key !== "Delete" && e.key !== "Backspace") return;
                e.preventDefault();
                e.stopPropagation();
                toggle(n);
              }}
              sx={{
                position: "absolute",
                top: middleOf(n.row),
                transform: "translate(-50%, -50%)",
                width: hasLetters ? NOTE : 6,
                height: hasLetters ? NOTE : 22,
                borderRadius: !hasLetters ? "3px" : n.row === "stick" ? "7px" : "50%",
                bgcolor: n.isOut ? "transparent" : ink,
                color: n.isOut ? ink : PANEL,
                border: n.isOut ? `1.5px solid ${ink}` : 0,
                opacity: n.isOut ? 0.45 : isMuted[n.row] ? 0.4 : 1,
                font: "700 13px/1 inherit",
                fontSize: 13,
                fontWeight: 700,
                cursor: "ew-resize",
                touchAction: "none",
                zIndex: isPicked ? 1 : 0,
                boxShadow: isPicked ? `0 0 0 2px ${PANEL}, 0 0 0 4px ${PINK}` : "none",
              }}
              style={{ left: x(n.at) }}
            >
              {hasLetters && n.glyph}
            </ButtonBase>
          );
        })}
        {selected && !selected.isOut && (
          <Box
            data-testid="rhythm-change"
            sx={{ position: "absolute", top: 1, zIndex: 2, transform: "translateX(-50%)", px: "8px", borderRadius: "4px", bgcolor: RAISED, fontSize: SIZE.small, lineHeight: "18px", whiteSpace: "nowrap", pointerEvents: "none" }}
            style={{ left: `clamp(70px, ${x(selected.at)}, calc(100% - 70px))` }}
          >
            {nameOf(selected)}: {changeOf(selected)}
          </Box>
        )}
      </Box>

      <Menu
        open={menu !== null}
        onClose={() => setMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={menu ? { left: menu.x, top: menu.y } : undefined}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        transitionDuration={0}
        onContextMenu={(e) => {
          e.preventDefault();
          setMenu(null);
        }}
        slotProps={{ paper: { sx: { minWidth: 180 } } }}
      >
        {menu && "note" in menu
          ? [
              <MenuItem key="out" data-track="Rhythm: leave out" onClick={() => (toggle(menu.note), setMenu(null))}>
                {menu.note.isOut ? "Bring back" : "Leave out"}
                <Box component="span" sx={{ ml: "auto", pl: "24px", display: "flex" }}>
                  <Keycaps hotkeys={["delete"]} />
                </Box>
              </MenuItem>,
              !menu.note.isAdded && menu.note.at !== menu.note.was && (
                <MenuItem key="back" data-track="Rhythm: put back" onClick={() => (onChange(moveNote(edits, menu.note, menu.note.was)), setMenu(null))}>
                  Put back
                </MenuItem>
              ),
            ]
          : menu && [
              <ListSubheader key="title" sx={{ bgcolor: "transparent", color: "text.secondary", fontSize: SIZE.small, lineHeight: "28px", px: "12px" }}>
                Add to frame {menu.frame - from + 1}
              </ListSubheader>,
              <Box key="adds" component="li" role="none" sx={{ display: "flex", px: "6px" }}>
                {ROWS.find((r) => r.row === menu.row)!.adds.map((glyph) => (
                  <MenuItem
                    key={glyph}
                    component="div"
                    aria-label={nameOf({ glyph })}
                    data-track="Rhythm: add input"
                    data-track-detail={glyph}
                    onClick={() => (onChange(addNote(edits, menu.row, glyph, menu.frame)), setMenu(null))}
                    sx={{ justifyContent: "center", width: 36, px: 0, fontWeight: 700, color: inkOf({ glyph }) }}
                  >
                    {glyph}
                  </MenuItem>
                ))}
              </Box>,
            ]}
      </Menu>
    </Box>
  );
}

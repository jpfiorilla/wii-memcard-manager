import { useEffect, useRef, useState, type ReactNode } from "react";
import { Box, ButtonBase, Tooltip, Typography } from "@mui/material";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import GridViewIcon from "@mui/icons-material/GridView";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import { PreviewBox } from "@/components/preview/PreviewBox";
import type { CardRecording } from "@/vite-env";
import { FOCUS, PICKED, RAISED, RAISED_ON, STAGE } from "./styles";
import type { PlaylistView } from "./types";

type CardView = "names" | "stills";
const VIEW_KEY = "card-view";
const savedView = (): CardView => (localStorage.getItem(VIEW_KEY) === "stills" ? "stills" : "names");

/** Keeps a passing pointer from flickering previews. */
const HOVER_DELAY_MS = 120;
const POPUP = { width: 440, height: 260 };
/** Clear space between the popup and every edge of the player under it. */
const INSET = 24;
const GAP = 16;
/** The player ends this far above the bottom of the list: its buttons and the space over them. */
const UNDER_PLAYER = 56;
const BEAK = 16;

/** `beak` is null for rows below the player, which the popup can't sit level with. */
export type Peek = { recording: CardRecording; top: number; beak: number | null };

/** Where the popup goes for a row, and where its pointer sits to line up with that row. */
function placeBeside(row: HTMLElement, list: HTMLElement): { top: number; beak: number | null } {
  const r = row.getBoundingClientRect();
  const l = list.getBoundingClientRect();
  const middle = r.top + r.height / 2 - l.top;
  const lowest = l.height - UNDER_PLAYER - INSET - POPUP.height;
  const top = Math.max(INSET, Math.min(lowest, middle - POPUP.height / 2));
  const beak = middle - top - BEAK / 2;
  const fits = beak >= 8 && beak <= POPUP.height - BEAK - 8;
  return { top, beak: fits ? beak : null };
}

function PreviewPopup({ peek }: { peek: Peek }) {
  const edge = { bgcolor: "#221a38", border: "1px solid #8b7aad", boxSizing: "border-box" };
  return (
    <Box
      data-testid="hover-preview"
      sx={{ position: "absolute", right: `calc(100% + ${GAP + INSET}px)`, zIndex: 4, ...POPUP, borderRadius: "10px", boxShadow: "0 20px 56px #05010d", pointerEvents: "none" }}
      style={{ top: peek.top }}
    >
      {peek.beak !== null && (
        <Box data-testid="beak" sx={{ ...edge, position: "absolute", right: -BEAK / 2, width: BEAK, height: BEAK, transform: "rotate(45deg)", borderRadius: "3px" }} style={{ top: peek.beak }} />
      )}
      <Box sx={{ ...edge, position: "absolute", inset: 0, borderRadius: "10px", overflow: "hidden" }}>
        <PreviewBox recording={peek.recording} size="small" />
      </Box>
    </Box>
  );
}

function ViewButton({ label, isOn, onClick, children }: { label: string; isOn: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip title={label}>
      <ButtonBase
        aria-label={label}
        aria-pressed={isOn}
        onClick={onClick}
        sx={{ width: 36, height: 28, borderRadius: "6px", bgcolor: isOn ? RAISED_ON : "transparent", color: isOn ? "#fff" : "text.secondary", ...FOCUS }}
      >
        {children}
      </ButtonBase>
    </Tooltip>
  );
}

const nameSx = { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

type CardListProps = {
  view: PlaylistView;
  selected: CardRecording | null;
  peek: Peek | null;
  onPeek: (peek: Peek | null) => void;
  onSelect: (path: string) => void;
  /** The one whose right-click menu is open. */
  menuPath: string | null;
  onMenu: (recording: CardRecording, e: React.MouseEvent) => void;
};

/** What's on the card, by name or by first moment. Pointing at one pops up its clip beside the list. */
export function CardList({ view, selected, peek, onPeek, onSelect, menuPath, onMenu }: CardListProps) {
  const [cardView, setCardView] = useState(savedView);
  const listRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isStills = cardView === "stills";

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => selectedRef.current?.scrollIntoView({ block: "nearest" }), [selected?.path, cardView]);

  const show = (next: CardView) => {
    localStorage.setItem(VIEW_KEY, next);
    setCardView(next);
    onPeek(null);
  };
  const peekAt = (recording: CardRecording | null, row?: HTMLElement) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const list = listRef.current;
      onPeek(recording && recording.path !== selected?.path && row && list ? { recording, ...placeBeside(row, list) } : null);
    }, HOVER_DELAY_MS);
  };

  const rowProps = (r: CardRecording) => {
    const isSelected = r.path === selected?.path;
    return {
      ref: isSelected ? selectedRef : undefined,
      "aria-current": isSelected,
      "data-track": `Pick savestate from ${cardView}`,
      "data-track-detail": r.name,
      onClick: () => {
        clearTimeout(timer.current);
        onSelect(r.path);
      },
      onContextMenu: (e: React.MouseEvent) => {
        clearTimeout(timer.current);
        onMenu(r, e);
      },
      style: r.path === menuPath ? { boxShadow: "inset 0 0 0 1.5px #8b7aad" } : undefined,
      onMouseEnter: (e: React.MouseEvent<HTMLElement>) => peekAt(r, e.currentTarget),
      onFocus: (e: React.FocusEvent<HTMLElement>) => e.currentTarget.matches(":focus-visible") && peekAt(r, e.currentTarget),
      onBlur: () => peekAt(null),
    };
  };

  const alwaysOn = view.gameSaves > 0 ? "TM:CE's own save is always on the card too." : "";
  const about = [view.shuffles ? "A new mix after every Wii sync." : "", alwaysOn].filter(Boolean).join(" ");

  return (
    <Box
      ref={listRef}
      component="aside"
      aria-label="On the card"
      data-track-area="On the card"
      data-track-view={`On the card: ${cardView}`}
      sx={{ position: "relative", flex: "none", width: isStills ? "clamp(364px, 38vw, 640px)" : 270, minHeight: 0, display: "flex", flexDirection: "column" }}
    >
      <Box sx={{ flex: "none", height: 38, display: "flex", alignItems: "flex-start", pl: "10px", lineHeight: "32px" }}>
        <Typography component="h2" sx={{ fontSize: 14, lineHeight: "inherit", fontWeight: 600 }}>
          On the card
        </Typography>
        <Box sx={{ flex: 1, pl: "10px" }}>
          <Tooltip describeChild title={about}>
            <Box component="span" sx={{ fontSize: 13, color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
              {view.card.length}/{view.cap}
            </Box>
          </Tooltip>
        </Box>
        <Box role="group" aria-label="Show as" sx={{ display: "flex", p: "2px", borderRadius: "8px", bgcolor: RAISED }}>
          <ViewButton label="Names" isOn={!isStills} onClick={() => show("names")}>
            <FormatListBulletedIcon sx={{ fontSize: 19 }} />
          </ViewButton>
          <ViewButton label="Stills" isOn={isStills} onClick={() => show("stills")}>
            <GridViewIcon sx={{ fontSize: 18 }} />
          </ViewButton>
        </Box>
      </Box>

      <Box
        onMouseLeave={() => peekAt(null)}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          scrollbarWidth: "thin",
          scrollbarColor: "#4a3f63 transparent",
          display: isStills ? "grid" : "flex",
          flexDirection: "column",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          alignContent: "start",
          gap: isStills ? "6px" : 0,
        }}
      >
        {view.card.map((r) => {
          const isSelected = r.path === selected?.path;
          return isStills ? (
            <ButtonBase
              key={r.path}
              {...rowProps(r)}
              sx={{
                p: "4px",
                minWidth: 0,
                borderRadius: "9px",
                bgcolor: isSelected ? "#a8206a" : "transparent",
                color: isSelected ? "#fff" : "#ddd3f0",
                display: "flex",
                flexDirection: "column",
                gap: "4px",
                "&:hover": { bgcolor: isSelected ? "#a8206a" : "rgba(255, 255, 255, 0.06)" },
                "&.Mui-focusVisible": { outline: "2px solid #7dd3fc", outlineOffset: "-2px" },
              }}
            >
              <Box sx={{ position: "relative", width: "100%", aspectRatio: "440 / 260", borderRadius: "6px", overflow: "hidden", bgcolor: STAGE }}>
                <PreviewBox recording={r} size="still" />
              </Box>
              <Box sx={{ width: "100%", display: "flex", alignItems: "center", gap: "5px", fontSize: 13, lineHeight: "18px", fontWeight: 600, textAlign: "left" }}>
                {r.opponent !== null && <CharacterIcon ckind={r.opponent} size={16} />}
                <Box component="span" sx={nameSx}>
                  {r.name}
                </Box>
              </Box>
            </ButtonBase>
          ) : (
            <ButtonBase
              key={r.path}
              {...rowProps(r)}
              sx={{
                // Rows give up height before the list has to scroll, so a full card fits the window.
                flex: "1 1 24px",
                minHeight: 20,
                maxHeight: 28,
                px: "10px",
                gap: "9px",
                borderRadius: "6px",
                textAlign: "left",
                fontSize: 14.5,
                fontWeight: isSelected ? 600 : 400,
                bgcolor: isSelected ? PICKED : "transparent",
                color: isSelected ? "#fff" : "#ddd3f0",
                "&:hover": { bgcolor: isSelected ? PICKED : "rgba(255, 255, 255, 0.06)" },
                "&.Mui-focusVisible": { outline: "2px solid #7dd3fc", outlineOffset: "-2px" },
              }}
            >
              {r.opponent !== null ? <CharacterIcon ckind={r.opponent} size={18} /> : <Box sx={{ width: 18, flex: "none" }} />}
              <Box component="span" sx={nameSx}>
                {r.name}
              </Box>
            </ButtonBase>
          );
        })}
      </Box>
      {peek && <PreviewPopup peek={peek} />}
    </Box>
  );
}

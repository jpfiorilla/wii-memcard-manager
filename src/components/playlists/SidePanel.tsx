import { useState, type ReactNode } from "react";
import { Box, ButtonBase, Tooltip } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import GridViewIcon from "@mui/icons-material/GridView";
import { Tip } from "@/components/controls/Tip";
import type { ComponentProps } from "react";
import { FIELD, FOCUS_BLUE, HOVER, LINE, QUIET, RAISED_ON, SIZE, TEXT, VOID } from "@/theme/tokens";
import type { CardView } from "./useCardView";
import type { PlaylistView } from "./types";

/** What the player can be on. The Trash opens in place of whichever list it was under. */
export type Source = "scenarios" | "clips" | "games" | "trash";
export type SideTab = "scenarios" | "clips" | "games" | "chat";

const TAB = { height: 36, scenarios: 142, clips: 88, games: 104, chat: 80 };
/** Beside a list there's only room for the words. */
const NARROW_TAB: Record<SideTab, number> = { scenarios: 112, clips: 72, games: 84, chat: 68 };
/** How far the back tab sits lower than the open one. */
const BEHIND = 4;

/** A manila folder's tab: square against the panel's edge on its outer side, slanted on the other, and open at the bottom. */
function tabShape(width: number, edge: Edge | undefined): string {
  const h = TAB.height;
  const left = edge === "left" ? `M.75 ${h}V10Q.75 .75 10 .75` : `M0 ${h}Q5 ${h} 7.5 ${h - 7}L14.5 8Q17 .75 24 .75`;
  if (edge === "right") return `${left}H${width - 10}Q${width - .75} .75 ${width - .75} 10V${h}`;
  return `${left}H${width - 24}Q${width - 17} .75 ${width - 14.5} 8L${width - 7.5} ${h - 7}Q${width - 5} ${h} ${width} ${h}`;
}

type Edge = "left" | "right";

type FolderTabProps = { id: SideTab; isNarrow: boolean; isOpen: boolean; /** The side of the panel it's against. */ edge?: Edge; tip: ComponentProps<typeof Tip>["lines"]; note?: string; onOpen: () => void; children: ReactNode };

function FolderTab({ id, isNarrow, isOpen, edge, tip, note, onOpen, children }: FolderTabProps) {
  const width = (isNarrow ? NARROW_TAB : TAB)[id];
  const d = tabShape(width, edge);
  return (
    <Tip placement="top" lines={tip} note={note}>
      <ButtonBase
        disableRipple
        role="tab"
        id={`tab-${id}`}
        aria-selected={isOpen}
        aria-controls="side-panel"
        data-track={`Open ${id} tab`}
        onClick={onOpen}
        sx={{
          flex: "none",
          position: "relative",
          width,
          height: TAB.height,
          // The slants overlap, like folders in a drawer.
          ml: edge ? 0 : "-16px",
          zIndex: isOpen ? 2 : 1,
          color: isOpen ? TEXT : QUIET,
          fontSize: SIZE.body,
          fontWeight: 600,
          "&:hover svg": { filter: "brightness(1.25)" },
          "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "-4px" },
        }}
      >
        <Box component="span" sx={{ position: "absolute", inset: 0, transition: "transform 120ms", transform: `translateY(${isOpen ? 0 : BEHIND}px)` }}>
          <svg width={width} height={TAB.height} aria-hidden style={{ position: "absolute", inset: 0 }}>
            <path d={`${d}Z`} fill={isOpen ? RAISED_ON : VOID} />
            <path d={d} fill="none" stroke={isOpen ? RAISED_ON : LINE} strokeWidth={1.5} />
          </svg>
          <Box component="span" sx={{ position: "absolute", inset: 0, pr: edge === "left" ? "10px" : 0, pl: edge === "right" ? "10px" : 0, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", whiteSpace: "nowrap" }}>
            {children}
          </Box>
        </Box>
      </ButtonBase>
    </Tip>
  );
}

const WIDTH: Record<CardView, string> = { list: "336px", grid: "clamp(420px, 38vw, 640px)" };
/** What the panel's own borders and padding take of it. */
const AROUND = "25px";

const COMPUTER = /mac/i.test(navigator.platform) ? "Mac" : "computer";

/** Under both lists, always there, so nothing moves when you delete something. */
const TrashRow = ({ count, backTo, onClick }: { count: number; /** The list it was opened over, when it's open. */ backTo: string | null; onClick: () => void }) => (
  <Tip placement="top" lines={[{ label: backTo ? "Close Trash" : "Open Trash", hotkeys: ["trash"] }]}>
    <ButtonBase
      data-track="Open the Trash"
      aria-label={backTo ? `Back to ${backTo}` : `Trash, ${count}`}
      onClick={onClick}
      sx={{
        flex: "none",
        height: 32,
        width: "100%",
        px: "12px",
        gap: "8px",
        justifyContent: "flex-start",
        borderTop: `1px solid ${LINE}`,
        borderRadius: "0 0 8px 8px",
        color: QUIET,
        fontSize: SIZE.body,
        fontWeight: 500,
        "&:hover": { bgcolor: HOVER },
        "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "-2px" },
      }}
    >
      {backTo ? <ArrowBackIcon sx={{ fontSize: 18 }} /> : <DeleteOutlineIcon sx={{ fontSize: 18 }} />}
      {backTo ? `Back to ${backTo}` : "Trash"}
      {!backTo && count > 0 && (
        <Box component="span" sx={{ fontSize: SIZE.small, fontWeight: 400, fontVariantNumeric: "tabular-nums" }}>
          {count}
        </Box>
      )}
    </ButtonBase>
  </Tip>
);

type SidePanelProps = {
  tab: SideTab;
  onTab: (tab: SideTab) => void;
  view: PlaylistView;
  /** Which list the player is on, so Chat goes back to it. */
  source: Source;
  clipCount: number;
  gameCount: number;
  cardView: CardView;
  onCardView: (view: CardView) => void;
  selectedCount: number;
  trashCount: number;
  isTrashOpen: boolean;
  /** Opens it, or goes back to the list. */
  onTrash: () => void;
  children: ReactNode;
};

/** What's beside the player: folders, one open at a time. */
export function SidePanel({ tab, onTab, view, source, clipCount, gameCount, cardView, onCardView, selectedCount, trashCount, isTrashOpen, onTrash, children }: SidePanelProps) {
  /** A game isn't deleted from here, and there's one way to show them, so there's nothing to put under those. */
  const hasFooter = tab !== "chat" && (tab !== "games" || isTrashOpen);
  const isNarrow = cardView === "list";
  const picking: ComponentProps<typeof Tip>["lines"] = [
    { label: "Previous or next", hotkeys: ["previous", "next"] },
    { label: "Select up to here", hotkeys: ["selectRange"] },
    { label: "Select one more", hotkeys: ["selectMore"] },
  ];
  const numberSx = { fontSize: SIZE.small, fontWeight: 400, color: QUIET, fontVariantNumeric: "tabular-nums" };
  // Only while List and Grid trade places, so it keeps up when the window itself is resized.
  const [isGliding, setIsGliding] = useState(false);
  const pickView = (next: CardView) => {
    if (next !== cardView) setIsGliding(true);
    onCardView(next);
  };
  const about = [view.shuffles ? "A new mix after every Wii sync." : "", view.gameSaves > 0 ? "The TM:CE save is always on the card too." : ""].filter(Boolean).join(" ");
  const views = [
    { value: "list" as const, label: "List", icon: <FormatListBulletedIcon sx={{ fontSize: 18 }} /> },
    { value: "grid" as const, label: "Grid", icon: <GridViewIcon sx={{ fontSize: 16 }} /> },
  ];
  return (
    <Box
      component="aside"
      aria-label="Scenarios, clips, games and chat"
      data-track-area="Side panel"
      data-track-view={isTrashOpen ? "Trash" : tab === "scenarios" ? `Scenarios on the card: ${cardView}` : tab === "clips" ? `Clips: ${cardView}` : tab === "games" ? "Games" : "Chat"}
      onTransitionEnd={(e) => e.target === e.currentTarget && setIsGliding(false)}
      sx={{ flex: "none", width: WIDTH[cardView], ...(isGliding && { transition: "width 220ms cubic-bezier(0.2, 0, 0, 1)" }), "@media (prefers-reduced-motion: reduce)": { transition: "none" }, minHeight: 0, display: "flex", flexDirection: "column" }}
    >
      <Box sx={{ flex: "none", height: TAB.height, display: "flex", alignItems: "flex-end" }}>
        <Box role="tablist" aria-label="Side panel" sx={{ flex: 1, display: "flex" }}>
          <FolderTab
            id="scenarios"
            edge="left"
            isNarrow={isNarrow}
            isOpen={tab === "scenarios" && !isTrashOpen}
            onOpen={() => onTab("scenarios")}
            note={about || undefined}
            tip={tab === "scenarios" ? picking : [{ label: "Scenarios on the card", hotkeys: ["scenarios"] }]}
          >
            {selectedCount > 1 && source === "scenarios" ? `${selectedCount} selected` : "Scenarios"}
            {!isNarrow && (
              <Box component="span" sx={numberSx}>
                {view.card.length}/{view.cap}
              </Box>
            )}
          </FolderTab>
          <FolderTab id="clips" isNarrow={isNarrow} isOpen={tab === "clips" && !isTrashOpen} onOpen={() => onTab("clips")} tip={tab === "clips" ? picking : [{ label: "What you kept with D-pad right", hotkeys: ["clips"] }]}>
            Clips
            {clipCount > 0 && !isNarrow && (
              <Box component="span" sx={numberSx}>
                {clipCount}
              </Box>
            )}
          </FolderTab>
          <FolderTab id="games" isNarrow={isNarrow} isOpen={tab === "games" && !isTrashOpen} onOpen={() => onTab("games")} tip={tab === "games" ? picking.slice(0, 1) : [{ label: "Whole games, to watch and ask Claude about", hotkeys: ["games"] }]}>
            Games
            {gameCount > 0 && !isNarrow && (
              <Box component="span" sx={numberSx}>
                {gameCount}
              </Box>
            )}
          </FolderTab>
          <Box sx={{ flex: 1 }} />
          {/* On the other side, since it's about whichever one you picked in the lists. */}
          <FolderTab id="chat" edge="right" isNarrow={isNarrow} isOpen={tab === "chat"} onOpen={() => onTab("chat")} tip={[{ label: "Ask Claude about this one", hotkeys: ["chat"] }]}>
            Chat
          </FolderTab>
        </Box>
      </Box>
      <Box
        id="side-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        sx={{
          position: "relative",
          zIndex: 3,
          flex: 1,
          minHeight: 0,
          mt: "-1px",
          p: hasFooter ? "6px 11px 0" : tab === "games" ? "6px 11px 4px" : "14px 11px 11px",
          display: "flex",
          flexDirection: "column",
          border: `1.5px solid ${RAISED_ON}`,
          borderTopWidth: 5,
          borderRadius: "0 0 10px 10px",
          bgcolor: FIELD,
          ...(isGliding && { overflow: "hidden" }),
        }}
      >
        {/* Already as wide as it's going to be, so the edge uncovers it instead of squeezing it. */}
        <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", ...(isGliding && { width: `calc(${WIDTH[cardView]} - ${AROUND})` }) }}>
          {isTrashOpen && trashCount > 0 && (
            <Box sx={{ flex: "none", height: 28, display: "flex", alignItems: "center", gap: "6px", fontSize: SIZE.body }}>
              <Box component="h2" sx={{ m: 0, font: "inherit", fontSize: SIZE.title, fontWeight: 700 }}>
                Trash
              </Box>
              <Box component="span" sx={{ mr: "auto", color: QUIET, fontVariantNumeric: "tabular-nums" }}>
                {trashCount}
              </Box>
              <Tooltip describeChild title={`After that, scenarios move to the Trash on your ${COMPUTER} and clips are deleted`}>
                <Box component="span" sx={{ color: QUIET }}>
                  Kept for 30 days
                </Box>
              </Tooltip>
            </Box>
          )}
          {children}
        </Box>
        {hasFooter && (
          <Box sx={{ flex: "none", position: "relative", mx: "-11px" }}>
            <TrashRow count={trashCount} backTo={isTrashOpen ? (tab === "clips" ? "Clips" : tab === "games" ? "Games" : "Scenarios") : null} onClick={onTrash} />
            <Box role="group" aria-label="Show as" sx={{ display: "flex", gap: "2px", position: "absolute", right: "5px", top: "4px" }}>
              {views.map(({ value, label, icon }) => (
                <Tip key={value} placement="top" lines={[{ label }]}>
                  <ButtonBase
                    aria-label={label}
                    aria-pressed={cardView === value}
                    data-track={`Show as ${value}`}
                    onClick={() => pickView(value)}
                    sx={{ width: 28, height: 26, borderRadius: "6px", color: cardView === value ? TEXT : QUIET, bgcolor: cardView === value ? RAISED_ON : "transparent", "&:hover": { bgcolor: cardView === value ? RAISED_ON : HOVER } }}
                  >
                    {icon}
                  </ButtonBase>
                </Tip>
              ))}
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
}

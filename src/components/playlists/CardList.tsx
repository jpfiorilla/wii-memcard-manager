import { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, Tooltip, Typography } from "@mui/material";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import CheckIcon from "@mui/icons-material/CheckRounded";
import GridViewIcon from "@mui/icons-material/GridView";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import { StillPreview } from "@/components/preview/StillPreview";
import type { CardRecording } from "@/vite-env";
import { Tip } from "@/components/controls/Tip";
import { Segmented } from "@/components/controls/Segmented";
import { FOCUS_BLUE, RADIUS, PINK, SIZE, STAGE, TEXT, VOID, chosenOfMany, notChosen, picked } from "@/theme/tokens";
import type { ClickKeys } from "./selection";
import type { PlaylistView } from "./types";

type CardView = "list" | "grid";
const VIEW_KEY = "card-view";
/** "stills" is what the grid was saved as up to 1.8.2. */
const savedView = (): CardView => (["grid", "stills"].includes(localStorage.getItem(VIEW_KEY) ?? "") ? "grid" : "list");

/** Keeps a passing pointer from setting off every still it crosses. */
const HOVER_DELAY_MS = 120;

const nameSx = { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

/** Says "this one too" when several are selected. */
const Check = ({ size }: { size: number }) => (
  <Box component="span" sx={{ flex: "none", width: size, height: size, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: PINK, color: VOID }}>
    <CheckIcon sx={{ fontSize: size - 4, stroke: "currentColor", strokeWidth: 1.5 }} />
  </Box>
);

type CardListProps = {
  view: PlaylistView;
  /** The one in the player. */
  selected: CardRecording | null;
  /** Every selected one, that one included. */
  chosen: CardRecording[];
  /** The still playing in place because the pointer is on it. */
  hoveredPath: string | null;
  onHover: (path: string | null) => void;
  onSelect: (path: string, keys: ClickKeys) => void;
  /** The ones the open right-click menu is about. */
  menuPaths: string[];
  onMenu: (recording: CardRecording, e: React.MouseEvent) => void;
};

/** What's on the card, by name or by first moment. Pointing at a still plays it in place. */
export function CardList({ view, selected, chosen, hoveredPath, onHover, onSelect, menuPaths, onMenu }: CardListProps) {
  const [cardView, setCardView] = useState(savedView);
  const selectedRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isGrid = cardView === "grid";
  const hasMany = chosen.length > 1;

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => selectedRef.current?.scrollIntoView({ block: "nearest" }), [selected?.path, cardView]);

  const show = (next: CardView) => {
    localStorage.setItem(VIEW_KEY, next);
    setCardView(next);
    onHover(null);
  };
  const hover = (path: string | null) => {
    clearTimeout(timer.current);
    // The selected one is already playing big.
    timer.current = setTimeout(() => onHover(path === selected?.path ? null : path), HOVER_DELAY_MS);
  };

  const rowProps = (r: CardRecording) => {
    const isSelected = r.path === selected?.path;
    return {
      ref: isSelected ? selectedRef : undefined,
      "aria-current": isSelected,
      "aria-pressed": chosen.includes(r),
      "data-track": `Pick savestate from ${cardView}`,
      "data-track-detail": r.name,
      onClick: (e: React.MouseEvent) => {
        clearTimeout(timer.current);
        onSelect(r.path, { shift: e.shiftKey, more: e.metaKey || e.ctrlKey });
      },
      onContextMenu: (e: React.MouseEvent) => {
        clearTimeout(timer.current);
        onMenu(r, e);
      },
      style: menuPaths.includes(r.path) && !chosen.includes(r) ? { boxShadow: "inset 0 0 0 1.5px #8b7aad" } : undefined,
      ...(isGrid && {
        onMouseEnter: () => hover(r.path),
        onFocus: (e: React.FocusEvent<HTMLElement>) => e.currentTarget.matches(":focus-visible") && hover(r.path),
        onBlur: () => hover(null),
      }),
    };
  };

  const alwaysOn = view.gameSaves > 0 ? "TM:CE's own save is always on the card too." : "";
  const about = [view.shuffles ? "A new mix after every Wii sync." : "", alwaysOn].filter(Boolean).join(" ");

  return (
    <Box
      component="aside"
      aria-label="Scenarios on the card"
      data-track-area="Scenarios on the card"
      data-track-view={`Scenarios on the card: ${cardView}`}
      sx={{ flex: "none", width: isGrid ? "clamp(420px, 38vw, 640px)" : 292, minHeight: 0, display: "flex", flexDirection: "column" }}
    >
      <Box sx={{ flex: "none", height: 42, display: "flex", alignItems: "flex-start", lineHeight: "34px" }}>
        <Tip lines={[
              { label: "Previous or next", hotkeys: ["previous", "next"] },
              { label: "Select up to here", hotkeys: ["selectRange"] },
              { label: "Select one more", hotkeys: ["selectMore"] },
            ]}>
          <Typography component="h2" sx={{ fontSize: SIZE.body, lineHeight: "inherit", fontWeight: 600 }}>
            {chosen.length > 1 ? `${chosen.length} scenarios selected` : "Scenarios on the card"}
          </Typography>
        </Tip>
        <Box sx={{ flex: 1, pl: "8px" }}>
          <Tooltip describeChild title={about}>
            <Box component="span" sx={{ fontSize: SIZE.small, color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
              {view.card.length}/{view.cap}
            </Box>
          </Tooltip>
        </Box>
        <Segmented
          label="Show as"
          value={cardView}
          onChange={show}
          options={[
            { value: "list", label: "List", icon: <FormatListBulletedIcon sx={{ fontSize: 20 }} /> },
            { value: "grid", label: "Grid", icon: <GridViewIcon sx={{ fontSize: 18 }} /> },
          ]}
        />
      </Box>

      <Box
        onMouseLeave={() => hover(null)}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          // Picked and hovered backgrounds reach past the edges, so icons and stills line up with the heading.
          mx: isGrid ? "-5px" : "-10px",
          display: isGrid ? "grid" : "flex",
          flexDirection: "column",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          alignContent: "start",
          gap: isGrid ? "4px" : 0,
        }}
      >
        {view.card.map((r) => {
          const isSelected = r.path === selected?.path;
          const isChosen = chosen.includes(r);
          return isGrid ? (
            <ButtonBase
              key={r.path}
              {...rowProps(r)}
              sx={{
                p: "5px",
                minWidth: 0,
                borderRadius: RADIUS.control,
                color: isChosen ? "text.primary" : "text.secondary",
                display: "flex",
                flexDirection: "column",
                gap: "5px",
                ...(hasMany ? (isChosen ? chosenOfMany : notChosen) : picked(isChosen)),
                // The one in the player has the ring.
                ...(hasMany && isSelected && { boxShadow: `inset 0 0 0 2px ${TEXT}` }),
                "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "-2px" },
              }}
            >
              <Box sx={{ position: "relative", width: "100%", aspectRatio: "440 / 260", borderRadius: RADIUS.small, overflow: "hidden", bgcolor: STAGE }}>
                <StillPreview recording={r} isPlaying={r.path === hoveredPath} />
                {hasMany && isChosen && (
                  <Box sx={{ position: "absolute", top: 6, right: 6 }}>
                    <Check size={22} />
                  </Box>
                )}
              </Box>
              <Box sx={{ width: "100%", display: "flex", alignItems: "center", gap: "5px", fontSize: SIZE.body, lineHeight: "18px", fontWeight: isSelected ? 500 : 400, textAlign: "left" }}>
                {r.opponent !== null && <CharacterIcon ckind={r.opponent} costume={r.opponentCostume} size={16} />}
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
                gap: "8px",
                borderRadius: RADIUS.small,
                textAlign: "left",
                fontSize: SIZE.body,
                fontWeight: isSelected ? 600 : 400,
                color: isChosen ? "text.primary" : "text.secondary",
                ...(hasMany ? (isChosen ? chosenOfMany : notChosen) : picked(isChosen)),
                // The one in the player has the ring.
                ...(hasMany && isSelected && { boxShadow: `inset 0 0 0 2px ${TEXT}` }),
                "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "-2px" },
              }}
            >
              {r.opponent !== null ? <CharacterIcon ckind={r.opponent} costume={r.opponentCostume} size={18} /> : <Box sx={{ width: 18, flex: "none" }} />}
              <Box component="span" sx={nameSx}>
                {r.name}
              </Box>
              {hasMany && isChosen && <Check size={16} />}
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}

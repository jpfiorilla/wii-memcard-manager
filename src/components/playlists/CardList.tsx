import { Fragment, useEffect, useRef } from "react";
import { Box, ButtonBase } from "@mui/material";
import CheckIcon from "@mui/icons-material/CheckRounded";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import { signed } from "@/components/preview/plusMinus";
import { StillPreview } from "@/components/preview/StillPreview";
import type { CardRecording, MissedPunish } from "@/vite-env";
import { FIELD, FOCUS_BLUE, HOVER, ON_STAGE_BACKGROUND, RADIUS, PINK, PINK_TEXT, QUIET, SIZE, STAGE, TEXT, VOID, chosenOfMany, notChosen, picked } from "@/theme/tokens";
import { byDate, shortDate, withoutDate } from "./dateGroups";
import type { ClickKeys } from "./selection";
import type { CardView } from "./useCardView";
import { useNow } from "@/hooks/useNow";

/** Keeps a passing pointer from setting off every still it crosses. */
const HOVER_DELAY_MS = 120;

/** How tall a date is, so what you go to doesn't end up behind one. */
const HEADING = 34;

const nameSx = { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

/** Says "this one too" when several are selected. */
const Check = ({ size }: { size: number }) => (
  <Box component="span" sx={{ flex: "none", width: size, height: size, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: PINK, color: VOID }}>
    <CheckIcon sx={{ fontSize: size - 4, stroke: "currentColor", strokeWidth: 1.5 }} />
  </Box>
);

/** How plus you were, and what would have hit. */
const WhatFor = ({ punish: { plus, move } }: { punish: MissedPunish }) => (
  <Box component="span" sx={{ flex: "none", fontSize: SIZE.small, fontWeight: 400, color: QUIET, whiteSpace: "nowrap" }}>
    <Box component="span" sx={{ color: PINK_TEXT, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
      {signed(plus)}
    </Box>{" "}
    {move}
  </Box>
);

/** When a clip was, where its heading is longer than a day, or what something in the Trash was. */
const Quiet = ({ children }: { children: string }) => (
  <Box component="span" sx={{ flex: "none", fontSize: SIZE.small, fontWeight: 400, color: QUIET, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
    {children}
  </Box>
);

/** Stays at the top while what's under it scrolls by. */
const headingSx = { gridColumn: "1 / -1", position: "sticky", top: 0, zIndex: 1, flex: "none", m: 0, height: HEADING, bgcolor: FIELD, display: "flex", alignItems: "flex-end", pb: "3px", fontSize: SIZE.body, lineHeight: "20px", fontWeight: 600, color: TEXT };

const Count = ({ of }: { of: number }) => (
  <Box component="span" sx={{ fontWeight: 400, color: QUIET, fontVariantNumeric: "tabular-nums" }}>
    {of}
  </Box>
);

/** A page of a calendar with the day on it, or a whole month of them. */
const CalendarPage = ({ day }: { day?: number }) => (
  <svg width={20} height={20} viewBox="0 0 20 20" fill="none" stroke={QUIET} strokeWidth={1.4} strokeLinecap="round" aria-hidden style={{ flex: "none" }}>
    <rect x={2} y={3.2} width={16} height={15} rx={3} />
    <path d="M6.5 1.5v3M13.5 1.5v3" />
    {day ? (
      <text x={10} y={15} textAnchor="middle" fill={TEXT} stroke="none" fontSize={10} fontWeight={700} style={{ fontVariantNumeric: "tabular-nums" }}>
        {day}
      </text>
    ) : (
      <path d="M6 9.5h.01M10 9.5h.01M14 9.5h.01M6 13.5h.01M10 13.5h.01M14 13.5h.01" strokeWidth={2} />
    )}
  </svg>
);

/** Clicking it selects everything under it. */
const DateHeading = ({ title, day, items, onSelectAll }: { title: string; day?: number; items: CardRecording[]; onSelectAll: (paths: string[]) => void }) => (
  <Box component="h2" sx={headingSx}>
    <ButtonBase
      data-track="Select everything under a date"
      aria-label={`Select all ${items.length} from ${title}`}
      onClick={() => onSelectAll(items.map((r) => r.path))}
      sx={{ font: "inherit", color: "inherit", px: "5px", py: "2px", gap: "6px", borderRadius: RADIUS.small, "&:hover": { bgcolor: HOVER }, "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "-2px" } }}
    >
      <CalendarPage day={day} />
      {title} <Count of={items.length} />
    </ButtonBase>
  </Box>
);

type CardListProps = {
  card: CardRecording[];
  /** Under Today, Yesterday and so on, with the date off their names. In the Trash it's when they were deleted. */
  isByDate: boolean;
  onSelectAll: (paths: string[]) => void;
  cardView: CardView;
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

/** Scenarios on the card, or clips, by name or by first moment. Pointing at a still plays it in place. */
export function CardList({ card, isByDate, onSelectAll, cardView, selected, chosen, hoveredPath, onHover, onSelect, menuPaths, onMenu }: CardListProps) {
  const selectedRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isGrid = cardView === "grid";
  const hasMany = chosen.length > 1;
  const now = useNow();
  const isTrash = Boolean(card[0]?.trashed);
  const punishes = isTrash ? [] : card.filter((r) => r.punish);
  const groups = isByDate ? byDate(isTrash ? card : card.filter((r) => !r.punish), now, (r) => r.trashed?.at ?? r.mtimeMs) : [];

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => void selectedRef.current?.scrollIntoView({ block: "nearest" }), [selected?.path, cardView]);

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

  /** `isOneDay` when a heading over it already says which, null without one. */
  const itemFor = (r: CardRecording, isOneDay: boolean | null) => {
    // In the Trash the heading is about when it was deleted, so the date in the name says something else. It only fits in the list.
    const name = isOneDay === null || (r.trashed && !isGrid) ? r.name : withoutDate(r.name);
    const note = r.trashed ? r.trashed.from !== "clips" && <Quiet>{r.trashed.from === "wii" ? "Deleted on Wii" : "Scenario"}</Quiet> : isOneDay === false && <Quiet>{shortDate(r.mtimeMs)}</Quiet>;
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
          {/* Beside the name it would cut it off. */}
          {note && <Box sx={{ position: "absolute", top: 5, left: 5, px: "5px", borderRadius: "4px", lineHeight: "16px", display: "flex", bgcolor: ON_STAGE_BACKGROUND }}>{note}</Box>}
          {hasMany && isChosen && (
            <Box sx={{ position: "absolute", top: 6, right: 6 }}>
              <Check size={22} />
            </Box>
          )}
        </Box>
        <Box sx={{ width: "100%", display: "flex", alignItems: "center", gap: "5px", fontSize: SIZE.body, lineHeight: "18px", fontWeight: isSelected ? 500 : 400, textAlign: "left" }}>
          {r.opponent !== null && <CharacterIcon ckind={r.opponent} costume={r.opponentCostume} size={16} />}
          <Box component="span" sx={nameSx}>
            {name}
          </Box>
        </Box>
        {r.punish && (
          <Box sx={{ width: "100%", mt: "-5px", textAlign: "left" }}>
            <WhatFor punish={r.punish} />
          </Box>
        )}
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
          px: "5px",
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
          {name}
        </Box>
        {note}
        {r.punish && <WhatFor punish={r.punish} />}
        {hasMany && isChosen && <Check size={16} />}
      </ButtonBase>
    );
  };

  return (
    <Box
      onMouseLeave={() => hover(null)}
      sx={{
        flex: 1,
        minHeight: 0,
        overflowY: "auto",
        scrollPaddingTop: isByDate ? `${HEADING}px` : undefined,
        // Picked and hovered backgrounds reach past the edges, so what's in them lines up.
        mx: "-5px",
        display: isGrid ? "grid" : "flex",
        flexDirection: "column",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        alignContent: "start",
        gap: isGrid ? "4px" : 0,
      }}
    >
      {groups.map(({ title, day, items }) => (
        <Fragment key={title}>
          <DateHeading title={title} day={day} items={items} onSelectAll={onSelectAll} />
          {items.map((r) => itemFor(r, day !== undefined))}
        </Fragment>
      ))}
      {!isByDate && card.filter((r) => !r.punish).map((r) => itemFor(r, null))}
      {punishes.length > 0 && (
        <Box component="h2" sx={{ ...headingSx, px: "5px", gap: "6px" }}>
          Missed punishes <Count of={punishes.length} />
        </Box>
      )}
      {punishes.map((r) => itemFor(r, null))}
    </Box>
  );
}

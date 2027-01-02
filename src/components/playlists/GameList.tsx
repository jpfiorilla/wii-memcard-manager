import { Fragment, memo, useEffect, useMemo, useRef } from "react";
import { Box, ButtonBase, CircularProgress, Tooltip, Typography } from "@mui/material";
import { CharacterIcon, characterLabel } from "@/components/memcard/CharacterIcon";
import { clock } from "@/components/preview/clock";
import { THEM } from "@/components/preview/colors";
import { useListMotion } from "@/hooks/useListMotion";
import { useNow } from "@/hooks/useNow";
import type { CardRecording, GameOf, Lesson } from "@/vite-env";
import { Whistle } from "@/components/lessons/Whistle";
import { FOCUS_BLUE, HOVER, LINE, PINK_TEXT, QUIET, RADIUS, SIZE, TEXT, picked } from "@/theme/tokens";
import { CalendarPage, Count, HEADING, headingSx } from "./DateHeading";
import { byDate, shortDate } from "./dateGroups";
import { bySet, nameOf } from "./sets";

/** Where a new stock starts, so two of them don't run together. */
const GAP = 0.8;

/** Every stock in the game, yours over theirs, as long as it lasted. */
const Stocks = memo(({ game: { stocks, length } }: { game: GameOf }) => (
  <svg viewBox="0 0 100 13" preserveAspectRatio="none" aria-hidden style={{ flex: 1, minWidth: 0, height: 13, display: "block" }}>
    {stocks.map(({ who, from, to }) => (
      <rect key={`${who} ${from}`} x={(from / length) * 100} width={Math.max(0.6, ((to - from) / length) * 100 - (to < length - 1 ? GAP : 0))} y={who === "you" ? 0 : 8} height={5} rx={0.6} ry={2} fill={who === "you" ? PINK_TEXT : THEM} />
    ))}
  </svg>
));
Stocks.displayName = "Stocks";

/** The winner's last stocks, the way the game ended. */
export const StocksLeft = ({ recording: { opponent, opponentCostume, game }, size = 15 }: { recording: CardRecording; size?: number }) => {
  if (!game?.winner || opponent === null) return null;
  const isYou = game.winner === "you";
  const { ckind, costume } = isYou ? game.you : { ckind: opponent, costume: opponentCostume ?? 0 };
  const left = game.left[isYou ? 0 : 1];
  return (
    <Box component="span" role="img" aria-label={`${isYou ? "You" : "They"} won with ${left} ${left === 1 ? "stock" : "stocks"}`} sx={{ flex: "none", display: "flex", gap: "1px" }}>
      {Array.from({ length: left }, (_, i) => (
        <CharacterIcon key={i} ckind={ckind} costume={costume} size={size} />
      ))}
    </Box>
  );
};

type GameListProps = {
  games: CardRecording[];
  lessons: Lesson[];
  onLesson: (id: string) => void;
  onAddLesson: (files?: File[]) => void;
  selected: CardRecording | null;
  onSelect: (path: string) => void;
  menuPath: string | null;
  onMenu: (recording: CardRecording, e: React.MouseEvent) => void;
};

/** Your games by day and by set, one line for each with how it went. */
export function GameList({ games, lessons, onLesson, onAddLesson, selected, onSelect, menuPath, onMenu }: GameListProps) {
  const selectedRef = useRef<HTMLButtonElement>(null);
  const now = useNow();
  useEffect(() => void selectedRef.current?.scrollIntoView({ block: "nearest" }), [selected?.path]);
  const days = useMemo(() => {
    // A lesson goes over the games it's about.
    const all = [...lessons.map((lesson) => ({ at: lesson.at, lesson, game: null })), ...games.map((game) => ({ at: game.mtimeMs, lesson: null, game }))].sort((a, b) => b.at - a.at);
    return byDate(all, now, (x) => x.at).map(({ items, ...day }) => {
      const played = items.flatMap((x) => x.game ?? []);
      return { ...day, count: played.length, lessons: items.flatMap((x) => x.lesson ?? []), sets: bySet(played) };
    });
  }, [games, lessons, now]);
  const box = useRef<HTMLDivElement>(null);
  useListMotion(box, days.flatMap(({ title, lessons: taken, sets }) => [title, ...taken.map((l) => l.id), ...sets.flatMap(({ games: played }) => [`${title} ${played[played.length - 1].path}`, ...played.map((r) => r.path)])]), "");
  return (
    <Box
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files.length) onAddLesson([...e.dataTransfer.files]);
      }}
      sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
    >
    <Box ref={box} sx={{ position: "relative", flex: 1, minHeight: 0, overflowY: "auto", mx: "-5px", px: "5px", scrollPaddingTop: `${HEADING}px`, scrollPaddingBottom: "4px" }}>
      {!days.length && <Box sx={{ height: "100%", display: "flex" }}><NoGames /></Box>}
      {days.map(({ title, day, count, lessons: taken, sets }) => (
        <Fragment key={title}>
          <Box component="h2" data-item={title} sx={{ ...headingSx, mx: "-5px", px: "5px", gap: "6px" }}>
            <CalendarPage day={day} />
            {title} {count > 0 && <Count of={count} />}
          </Box>
          {taken.map((l) => (
            <ButtonBase
              key={l.id}
              data-item={l.id}
              data-track="Open a lesson"
              onClick={() => onLesson(l.id)}
              sx={{ width: "100%", height: 36, mb: "8px", px: "8px", gap: "10px", justifyContent: "flex-start", borderRadius: RADIUS.small, fontSize: SIZE.body, fontWeight: 600, color: TEXT, "&:hover": { bgcolor: HOVER }, "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "-2px" } }}
            >
              <Whistle />
              <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {l.title || "Lesson"}
              </Box>
              {l.isReading && <CircularProgress size={14} sx={{ ml: "auto", flex: "none" }} />}
            </ButtonBase>
          ))}
          {sets.map(({ games: played, score }) => (
            <Box key={played[played.length - 1].path} component="section" sx={{ mb: "8px" }}>
              <Box component="h3" data-item={`${title} ${played[played.length - 1].path}`} sx={{ m: 0, height: 28, display: "flex", alignItems: "center", gap: "6px", fontSize: SIZE.body, fontWeight: 500, color: TEXT }}>
                {played[0].opponent !== null && <CharacterIcon ckind={played[0].opponent} costume={played[0].opponentCostume} size={17} />}
                <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {nameOf(played[0]) ?? characterLabel(played[0].opponent ?? 0)}
                </Box>
                <Box component="span" sx={{ ml: "auto", flex: "none", fontSize: SIZE.small, fontWeight: 400, color: QUIET, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                  {[day === undefined && shortDate(played[0].mtimeMs), played.length > 1 && `Set, ${score.join("\u2013")}`].filter(Boolean).join(" · ")}
                </Box>
              </Box>
              {played.map((r) => {
                const isSelected = r.path === selected?.path;
                const game = r.game!;
                return (
                  <ButtonBase
                    key={r.path}
                    data-item={r.path}
                    ref={isSelected ? selectedRef : undefined}
                    aria-current={isSelected}
                    aria-label={`${r.name}, ${clock(game.length)}`}
                    data-track="Pick a game"
                    onClick={() => onSelect(r.path)}
                    onContextMenu={(e) => onMenu(r, e)}
                    style={r.path === menuPath && !isSelected ? { boxShadow: "inset 0 0 0 1.5px #8b7aad" } : undefined}
                    sx={{
                      width: "calc(100% + 10px)",
                      mx: "-5px",
                      px: "8px",
                      height: 34,
                      gap: "10px",
                      borderRadius: RADIUS.small,
                      fontSize: SIZE.body,
                      fontWeight: isSelected ? 600 : 400,
                      color: isSelected ? "text.primary" : "text.secondary",
                      ...picked(isSelected),
                      "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "-2px" },
                    }}
                  >
                    {/* The same width for every stage, so the stocks line up. */}
                    <Box component="span" sx={{ flex: "none", width: 28, textAlign: "left" }}>
                      {r.name.split(" ")[1]}
                    </Box>
                    <Stocks game={game} />
                    <Box component="span" sx={{ flex: "none", width: 32, textAlign: "right", color: QUIET, fontSize: SIZE.small, fontWeight: 400, fontVariantNumeric: "tabular-nums" }}>
                      {clock(game.length)}
                    </Box>
                    <Box component="span" sx={{ flex: "none", width: 63, display: "flex", justifyContent: "flex-end" }}>
                      <StocksLeft recording={r} />
                    </Box>
                  </ButtonBase>
                );
              })}
            </Box>
          ))}
        </Fragment>
      ))}
    </Box>
      <Tooltip describeChild placement="top" title="From a transcript, and the replays or scenarios it was about if you have them. You can also drop them here.">
        <ButtonBase
          data-track="Add a lesson"
          onClick={() => onAddLesson()}
          sx={{ flex: "none", height: 32, mx: "-11px", px: "12px", gap: "8px", justifyContent: "flex-start", borderTop: `1px solid ${LINE}`, borderRadius: "0 0 8px 8px", color: QUIET, fontSize: SIZE.body, fontWeight: 500, "&:hover": { bgcolor: HOVER }, "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "-2px" } }}
        >
          <Whistle />
          Add a lesson
        </ButtonBase>
      </Tooltip>
    </Box>
  );
}

/** Before there are any. */
const NoGames = () => (
  <Typography sx={{ m: "auto", px: "20px", fontSize: SIZE.aside, lineHeight: "23px", color: QUIET, textAlign: "center", textWrap: "balance" }}>
    Your games show up here when they end, and so do the ones you already have in your Slippi folder.
  </Typography>
);

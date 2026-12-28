import { Box, ButtonBase } from "@mui/material";
import { Tip } from "@/components/controls/Tip";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import { FOCUS_BLUE, PINK_TEXT } from "@/theme/tokens";
import type { GameOf, GameStock, Scene } from "@/vite-env";
import { clock } from "./clock";
import { THEM } from "./colors";

/** Enough to see what led up to it. */
const LEAD = 4 * 60;
const MOST_LEFT = 4;

type StockMarksProps = { game: GameOf; scene: Scene; onGoTo: (frame: number) => void };

/** Every stock on the timeline of a game: a head where it was lost, theirs over the line and yours under it. */
export function StockMarks({ game: { stocks, length }, scene, onGoTo }: StockMarksProps) {
  return stocks.filter((s) => s.isLost).map(({ who, to, percent }) => {
    const isYou = who === "you";
    const label = isYou ? "You lost a stock" : "You took a stock";
    return (
      <Tip key={`${who} ${to}`} placement="top" lines={[{ label }]} note={`${clock(to)}, at ${percent}%`}>
        <ButtonBase
          disableRipple
          aria-label={`${label}, ${clock(to)}`}
          data-testid="stock-mark"
          data-track="Go to a stock"
          data-track-detail={who}
          onClick={() => onGoTo(Math.max(0, to - LEAD))}
          sx={{ position: "absolute", ...(isYou ? { top: 15 } : { bottom: 15 }), width: 18, ml: "-9px", height: 28, display: "flex", flexDirection: isYou ? "column" : "column-reverse", alignItems: "center", justifyContent: "flex-start", gap: "1px", borderRadius: "4px", "&:hover img": { transform: "scale(1.15)" }, /* Only the head, so the line under it still scrubs. */ "&&": { pointerEvents: "none" }, "& img": { pointerEvents: "auto", transition: "transform 120ms" }, "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}` } }}
          style={{ left: `${(to / (length - 1)) * 100}%` }}
        >
          <Box sx={{ flex: "none", width: 3, height: 10, borderRadius: "2px", boxShadow: "0 0 0 1.5px #0b0716", bgcolor: isYou ? PINK_TEXT : THEM }} />
          <CharacterIcon ckind={isYou ? scene.hmn : scene.cpu} costume={isYou ? scene.hmnCostume : scene.cpuCostume} size={16} />
        </ButtonBase>
      </Tip>
    );
  });
}

/** How many they have left on a frame, counting the one they're on. */
export function stocksAt({ stocks, left }: GameOf, who: GameStock["who"], at: number): number {
  const lost = stocks.filter((s) => s.who === who && s.isLost);
  return Math.min(MOST_LEFT, lost.length + left[who === "you" ? 0 : 1]) - lost.filter((s) => s.to <= at).length;
}

/** Over someone's percent, like the game has them. */
export const StocksNow = ({ count, ckind, costume, isRight }: { count: number; ckind: number; costume: number; isRight?: boolean }) => (
  <Box role="img" aria-label={`${count} ${count === 1 ? "stock" : "stocks"} left`} sx={{ position: "absolute", bottom: "calc(100% + 4px)", ...(isRight ? { right: 2 } : { left: 2 }), display: "flex", gap: "2px" }}>
    {Array.from({ length: Math.max(0, count) }, (_, i) => (
      <CharacterIcon key={i} ckind={ckind} costume={costume} size={16} />
    ))}
  </Box>
);

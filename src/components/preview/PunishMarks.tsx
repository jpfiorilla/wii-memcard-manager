import { Box, ButtonBase } from "@mui/material";
import { Tip } from "@/components/controls/Tip";
import { FOCUS_BLUE, PINK_TEXT } from "@/theme/tokens";
import { THEM } from "./colors";
import { framesFor, type Punish } from "./punishes";

type PunishMarksProps = { missed: Punish[]; count: number; onGoTo: (frame: number) => void };

/** Missed punishes on the timeline: pink is one you missed, blue is one they did. */
export function PunishMarks({ missed, count, onGoTo }: PunishMarksProps) {
  return missed.map((punish) => {
    const { from, who, free, moves } = punish;
    const frames = framesFor(punish, moves[0]);
    const label = who === "you" ? "You missed a punish" : "They missed a punish";
    return (
      <Tip key={from} placement="top" lines={[{ label }]} note={`${moves[0].move}, ${frames} frames to do it`}>
        <ButtonBase
          disableRipple
          aria-label={`${label}, frame ${free + 1}`}
          data-testid="missed-punish"
          data-track="Go to missed punish"
          data-track-detail={who}
          onClick={() => onGoTo(free)}
          sx={{ position: "absolute", top: 6, width: 16, height: 28, ml: "-8px", borderRadius: "4px", "&:hover .mark": { transform: "scale(1.25)" }, "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}` } }}
          style={{ left: `${(free / (count - 1)) * 100}%` }}
        >
          <Box className="mark" sx={{ width: 8, height: 18, boxSizing: "border-box", borderRadius: "4px", border: "2px solid #0b0716", bgcolor: who === "you" ? PINK_TEXT : THEM, transition: "transform 120ms" }} />
        </ButtonBase>
      </Tip>
    );
  });
}

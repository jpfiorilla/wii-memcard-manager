import { Box, ButtonBase } from "@mui/material";
import { Tip } from "@/components/controls/Tip";
import { clock } from "@/components/preview/clock";
import { FOCUS_BLUE, LESSON, RADIUS, SIZE, TEXT } from "@/theme/tokens";
import type { LessonPlace } from "@/vite-env";
import { Whistle } from "./Whistle";
import { saidAt } from "./places";

type LessonMarksProps = { places: LessonPlace[]; at: number; count: number; isGame: boolean; onGoTo: (frame: number) => void };

/** Everywhere the coach talked about, on the timeline. */
export function LessonMarks({ places, at, count, isGame, onGoTo }: LessonMarksProps) {
  const now = saidAt(places, at);
  return places.map((p) => {
    const size = p === now ? 16 : 11;
    return (
      <Tip key={`${p.frame} ${p.said}`} placement="top" lines={[{ label: p.said || "They talked about this" }]} note={isGame ? clock(p.frame) : undefined}>
        <ButtonBase
          disableRipple
          aria-label={`Lesson, ${isGame ? clock(p.frame) : `frame ${p.frame + 1}`}`}
          data-testid="lesson-mark"
          data-track="Lesson: go to a dot"
          onClick={() => onGoTo(p.frame)}
          sx={{ position: "absolute", top: "50%", transform: "translate(-50%, -50%)", borderRadius: "50%", bgcolor: LESSON, boxShadow: "0 0 0 2px #0b0716", transition: "width 120ms, height 120ms", "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "2px" } }}
          style={{ left: `${(p.frame / Math.max(1, count - 1)) * 100}%`, width: size, height: size }}
        />
      </Tip>
    );
  });
}

/** What the coach said about this moment. */
export function LessonCaption({ places, at }: { places: LessonPlace[]; at: number }) {
  const now = saidAt(places, at);
  if (!now) return null;
  return (
    <Box
      data-testid="lesson-caption"
      sx={{ position: "absolute", top: 64, left: "50%", transform: "translateX(-50%)", width: "max-content", maxWidth: "min(460px, calc(100% - 48px))", display: "flex", gap: "12px", p: "12px 16px", borderRadius: RADIUS.control, bgcolor: "rgba(13, 2, 33, 0.88)", color: TEXT, fontSize: SIZE.title, lineHeight: "25px", pointerEvents: "none", textWrap: "pretty" }}
    >
      <Box sx={{ mt: "2px" }}>
        <Whistle size={21} />
      </Box>
      {now.said}
    </Box>
  );
}

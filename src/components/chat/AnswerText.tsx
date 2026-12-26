import { ButtonBase, Typography } from "@mui/material";
import type { Part } from "@/components/preview/part";
import { FOCUS, PINK, RAISED, SIZE, TEXT } from "@/theme/tokens";
import { piecesOf } from "./pieces";

type AnswerTextProps = {
  text: string;
  frameCount: number;
  /** The frames the player was sent to, while it's still there. */
  goTo: Part | null;
  onGoTo: (part: Part) => void;
};

/** An answer, with its frames as buttons: one goes there and waits, a range plays that part. */
export function AnswerText({ text, frameCount, goTo, onGoTo }: AnswerTextProps) {
  return text.split(/\n+/).map((paragraph, i) => (
    <Typography key={i} sx={{ fontSize: SIZE.reading, lineHeight: "25px", textWrap: "pretty", overflowWrap: "anywhere" }}>
      {piecesOf(paragraph, frameCount).map((piece, k) => {
        if (typeof piece === "string") return piece;
        const isOn = goTo?.from === piece.from && goTo.to === piece.to;
        const isPart = piece.to - piece.from > 1;
        const label = isPart ? `${piece.from + 1}-${piece.to}` : `${piece.from + 1}`;
        return (
          <ButtonBase
            key={k}
            aria-label={isPart ? `Play frames ${label}` : `Go to frame ${label}`}
            aria-pressed={isOn}
            data-track={isPart ? "Chat: play a part" : "Chat: go to a frame"}
            onClick={() => onGoTo({ ...piece })}
            sx={{
              mx: "1px",
              px: "6px",
              verticalAlign: "baseline",
              font: '600 15px/20px "DM Sans", system-ui, sans-serif',
              fontVariantNumeric: "tabular-nums",
              color: TEXT,
              bgcolor: isOn ? "rgba(255, 61, 154, 0.28)" : RAISED,
              border: `1px solid ${isOn ? PINK : "#5b4684"}`,
              borderRadius: "6px",
              "&:hover": { bgcolor: isOn ? "rgba(255, 61, 154, 0.36)" : "#3a2f5e" },
              ...FOCUS,
            }}
          >
            {label}
          </ButtonBase>
        );
      })}
    </Typography>
  ));
}

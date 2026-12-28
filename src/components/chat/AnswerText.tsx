import type { RefObject } from "react";
import { ButtonBase, Typography } from "@mui/material";
import { clock } from "@/components/preview/clock";
import { canDraw, momentOf, partFor, type Mark } from "@/components/preview/marks";
import type { Part } from "@/components/preview/part";
import type { Scene } from "@/vite-env";
import { FOCUS, PINK, RAISED, SIZE, TEXT } from "@/theme/tokens";
import { PointingWords } from "./PointingWords";
import { piecesOf } from "./pieces";

/** How answers move the player, and where they've sent it. */
export type Pointer = {
  /** The frames the player was sent to, while it's still there. */
  goTo: Part | null;
  /** What's drawn there. */
  mark: Mark | null;
  onGoTo: (part: Part, mark?: Mark) => void;
  /** Back to just the clip. */
  onLeave: () => void;
  /** The frame in the player, from 0. */
  frameRef: RefObject<number>;
};

type AnswerTextProps = {
  text: string;
  /** The frame it was asked on, from 1. */
  askedOn?: number;
  /** Null until it's loaded. */
  scene: Scene | null;
  /** Frames of a whole game are written as times. */
  isGame: boolean;
  pointer: Pointer;
};

const isSame = (a: Mark | null, b: Mark) => JSON.stringify(a) === JSON.stringify(b);

/**
 * An answer, with its frames as buttons: one goes there and waits, a range plays that part. Words that point at
 * something go to where it is and draw it, until they're clicked again or the player moves on.
 */
export function AnswerText({ text, askedOn, scene, isGame, pointer: { goTo, mark, onGoTo, onLeave, frameRef } }: AnswerTextProps) {
  const point = (m: Mark) => {
    if (!scene) return;
    const part = partFor(scene, m, frameRef.current ?? 0);
    onGoTo(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? momentOf(part) : part, m);
  };
  return text.split(/\n+/).map((paragraph, i) => (
    <Typography key={i} sx={{ fontSize: SIZE.reading, lineHeight: "29px", textWrap: "pretty", overflowWrap: "anywhere" }}>
      {piecesOf(paragraph, scene?.frames.length ?? 0, (m) => scene !== null && canDraw(scene, m), askedOn && askedOn - 1).map((piece, k) => {
        if (typeof piece === "string") return piece;
        if ("mark" in piece) {
          const isDrawn = isSame(mark, piece.mark);
          return (
            <PointingWords key={k} isOn={isDrawn} onToggle={() => (isDrawn ? onLeave() : point(piece.mark))}>
              {piece.words}
            </PointingWords>
          );
        }
        const isOn = !mark && goTo?.from === piece.from && goTo.to === piece.to;
        const isPart = piece.to - piece.from > 1;
        const say = (frame: number) => (isGame ? clock(frame) : `${frame + 1}`);
        const label = isPart ? `${say(piece.from)}-${say(piece.to - 1)}` : say(piece.from);
        return (
          <ButtonBase
            key={k}
            aria-label={isGame ? `${isPart ? "Play" : "Go to"} ${label}` : isPart ? `Play frames ${label}` : `Go to frame ${label}`}
            aria-pressed={isOn}
            data-track={isPart ? "Chat: play a part" : "Chat: go to a frame"}
            onClick={() => onGoTo({ ...piece })}
            sx={{
              mx: "1px",
              px: "6px",
              verticalAlign: "baseline",
              font: '600 17px/24px "DM Sans", system-ui, sans-serif',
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

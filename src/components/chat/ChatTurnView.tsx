import { useState } from "react";
import { Box, Button, ButtonBase, Tooltip, Typography } from "@mui/material";
import CheckIcon from "@mui/icons-material/CheckRounded";
import FlagOutlinedIcon from "@mui/icons-material/OutlinedFlag";
import FlagIcon from "@mui/icons-material/Flag";
import type { ChatTurn, Scene } from "@/vite-env";
import { CONTROL, FOCUS, HOVER, LINE, QUIET, RADIUS, RAISED, SIZE, TEXT, VOID } from "@/theme/tokens";
import { AnswerText, type Pointer } from "./AnswerText";
import { OfferCard } from "./OfferCard";
import { TriesChart } from "./TriesChart";

const GREEN = "#5fe39a";
const AMBER = "#ffc145";

export function QuestionBubble({ children }: { children: string }) {
  return (
    <Box sx={{ alignSelf: "flex-end", maxWidth: "88%", px: "12px", py: "8px", borderRadius: "12px 12px 4px 12px", bgcolor: RAISED, fontSize: SIZE.reading, lineHeight: "29px", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{children}</Box>
  );
}

const cents = (cost: number) => (cost < 0.01 ? "Less than a cent" : `About ${Math.round(cost * 100)}¢`);

type ChatTurnViewProps = {
  isGame: boolean;
  turn: ChatTurn;
  scene: Scene | null;
  pointer: Pointer;
  onMarkWrong: (why: string | null) => void;
  /** Null turns it down. */
  onAnswerOffer: (text: string | null) => void;
  onNotes: () => void;
};

/** A question and its answer: what it looked at, the answer, and a flag for when it's wrong. */
export function ChatTurnView({ turn, scene, isGame, pointer, onMarkWrong, onAnswerOffer, onNotes }: ChatTurnViewProps) {
  const [why, setWhy] = useState<string | null>(null);
  const isWrong = turn.wrong !== undefined;
  const isSure = turn.unchecked.length === 0;
  return (
    <>
      <QuestionBubble>{turn.question}</QuestionBubble>
      <Box sx={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: "6px", fontSize: SIZE.aside, lineHeight: "23px", color: QUIET }}>
          <Tooltip
            describeChild
            placement="top-start"
            title={
              <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                {turn.looked.map((l) => (
                  <span key={l}>{l[0].toUpperCase() + l.slice(1)}</span>
                ))}
                <Box component="span" sx={{ color: QUIET }}>{turn.isOnPlan ? "On your Claude plan" : cents(turn.cost)}</Box>
              </Box>
            }
          >
            <Box component="span" tabIndex={0} sx={{ display: "flex", alignItems: "center", gap: "6px", borderRadius: "4px", cursor: "default", ...FOCUS }}>
              {isSure && <CheckIcon sx={{ fontSize: 16, color: GREEN }} />}
              {isSure ? `Checked the ${isGame ? "game" : "clip"}` : <Box component="span" sx={{ color: AMBER }}>Couldn't check {turn.unchecked.join(", ")}</Box>}
            </Box>
          </Tooltip>
          <Tooltip describeChild placement="top" title={isWrong ? "Marked wrong. Click to take it back." : "Mark as wrong"}>
            <ButtonBase
              aria-label="Mark as wrong"
              aria-pressed={isWrong}
              data-track="Chat: flag answer"
              onClick={() => (isWrong ? onMarkWrong(null) : setWhy(why === null ? "" : null))}
              sx={{ ml: "auto", width: 28, height: 28, my: "-5px", borderRadius: "6px", color: isWrong ? AMBER : QUIET, "&:hover": { bgcolor: HOVER }, ...FOCUS }}
            >
              {isWrong ? <FlagIcon sx={{ fontSize: 16 }} /> : <FlagOutlinedIcon sx={{ fontSize: 16 }} />}
            </ButtonBase>
          </Tooltip>
        </Box>
        {why !== null && !isWrong && (
          <Box
            component="form"
            onSubmit={(e) => {
              e.preventDefault();
              onMarkWrong(why.trim());
              setWhy(null);
            }}
            sx={{ display: "flex", gap: "8px" }}
          >
            <Box
              component="input"
              autoFocus
              aria-label="What's wrong with it"
              placeholder="What's wrong with it?"
              value={why}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWhy(e.target.value)}
              onKeyDown={(e: React.KeyboardEvent) => e.key === "Escape" && setWhy(null)}
              sx={{ flex: 1, minWidth: 0, height: CONTROL, boxSizing: "border-box", px: "12px", border: `1px solid ${LINE}`, borderRadius: RADIUS.control, bgcolor: VOID, color: TEXT, font: "inherit", ...FOCUS }}
            />
            <Button type="submit" data-track="Chat: mark wrong">
              Mark
            </Button>
          </Box>
        )}
        <Box sx={{ display: "flex", flexDirection: "column", gap: "8px", opacity: isWrong ? 0.55 : 1 }}>
          <AnswerText text={turn.answer} askedOn={turn.frame} scene={scene} isGame={isGame} pointer={pointer} />
        </Box>
        {turn.tried && <TriesChart tries={turn.tried} pointer={pointer} />}
        {isWrong && turn.wrong && <Typography sx={{ fontSize: SIZE.aside, lineHeight: "23px", color: AMBER }}>{turn.wrong}</Typography>}
        {turn.offer && <OfferCard offer={turn.offer} onAnswer={onAnswerOffer} onNotes={onNotes} />}
        {turn.notes.map((n) => (
          <Tooltip key={n.id} describeChild placement="top-start" title="See your notes">
            <ButtonBase data-track="Chat: open notes from an answer" onClick={onNotes} sx={{ alignSelf: "flex-start", textAlign: "left", fontSize: SIZE.aside, lineHeight: "23px", color: QUIET, borderRadius: "4px", "&:hover": { color: TEXT }, ...FOCUS }}>
              Noted: {n.text}
            </ButtonBase>
          </Tooltip>
        ))}
      </Box>
    </>
  );
}

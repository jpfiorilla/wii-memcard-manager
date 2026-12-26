import { useState } from "react";
import { Box, Button, ButtonBase, Tooltip, Typography } from "@mui/material";
import type { ChatTurn } from "@/vite-env";
import { FIELD, FOCUS, FOCUS_BLUE, LINE, QUIET, RADIUS, SIZE, TEXT, VOID } from "@/theme/tokens";

const NOTE_MAX = 240;

type OfferCardProps = {
  offer: NonNullable<ChatTurn["offer"]>;
  /** With the words to remember, or null for no. */
  onAnswer: (text: string | null) => void;
  onNotes: () => void;
};

/** What Claude understood from something you told it. Nothing is kept until you say so. */
export function OfferCard({ offer, onAnswer, onNotes }: OfferCardProps) {
  const [text, setText] = useState(offer.text);
  const [isEditing, setIsEditing] = useState(false);
  if (offer.said === "no") return null;
  if (offer.said === "remember") {
    return (
      <Tooltip describeChild placement="top-start" title="See your notes">
        <ButtonBase data-track="Chat: open notes from an answer" onClick={onNotes} sx={{ alignSelf: "flex-start", textAlign: "left", fontSize: SIZE.aside, lineHeight: "23px", color: QUIET, borderRadius: "4px", "&:hover": { color: TEXT }, ...FOCUS }}>
          Remembered: {offer.text}
        </ButtonBase>
      </Tooltip>
    );
  }
  const words = text.trim();
  return (
    <Box role="group" aria-label="Remember this" sx={{ display: "flex", flexDirection: "column", gap: "10px", p: "12px", border: `1px solid ${LINE}`, borderRadius: RADIUS.control, bgcolor: FIELD }}>
      {isEditing ? (
        <Box
          component="textarea"
          autoFocus
          aria-label="What to remember"
          maxLength={NOTE_MAX}
          value={text}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value)}
          onKeyDown={(e: React.KeyboardEvent) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (words) onAnswer(words);
            }
            if (e.key !== "Escape") return;
            setText(offer.text);
            setIsEditing(false);
          }}
          sx={{ boxSizing: "border-box", width: "100%", px: "10px", py: "6px", resize: "none", fieldSizing: "content", border: `1px solid ${LINE}`, borderRadius: RADIUS.small, bgcolor: VOID, color: TEXT, font: "inherit", fontSize: SIZE.aside, lineHeight: "23px", "&:focus": { outline: 0, borderColor: FOCUS_BLUE } }}
        />
      ) : (
        <Typography sx={{ fontSize: SIZE.aside, lineHeight: "23px", textWrap: "pretty", overflowWrap: "anywhere" }}>{offer.text}</Typography>
      )}
      <Box sx={{ display: "flex", gap: "8px" }}>
        <Tooltip describeChild title={offer.about === "game" ? "Claude brings it up in any clip where it fits" : "Claude uses it when you let it look at your notes"}>
          <span>
            <Button variant="contained" disabled={!words} data-track="Chat: remember" onClick={() => onAnswer(words)}>
              Remember
            </Button>
          </span>
        </Tooltip>
        {!isEditing && (
          <Button data-track="Chat: edit what to remember" onClick={() => setIsEditing(true)}>
            Edit
          </Button>
        )}
        <Button data-track="Chat: don't remember" onClick={() => onAnswer(null)} sx={{ color: QUIET }}>
          Don't
        </Button>
      </Box>
    </Box>
  );
}

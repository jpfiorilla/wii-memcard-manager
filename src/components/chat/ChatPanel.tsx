import { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, CircularProgress, Tooltip, Typography } from "@mui/material";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import CloseIcon from "@mui/icons-material/CloseRounded";
import StopIcon from "@mui/icons-material/StopRounded";
import { useScene } from "@/components/preview/useScene";
import type { CardRecording } from "@/vite-env";
import { CONTROL, FOCUS, HOVER, LINE, PINK, QUIET, RADIUS, RAISED, SIZE, TEXT, VOID } from "@/theme/tokens";
import type { Pointer } from "./AnswerText";
import { ChatMenu } from "./ChatMenu";
import { ConnectApp } from "./ConnectApp";
import { CopyChat } from "./CopyChat";
import { ChatTurnView, QuestionBubble } from "./ChatTurnView";
import { KeySetup } from "./KeySetup";
import { NotesDialog } from "./NotesDialog";
import { PlanSetup } from "./PlanSetup";
import type { Chat } from "./useChat";

const QUESTION_MAX = 1000;

const DRAFTS = "chat.drafts";
/** What was being typed about each one, so neither looking at something else nor a restart loses it. */
const drafts = new Map<string, string>(savedDrafts());

function savedDrafts(): [string, string][] {
  try {
    return Object.entries(JSON.parse(localStorage.getItem(DRAFTS) ?? "{}"));
  } catch {
    return [];
  }
}

type ChatPanelProps = {
  recording: CardRecording;
  chat: Chat;
  pointer: Pointer;
};

/** The chat about the scenario in the player. Never says anything until you do. */
export function ChatPanel({ recording, chat: c, pointer }: ChatPanelProps) {
  const [draft, setDraftNow] = useState(() => drafts.get(recording.id) ?? "");
  const setDraft = (text: string) => {
    if (text) drafts.set(recording.id, text);
    else drafts.delete(recording.id);
    localStorage.setItem(DRAFTS, JSON.stringify(Object.fromEntries(drafts)));
    setDraftNow(text);
  };
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const result = useScene(recording);
  const scene = result && "scene" in result ? result.scene : null;
  const { chat, pending, waiting, error } = c;
  const isGame = Boolean(recording.game);
  const isPendingHere = pending?.recordingId === recording.id;
  const turnCount = chat?.turns.length ?? 0;
  const isApp = chat?.settings.answers === "app";
  const isPlan = chat?.settings.answers === "plan";
  const isSetUp = Boolean(chat && (isApp ? chat.settings.hasApp : isPlan ? chat.plan === "ready" : chat.hasKey));
  const canAsk = Boolean(isSetUp && chat?.hasClip);

  // The newest is what you came for.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [turnCount, isPendingHere, waiting.length, error, c.isOpenInApp, recording.id]);
  useEffect(() => {
    if (canAsk) boxRef.current?.focus();
  }, [canAsk]);

  if (!chat) return null;
  if (!isSetUp && isPlan) return <PlanSetup isMissing={chat.plan === "missing"} onCheck={c.refresh} onUseApp={() => void c.change({ answers: "app" })} />;
  if (!isSetUp) {
    return isApp ? (
      <ConnectApp onAlready={() => void c.change({ hasApp: true })} onUseKey={() => void c.change({ answers: "key" })} />
    ) : (
      <KeySetup onDone={() => void c.refresh()} onUseApp={() => void c.change({ answers: "app" })} />
    );
  }
  if (!chat.hasClip) {
    return (
      <Typography sx={{ m: "auto", maxWidth: 240, textAlign: "center", color: QUIET, fontSize: SIZE.reading, lineHeight: "29px", textWrap: "balance" }}>
        There's nothing to talk about without the replay this one came from.
      </Typography>
    );
  }

  /** Stop is there while the box is empty. With something in it, it sends. */
  const isStop = isPendingHere && !draft.trim();
  const ask = (question: string) => {
    const q = question.trim();
    if (!q) return;
    setDraft("");
    void c.ask(q, (pointer.frameRef.current ?? 0) + 1);
  };

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: "12px" }}>
      <Box ref={logRef} role="log" aria-label="Chat about this scenario" sx={{ flex: 1, minHeight: 0, overflowY: "auto", mr: "-6px", pr: "6px", ml: "-4px", pl: "4px", display: "flex", flexDirection: "column", gap: "16px", scrollbarWidth: "thin", scrollbarColor: `${LINE} transparent` }}>
        {chat.turns.map((turn) => (
          <ChatTurnView key={turn.id} turn={turn} scene={scene} isGame={isGame} pointer={pointer} onMarkWrong={(why) => void c.markWrong(turn.id, why)} onAnswerOffer={(text) => void c.answerOffer(turn.id, text)} onNotes={() => setIsNotesOpen(true)} />
        ))}
        {isPendingHere && (
          <>
            <QuestionBubble>{pending.question}</QuestionBubble>
            <Box role="status" sx={{ display: "flex", alignItems: "center", gap: "8px", color: QUIET, fontSize: SIZE.aside, lineHeight: "23px" }}>
              <CircularProgress size={14} color="inherit" />
              {pending.looked ? `Looking at ${pending.looked}` : "Thinking"}
            </Box>
          </>
        )}
        {waiting.map((w) => (
          <Box key={w.key} data-testid="waiting-question" sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "4px" }}>
            <Tooltip describeChild title="Take it back">
              <ButtonBase aria-label="Take it back" data-track="Chat: take back a waiting question" onClick={() => c.takeBack(w.key)} sx={{ flex: "none", width: 28, height: 28, borderRadius: "50%", color: QUIET, "&:hover": { bgcolor: HOVER, color: TEXT }, ...FOCUS }}>
                <CloseIcon sx={{ fontSize: 18 }} />
              </ButtonBase>
            </Tooltip>
            <Box sx={{ opacity: 0.6, minWidth: 0, display: "flex", flexDirection: "column", "& > *": { maxWidth: "100%" } }}>
              <QuestionBubble>{w.question}</QuestionBubble>
            </Box>
          </Box>
        ))}
        {isApp && c.isOpenInApp && !error && (
          <Typography role="status" sx={{ mt: turnCount ? 0 : "auto", fontSize: SIZE.reading, lineHeight: "29px", color: QUIET, textWrap: "pretty" }}>
            Your question is in the Claude app. Press send there.
          </Typography>
        )}
        {error && !isPendingHere && (
          <>
            <QuestionBubble>{error.question}</QuestionBubble>
            <Box role="alert" sx={{ fontSize: SIZE.reading, lineHeight: "29px", color: "error.light" }}>
              {error.text}{" "}
              <ButtonBase data-track="Chat: ask again" onClick={() => ask(error.question)} sx={{ font: "inherit", fontWeight: 600, color: TEXT, borderRadius: "4px", "&:hover": { textDecoration: "underline" }, ...FOCUS }}>
                Ask again
              </ButtonBase>
            </Box>
          </>
        )}
      </Box>

      {!turnCount && !pending && !waiting.length && !error && chat.starters.length > 0 && (
        <Box sx={{ flex: "none", display: "flex", flexDirection: "column", gap: "6px" }}>
          {chat.starters.map((q) => (
            <ButtonBase
              key={q}
              data-track="Chat: starter question"
              onClick={() => ask(q)}
              sx={{ justifyContent: "flex-start", textAlign: "left", px: "12px", py: "8px", borderRadius: RADIUS.control, border: `1px solid ${LINE}`, fontSize: SIZE.reading, lineHeight: "29px", "&:hover": { bgcolor: HOVER }, ...FOCUS }}
            >
              {q}
            </ButtonBase>
          ))}
        </Box>
      )}

      <Box sx={{ flex: "none", display: "flex", flexDirection: "column", gap: "6px" }}>
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            ask(draft);
          }}
          sx={{ display: "flex", alignItems: "flex-end", border: `1px solid ${LINE}`, borderRadius: RADIUS.control, bgcolor: VOID, "&:focus-within": { borderColor: "#5b4684" } }}
        >
          <Box
            component="textarea"
            ref={boxRef}
            aria-label={`Ask about this ${isGame ? "game" : "clip"}`}
            placeholder={`Ask about this ${isGame ? "game" : "clip"}`}
            rows={1}
            maxLength={QUESTION_MAX}
            value={draft}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDraft(e.target.value)}
            onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
              if (e.key === "Escape") e.currentTarget.blur();
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              ask(draft);
            }}
            sx={{ flex: 1, minWidth: 0, boxSizing: "border-box", minHeight: CONTROL - 2, maxHeight: 155, pl: "12px", pr: 0, py: "4px", resize: "none", fieldSizing: "content", border: 0, outline: 0, bgcolor: "transparent", color: TEXT, font: "inherit", fontSize: SIZE.reading, lineHeight: "29px", "&::placeholder": { color: QUIET, opacity: 1 } }}
          />
          <Tooltip describeChild placement="top" title={isStop ? "Stop" : pending ? "Send it after this answer" : isApp ? "Open it in the Claude app" : "Ask"}>
            <span>
              <ButtonBase
                type={isStop ? "button" : "submit"}
                aria-label={isStop ? "Stop" : "Ask"}
                data-track={isStop ? "Chat: stop" : "Chat: ask"}
                disabled={!isStop && !draft.trim()}
                onClick={isStop ? c.stop : undefined}
                sx={{ width: 32, height: 32, m: "3px", borderRadius: "7px", bgcolor: draft.trim() ? PINK : RAISED, color: draft.trim() ? VOID : TEXT, "&.Mui-disabled": { opacity: 0.6 }, ...FOCUS }}
              >
                {isStop ? <StopIcon sx={{ fontSize: 20 }} /> : <ArrowUpwardIcon sx={{ fontSize: 20 }} />}
              </ButtonBase>
            </span>
          </Tooltip>
        </Box>
        <Box sx={{ display: "flex", justifyContent: "space-between" }}>
          <ChatMenu
            settings={chat.settings}
            hasKey={chat.hasKey}
            hasTurns={turnCount > 0}
            onChange={(next) => void c.change(next)}
            onNotes={() => setIsNotesOpen(true)}
            onClear={() => void c.clear()}
            onRemoveKey={() => void window.chat.removeKey().then(c.refresh)}
          />
          {(turnCount > 0 || error) && <CopyChat onCopy={() => window.chat.copy(recording.path, error ? { question: error.question, text: error.text } : undefined)} />}
        </Box>
      </Box>
      <NotesDialog isOpen={isNotesOpen} onClose={() => setIsNotesOpen(false)} />
    </Box>
  );
}

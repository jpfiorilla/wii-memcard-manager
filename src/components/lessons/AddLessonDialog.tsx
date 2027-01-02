import { useRef, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Tooltip } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import SdCardOutlinedIcon from "@mui/icons-material/SdCardOutlined";
import SportsEsportsOutlinedIcon from "@mui/icons-material/SportsEsportsOutlined";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import { withoutDate } from "@/components/playlists/dateGroups";
import { FIELD, FOCUS_BLUE, LINE, QUIET, RADIUS, SIZE, TEXT } from "@/theme/tokens";
import type { CardRecording, Lesson } from "@/vite-env";
import { Whistle } from "./Whistle";

const IS_TRANSCRIPT = /\.(txt|srt|vtt|md)$/i;
const IS_RECORDING = /\.(slp|gci)$/i;

export type NewLesson = { /** Already part of it. */ games?: CardRecording[]; files?: File[]; /** Adding to this one. */ to?: Lesson };

type AddLessonDialogProps = { start: NewLesson; onClose: () => void; onAdded: (id: string) => void };
type Row = { key: string; icon: React.ReactNode; name: string; onRemove: () => void };

/** What a lesson was about and what was said in it, in any order. Only one of them has to be there. */
export function AddLessonDialog({ start, onClose, onAdded }: AddLessonDialogProps) {
  const { to } = start;
  const [games, setGames] = useState(start.games ?? []);
  const [files, setFiles] = useState(() => (start.files ?? []).filter((f) => IS_TRANSCRIPT.test(f.name) || IS_RECORDING.test(f.name)));
  const [pasted, setPasted] = useState("");
  const [isOver, setIsOver] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const transcripts = files.filter((f) => IS_TRANSCRIPT.test(f.name));
  const canPaste = !transcripts.length;
  const take = (more: Iterable<File>) => {
    const all = [...more];
    const good = all.filter((f) => IS_TRANSCRIPT.test(f.name) || IS_RECORDING.test(f.name));
    setError(good.length < all.length ? "It takes .txt, .srt and .vtt transcripts, .slp replays and .gci scenarios" : "");
    // One transcript: a new one is instead of the last.
    setFiles((now) => [...now.filter((f) => !good.some((g) => g.name === f.name || (IS_TRANSCRIPT.test(g.name) && IS_TRANSCRIPT.test(f.name)))), ...good]);
  };
  const rows: Row[] = [
    ...files.map((f) => ({
      key: f.name,
      icon: IS_TRANSCRIPT.test(f.name) ? <DescriptionOutlinedIcon sx={{ fontSize: 20 }} /> : /slp$/i.test(f.name) ? <SportsEsportsOutlinedIcon sx={{ fontSize: 20 }} /> : <SdCardOutlinedIcon sx={{ fontSize: 20 }} />,
      name: f.name,
      onRemove: () => setFiles((now) => now.filter((x) => x !== f)),
    })),
    ...games.map((g) => ({ key: g.path, icon: g.opponent !== null && <CharacterIcon ckind={g.opponent} costume={g.opponentCostume} size={20} />, name: withoutDate(g.name), onRemove: () => setGames((now) => now.filter((x) => x !== g)) })),
  ];
  const hasTranscript = transcripts.length > 0 || pasted.trim().length > 0;
  const add = async () => {
    setIsAdding(true);
    setError("");
    const source = {
      text: transcripts.length ? await transcripts[0].text() : pasted,
      files: files.filter((f) => IS_RECORDING.test(f.name)).map((f) => window.lessons.pathOf(f)),
      games: games.map((g) => g.path),
    };
    if (to) {
      await window.lessons.addTo(to.id, source);
      return onClose();
    }
    const r = await window.lessons.add(source);
    setIsAdding(false);
    if (!r.ok) return setError(r.error);
    onAdded(r.id);
    onClose();
  };
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="add-lesson-title">
      <DialogTitle id="add-lesson-title" sx={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <Whistle size={22} />
        {to ? "Add to the lesson" : "Add a lesson"}
      </DialogTitle>
      <DialogContent
        dividers
        onDragOver={(e) => {
          e.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsOver(false);
          take(e.dataTransfer.files);
        }}
        sx={{ display: "flex", flexDirection: "column", gap: "10px" }}
      >
        {rows.map((r) => (
          <Box key={r.key} sx={{ height: 44, flex: "none", pl: "12px", pr: "6px", display: "flex", alignItems: "center", gap: "12px", borderRadius: RADIUS.control, bgcolor: FIELD, color: TEXT, fontSize: SIZE.aside }}>
            <Box sx={{ width: 22, display: "flex", justifyContent: "center", color: QUIET }}>{r.icon}</Box>
            <Box sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</Box>
            <IconButton size="small" aria-label={`Leave out ${r.name}`} onClick={r.onRemove}>
              <CloseIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Box>
        ))}
        {canPaste && (
          <Box
            component="textarea"
            aria-label="Transcript"
            placeholder={to?.hasTranscript ? "Paste a new transcript, in place of the one it has" : "Paste the transcript"}
            autoFocus
            value={pasted}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setPasted(e.target.value)}
            sx={{ height: 132, flex: "none", resize: "none", p: "12px", border: `1px solid ${LINE}`, borderRadius: RADIUS.control, bgcolor: FIELD, color: TEXT, font: `400 ${SIZE.aside}px/22px "DM Sans", system-ui, sans-serif`, "&::placeholder": { color: QUIET }, "&:focus": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "1px" } }}
          />
        )}
        <Box
          component="input"
          type="file"
          multiple
          accept=".txt,.srt,.vtt,.md,.slp,.gci"
          ref={input}
          data-testid="lesson-files"
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            take(e.target.files ?? []);
            e.target.value = "";
          }}
          sx={{ display: "none" }}
        />
        <Tooltip describeChild title="What it was about, if you have it. Then every comment gets its place in the game.">
          <Button data-track="Lesson: choose files" onClick={() => input.current?.click()} sx={{ height: 52, flex: "none", border: `1.5px dashed ${isOver ? FOCUS_BLUE : LINE}`, borderRadius: RADIUS.control, color: isOver ? TEXT : QUIET, fontWeight: 500 }}>
            Drop or choose {canPaste ? "a transcript, " : ""}replays and scenarios
          </Button>
        </Tooltip>
        {error && (
          <Box role="alert" sx={{ color: "error.light", fontSize: SIZE.body }}>
            {error}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Tooltip describeChild title={hasTranscript ? "The transcript goes to Claude, with what happened in the games" : ""}>
          <span>
            <Button variant="contained" data-track="Lesson: add" disabled={isAdding || (!hasTranscript && !rows.length)} onClick={() => void add()}>
              Add
            </Button>
          </span>
        </Tooltip>
      </DialogActions>
    </Dialog>
  );
}

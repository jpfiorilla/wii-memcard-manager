import { useEffect, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Tooltip, Typography } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import type { ChatNote } from "@/vite-env";
import { FIELD, FOCUS, LINE, QUIET, RADIUS, SIZE, TEXT } from "@/theme/tokens";

const NOTE_MAX = 240;

const GROUPS: { title: string; about: string; has: (n: ChatNote) => boolean }[] = [
  { title: "About the game", about: "Claude always uses these", has: (n) => n.about === "game" },
  { title: "How you play", about: "Claude uses these when you let it look at your notes", has: (n) => n.about !== "game" },
];

/** Everything Claude remembers. Change or delete any of it. */
export function NotesDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [notes, setNotes] = useState<ChatNote[] | null>(null);
  useEffect(() => {
    if (isOpen) void window.chat.notes().then(setNotes);
  }, [isOpen]);
  const save = async (note: ChatNote, text: string) => {
    const next = text.trim();
    if (next && next !== note.text) setNotes(await window.chat.editNote(note.id, next));
  };
  const row = (n: ChatNote) => (
    <Box key={`${n.id} ${n.text}`} sx={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box
          component="textarea"
          aria-label="Note"
          rows={2}
          maxLength={NOTE_MAX}
          defaultValue={n.text}
          onBlur={(e: React.FocusEvent<HTMLTextAreaElement>) => void save(n, e.target.value)}
          sx={{ display: "block", width: "100%", boxSizing: "border-box", px: "12px", py: "8px", resize: "none", fieldSizing: "content", border: `1px solid ${LINE}`, borderRadius: RADIUS.control, bgcolor: FIELD, color: TEXT, font: "inherit", fontSize: SIZE.body, lineHeight: "20px", ...FOCUS }}
        />
        <Typography sx={{ mt: "4px", fontSize: SIZE.small, color: QUIET }}>
          {n.date}, {n.clips.length ? `seen in ${n.clips.join(", ")}` : n.from ? `you said so about ${n.from.clip}` : "you said so"}
        </Typography>
      </Box>
      <Tooltip describeChild title="Delete this note">
        <IconButton aria-label="Delete note" data-track="Chat: delete note" onClick={async () => setNotes(await window.chat.deleteNotes([n.id]))}>
          <DeleteOutlineIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>
  );
  return (
    <Dialog open={isOpen} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="notes-title">
      <DialogTitle id="notes-title">Your notes</DialogTitle>
      <DialogContent dividers sx={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {notes?.length === 0 && (
          <Typography sx={{ color: QUIET, py: "8px", textWrap: "pretty" }}>Nothing yet. Tell Claude something about the game or how you play, and it offers to remember it.</Typography>
        )}
        {GROUPS.flatMap(({ title, about, has }) => {
          const some = notes?.filter(has) ?? [];
          return some.length
            ? [
                <Tooltip key={title} describeChild placement="top-start" title={about}>
                  <Typography component="h3" sx={{ alignSelf: "flex-start", fontSize: SIZE.body, fontWeight: 600 }}>
                    {title}
                  </Typography>
                </Tooltip>,
                ...some.map(row),
              ]
            : [];
        })}
      </DialogContent>
      <DialogActions>
        {Boolean(notes?.length) && (
          <Button sx={{ mr: "auto" }} data-track="Chat: delete all notes" onClick={async () => setNotes(await window.chat.deleteNotes(notes!.map((n) => n.id)))}>
            Delete all
          </Button>
        )}
        <Button variant="contained" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

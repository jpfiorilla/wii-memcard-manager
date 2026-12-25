import { useEffect, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Tooltip, Typography } from "@mui/material";
import { TagField } from "@/components/controls/TagField";
import type { CardRecording, PlayerNames } from "@/vite-env";

type OpponentDialogProps = {
  recordings: CardRecording[];
  onClose: () => void;
  onSave: (tag: string) => Promise<void>;
};

/** What the scenarios say about it, without repeats. */
const said = (recordings: CardRecording[], what: keyof PlayerNames) => [...new Set(recordings.flatMap((r) => r.against?.[what] ?? []))];

/** Says whose tag goes with the opponent in the scenarios, and with their connect codes everywhere else. */
export function OpponentDialog({ recordings, onClose, onSave }: OpponentDialogProps) {
  const tags = said(recordings, "tag");
  const isMixed = tags.length > 1 || (tags.length === 1 && recordings.some((r) => !r.against?.tag));
  const [tag, setTag] = useState(isMixed ? "" : (tags[0] ?? ""));
  const [myTag, setMyTag] = useState("");
  useEffect(() => void window.savestates.getSetup().then((s) => setMyTag(s.tag)), []);
  const codes = said(recordings, "code");
  const clues = [
    { label: codes.length > 1 ? "Connect codes" : "Connect code", values: codes },
    { label: "In-game tag", values: said(recordings, "nametag") },
    { label: "Slippi username", values: said(recordings, "username") },
    { label: "Tags now", values: isMixed ? tags : [] },
  ].filter((c) => c.values.length);
  const uncoded = recordings.filter((r) => !r.against?.code).length;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="opponent-dialog-title">
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          void onSave(tag.trim()).then(onClose);
        }}
      >
        <DialogTitle id="opponent-dialog-title">Who is this?
          {recordings.length > 1 && (
            <Typography component="span" color="text.secondary" sx={{ ml: "8px" }}>
              {recordings.length} scenarios
            </Typography>
          )}
        </DialogTitle>
        <DialogContent dividers sx={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {clues.map((c) => (
            <Box key={c.label} sx={{ display: "flex", justifyContent: "space-between", gap: "16px" }}>
              <span>{c.label}</span>
              <Typography component="span" color="text.secondary" noWrap title={c.values.join(", ")}>
                {c.values.join(", ")}
              </Typography>
            </Box>
          ))}
          <Box sx={{ display: "flex", alignItems: "center", gap: "24px" }}>
            <Tooltip
              describeChild
              placement="top-start"
              title={
                uncoded === 0
                  ? "Goes with their connect code, so it names them in every scenario against them."
                  : codes.length === 0
                    ? "There's no connect code to go by, so this only names them here."
                    : "Goes with their connect code, so it names them in every scenario against them. Ones without a code are only named here."
              }
            >
              <span>Tag</span>
            </Tooltip>
            <TagField label="Tag" value={tag} onChange={setTag} except={myTag} autoFocus canAddFolder />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={isMixed && !tag.trim()}>
            Save
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

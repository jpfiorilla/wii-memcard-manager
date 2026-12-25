import { useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Tooltip, Typography } from "@mui/material";
import { TagField } from "@/components/controls/TagField";
import type { CardRecording } from "@/vite-env";

type OpponentDialogProps = {
  recording: CardRecording;
  onClose: () => void;
  onSave: (tag: string) => Promise<void>;
};

/** Says whose tag goes with the opponent in a scenario, and with their connect code everywhere else. */
export function OpponentDialog({ recording, onClose, onSave }: OpponentDialogProps) {
  const opponent = recording.against;
  const [tag, setTag] = useState(opponent?.tag ?? "");
  const clues = [
    { label: "Connect code", value: opponent?.code },
    { label: "In-game tag", value: opponent?.nametag },
    { label: "Slippi username", value: opponent?.username },
  ].filter((c) => c.value);

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="opponent-dialog-title">
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          void onSave(tag.trim()).then(onClose);
        }}
      >
        <DialogTitle id="opponent-dialog-title">Who is this?</DialogTitle>
        <DialogContent dividers sx={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {clues.map((c) => (
            <Box key={c.label} sx={{ display: "flex", justifyContent: "space-between", gap: "16px" }}>
              <span>{c.label}</span>
              <Typography component="span" color="text.secondary" noWrap>
                {c.value}
              </Typography>
            </Box>
          ))}
          <Box sx={{ display: "flex", alignItems: "center", gap: "24px" }}>
            <Tooltip
              describeChild
              placement="top-start"
              title={opponent?.code ? "Goes with their connect code, so it names them in every scenario against them." : "This scenario has no connect code, so it only names them here."}
            >
              <span>Tag</span>
            </Tooltip>
            <TagField label="Tag" value={tag} onChange={setTag} autoFocus />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained">
            Save
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

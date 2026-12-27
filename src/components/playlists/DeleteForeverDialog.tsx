import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import type { CardRecording } from "@/vite-env";

/** The only thing here that can't be taken back, so it asks. */
export function DeleteForeverDialog({ recordings, onClose, onDelete }: { recordings: CardRecording[]; onClose: () => void; onDelete: () => void }) {
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="delete-forever-title">
      <DialogTitle id="delete-forever-title">Delete {recordings.length > 1 ? `these ${recordings.length}` : recordings[0].name} forever?</DialogTitle>
      <DialogContent>You can't undo this.</DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          autoFocus
          variant="contained"
          data-track="Delete forever"
          onClick={() => {
            onDelete();
            onClose();
          }}
        >
          Delete forever
        </Button>
      </DialogActions>
    </Dialog>
  );
}

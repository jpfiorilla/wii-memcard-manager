import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import type { CardRecording } from "@/vite-env";

/** The only thing here that can't be taken back, so it asks. */
export function DeleteForGoodDialog({ recordings, onClose, onDelete }: { recordings: CardRecording[]; onClose: () => void; onDelete: () => void }) {
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="delete-for-good-title">
      <DialogTitle id="delete-for-good-title">Delete {recordings.length > 1 ? `these ${recordings.length}` : recordings[0].name} for good?</DialogTitle>
      <DialogContent>There's no getting {recordings.length > 1 ? "them" : "it"} back after this.</DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          autoFocus
          variant="contained"
          data-track="Delete for good"
          onClick={() => {
            onDelete();
            onClose();
          }}
        >
          Delete for good
        </Button>
      </DialogActions>
    </Dialog>
  );
}

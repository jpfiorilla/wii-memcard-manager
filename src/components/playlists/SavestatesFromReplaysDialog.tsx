import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import type { SavestateBatchProgress, SavestateBatchScan } from "@/vite-env";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Point the D-pad-down savestate step at a folder of replays you already have. Opens on the last
 * folder used (the Wii mirror's folder the first time), says how many games are new, then runs in
 * the background; closing the dialog doesn't stop it.
 */
export function SavestatesFromReplaysDialog({
  open,
  onClose,
  progress,
}: {
  open: boolean;
  onClose: () => void;
  progress: SavestateBatchProgress | null;
}) {
  const [folder, setFolder] = useState<string | null>(null);
  const [redo, setRedo] = useState(false);
  const [scan, setScan] = useState<SavestateBatchScan | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Show the run's result once one was started from this dialog (or one is still going).
  const [showRun, setShowRun] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (progress?.running) setShowRun(true);
    if (!folder) void window.savestates.defaultFolder().then(setFolder);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !folder) return;
    let alive = true;
    setScanning(true);
    setError(null);
    void window.savestates
      .scan(folder, redo)
      .then((s) => alive && setScan(s))
      .finally(() => alive && setScanning(false));
    return () => {
      alive = false;
    };
  }, [open, folder, redo, showRun]);

  const choose = async () => {
    const picked = await window.memcard.pickDirectory(folder);
    if (picked) setFolder(picked);
  };

  const start = async () => {
    if (!folder) return;
    setError(null);
    const r = await window.savestates.run(folder, redo);
    if (r.ok) setShowRun(true);
    else setError(r.error);
  };

  const close = () => {
    if (!progress?.running) {
      setShowRun(false);
      setRedo(false);
    }
    onClose();
  };

  const running = Boolean(progress?.running);
  const run = showRun ? progress : null;

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="from-replays-title">
      <DialogTitle id="from-replays-title">Savestates from replays</DialogTitle>
      <DialogContent dividers>
        {!run ? (
          <Stack useFlexGap sx={{ gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Goes through a folder of Slippi replays and makes a savestate for every D-pad down press, the same as when a
              game ends on the Wii. They go into your recordings folder, dated by when the game was played.
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <Typography
                variant="body2"
                title={folder ?? undefined}
                sx={{ flexGrow: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left", fontFamily: "monospace" }}
              >
                <span dir="ltr">{folder ?? "…"}</span>
              </Typography>
              <Button size="small" variant="outlined" startIcon={<FolderOpenIcon />} onClick={() => void choose()} sx={{ flexShrink: 0 }}>
                Change
              </Button>
            </Box>
            <Box sx={{ minHeight: 24 }}>
              {scanning && !scan ? (
                <LinearProgress aria-label="Looking for replays" />
              ) : scan ? (
                <Typography variant="body2" data-track-view="Savestates from replays: scanned">
                  {scan.total === 0
                    ? "No replays in this folder or its subfolders."
                    : redo
                      ? `${plural(scan.todo, "game")} to go through.`
                      : `${plural(scan.total, "replay")}: ${scan.done} already done, ${scan.todo} new.`}
                </Typography>
              ) : null}
            </Box>
            <FormControlLabel
              control={<Checkbox checked={redo} onChange={(e) => setRedo(e.target.checked)} size="small" />}
              label={
                <Typography variant="body2">
                  Redo games already done (brings back savestates you deleted)
                </Typography>
              }
            />
            {scan?.blocker && <Alert severity="warning">{scan.blocker}</Alert>}
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        ) : (
          <Stack useFlexGap sx={{ gap: 2 }}>
            <LinearProgress
              variant="determinate"
              value={run.games ? (run.processed / run.games) * 100 : 100}
              aria-label="Making savestates"
            />
            <Typography variant="body2">
              {run.running
                ? `Game ${Math.min(run.processed + 1, run.games)} of ${run.games}${run.current ? ` · ${run.current}` : ""}`
                : run.cancelled
                  ? `Stopped after ${plural(run.processed, "game")} of ${run.games}.`
                  : `Went through ${plural(run.games, "game")}.`}
            </Typography>
            <Typography variant="body1" sx={{ fontWeight: 600 }}>
              {run.made.length
                ? `${plural(run.made.length, "savestate")} made from ${plural(run.gamesWithPresses, "game")}`
                : run.running
                  ? "No savestates yet"
                  : "No D-pad down presses in these games"}
            </Typography>
            {run.made.length > 0 && (
              <Box component="ul" sx={{ m: 0, pl: 2.5, maxHeight: 180, overflowY: "auto", color: "text.secondary" }}>
                {run.made.map((m, i) => (
                  <Typography component="li" variant="body2" key={i} title={m.game}>
                    {m.name}
                  </Typography>
                ))}
              </Box>
            )}
            {run.skipped.length > 0 && (
              <Box component="details" sx={{ color: "text.secondary" }}>
                <Box component="summary" sx={{ cursor: "pointer" }}>
                  <Typography component="span" variant="body2">
                    {plural(run.skipped.length, "press couldn't be saved", "presses couldn't be saved")}
                  </Typography>
                </Box>
                <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5, maxHeight: 160, overflowY: "auto" }}>
                  {run.skipped.map((s, i) => (
                    <Typography component="li" variant="body2" key={i}>
                      {s.game}
                      {s.frame !== undefined ? ` at frame ${s.frame}` : ""}: {s.error}
                    </Typography>
                  ))}
                </Box>
              </Box>
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        {!run ? (
          <>
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="contained"
              disabled={!scan || scanning || Boolean(scan.blocker) || scan.todo === 0 || running}
              onClick={() => void start()}
            >
              {scan && scan.todo > 0 ? `Go through ${plural(scan.todo, "game")}` : "Make savestates"}
            </Button>
          </>
        ) : run.running ? (
          <>
            <Button color="inherit" onClick={() => void window.savestates.cancel()}>
              Stop
            </Button>
            <Button variant="contained" onClick={close}>
              Keep going in the background
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => setShowRun(false)}>Another folder</Button>
            <Button variant="contained" onClick={close}>
              Done
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

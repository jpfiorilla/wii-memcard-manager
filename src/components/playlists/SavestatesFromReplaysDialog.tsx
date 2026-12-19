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
  IconButton,
  LinearProgress,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Switch,
  Tooltip,
  Typography,
} from "@mui/material";
import DriveFolderUploadOutlinedIcon from "@mui/icons-material/DriveFolderUploadOutlined";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import type {
  SavestateBatchProgress,
  SavestateBatchScan,
  SavestateBatchSetup,
  SavestateFolderNode,
} from "@/vite-env";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const TIPS = {
  title:
    "Goes through Slippi replays you already have and makes a savestate for every D-pad down press, the same as Auto-Improover does when a game ends on the Wii. They go into your recordings, dated by when the game was played.",
  base: "Your base replays folder: the one your tournaments and sets live under. The app remembers it. Pick a folder inside it below.",
  includeSubfolders: "Also go through every folder inside the one you picked, e.g. every set in a tournament.",
  redo: "Go through games that were already turned into savestates too. Brings back savestates you deleted.",
  notYours:
    "Online games go by your connect code. Offline games go by your nametag, port or character from clip settings, then by who pressed D-pad down.",
  done: "Already made into savestates, or a savestate from that game is in your recordings. Deleting a savestate doesn't make its game new again.",
};

type SavestatesFromReplaysDialogProps = {
  open: boolean;
  onClose: () => void;
  progress: SavestateBatchProgress | null;
};

type FolderListProps = {
  nodes: SavestateFolderNode[];
  selected: string;
  isIncludingSubfolders: boolean;
  onSelect: (rel: string) => void;
};

/** The base folder and everything under it, indented, with how many replays each one would cover. */
function FolderList({ nodes, selected, isIncludingSubfolders, onSelect }: FolderListProps) {
  return (
    <List
      dense
      disablePadding
      aria-label="Replay folders"
      sx={{ maxHeight: 280, overflowY: "auto", border: "1px solid", borderColor: "divider", borderRadius: 1 }}
    >
      {nodes.map((n) => {
        const count = isIncludingSubfolders ? n.total : n.direct;
        return (
          <ListItemButton
            key={n.rel || "."}
            selected={n.rel === selected}
            disabled={count === 0}
            onClick={() => onSelect(n.rel)}
            data-track="Savestates from replays > pick folder"
            data-track-detail={String(n.depth)}
            sx={{ pl: 1.5 + n.depth * 2.5, py: 0.25 }}
          >
            <FolderOutlinedIcon fontSize="small" sx={{ mr: 1, color: "text.secondary" }} />
            <ListItemText
              primary={n.name}
              primaryTypographyProps={{ noWrap: true, title: n.rel || n.name }}
              sx={{ minWidth: 0 }}
            />
            <Typography variant="body2" color="text.secondary" sx={{ ml: 2, flexShrink: 0 }}>
              {count}
            </Typography>
          </ListItemButton>
        );
      })}
    </List>
  );
}

/**
 * Point the Auto-Improover savestate step at replays you already have. The app keeps a base
 * folder; you pick a folder under it (a tournament, a set). Runs in the background; closing the
 * dialog doesn't stop it.
 */
export function SavestatesFromReplaysDialog({ open, onClose, progress }: SavestatesFromReplaysDialogProps) {
  const [setup, setSetup] = useState<SavestateBatchSetup | null>(null);
  const [nodes, setNodes] = useState<SavestateFolderNode[]>([]);
  const [isRedo, setIsRedo] = useState(false);
  const [scan, setScan] = useState<SavestateBatchScan | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isShowingRun, setIsShowingRun] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (progress?.running) setIsShowingRun(true);
    window.savestates.getSetup().then(setSetup);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const base = setup?.base;
  useEffect(() => {
    if (!open || !base) return;
    let isAlive = true;
    window.savestates.tree(base).then((t) => isAlive && setNodes(t));
    return () => {
      isAlive = false;
    };
  }, [open, base, isShowingRun]);

  useEffect(() => {
    if (!open || !setup) return;
    let isAlive = true;
    setIsScanning(true);
    setError(null);
    window.savestates
      .scan({ ...setup, redo: isRedo })
      .then((s) => isAlive && setScan(s))
      .finally(() => isAlive && setIsScanning(false));
    return () => {
      isAlive = false;
    };
  }, [open, setup, isRedo, isShowingRun]);

  const changeBase = async () => {
    const picked = await window.memcard.pickDirectory(base);
    if (picked) setSetup(await window.savestates.setBase(picked));
  };

  const start = async () => {
    if (!setup) return;
    setError(null);
    const r = await window.savestates.run({ ...setup, redo: isRedo });
    if (r.ok) setIsShowingRun(true);
    else setError(r.error);
  };

  const close = () => {
    if (!progress?.running) {
      setIsShowingRun(false);
      setIsRedo(false);
    }
    onClose();
  };

  const isRunning = Boolean(progress?.running);
  const run = isShowingRun ? progress : null;

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="from-replays-title">
      <DialogTitle id="from-replays-title" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        Savestates from replays
        <Tooltip title={TIPS.title}>
          <InfoOutlinedIcon fontSize="small" sx={{ color: "text.secondary" }} aria-label="About savestates from replays" />
        </Tooltip>
      </DialogTitle>
      <DialogContent dividers>
        {!run ? (
          <Stack useFlexGap sx={{ gap: 1.5 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Tooltip title={TIPS.base}>
                <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
                  Base
                </Typography>
              </Tooltip>
              <Typography
                variant="body2"
                title={base}
                sx={{ flexGrow: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left", fontFamily: "monospace" }}
              >
                <span dir="ltr">{base ?? "…"}</span>
              </Typography>
              <Tooltip title="Change base folder">
                <IconButton size="small" onClick={changeBase} aria-label="Change base folder">
                  <DriveFolderUploadOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>

            {setup && (
              <FolderList
                nodes={nodes}
                selected={setup.sub}
                isIncludingSubfolders={setup.includeSubfolders}
                onSelect={(sub) => setSetup({ ...setup, sub })}
              />
            )}

            <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 2 }}>
              <Tooltip title={TIPS.includeSubfolders}>
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={setup?.includeSubfolders ?? true}
                      onChange={(e) => setup && setSetup({ ...setup, includeSubfolders: e.target.checked })}
                    />
                  }
                  label={<Typography variant="body2">Include subfolders</Typography>}
                />
              </Tooltip>
              <Tooltip title={TIPS.redo}>
                <FormControlLabel
                  control={<Checkbox size="small" checked={isRedo} onChange={(e) => setIsRedo(e.target.checked)} />}
                  label={<Typography variant="body2">Redo done games</Typography>}
                />
              </Tooltip>
              <Box sx={{ flexGrow: 1 }} />
              {scan && !isScanning && scan.total > 0 && (
                <Tooltip title={TIPS.done}>
                  <Typography variant="body2" color="text.secondary" data-track-view="Savestates from replays: scanned">
                    {isRedo ? plural(scan.todo, "game") : `${scan.todo} new · ${scan.done} done`}
                  </Typography>
                </Tooltip>
              )}
            </Box>
            {isScanning && <LinearProgress aria-label="Looking for replays" />}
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
                  ? `Stopped after ${plural(run.processed, "game")} of ${run.games}`
                  : `Went through ${plural(run.games, "game")}`}
            </Typography>
            <Typography variant="body1" sx={{ fontWeight: 600 }}>
              {run.made.length
                ? `${plural(run.made.length, "savestate")} made from ${plural(run.gamesWithPresses, "game")}`
                : run.running
                  ? "No savestates yet"
                  : run.notYours.length === run.processed
                    ? "None of these games were yours"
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
            {run.notYours.length > 0 && (
              <Box component="details" sx={{ color: "text.secondary" }}>
                <Box component="summary" sx={{ cursor: "pointer" }}>
                  <Tooltip title={TIPS.notYours}>
                    <Typography component="span" variant="body2">
                      {plural(run.notYours.length, "game wasn't yours", "games weren't yours")}
                    </Typography>
                  </Tooltip>
                </Box>
                <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5, maxHeight: 160, overflowY: "auto" }}>
                  {run.notYours.map((s, i) => (
                    <Typography component="li" variant="body2" key={i}>
                      {s.game}: {s.reason}
                    </Typography>
                  ))}
                </Box>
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
              disabled={!scan || isScanning || Boolean(scan.blocker) || scan.todo === 0 || isRunning}
              onClick={start}
            >
              {scan && scan.todo > 0 ? `Go through ${plural(scan.todo, "game")}` : "Nothing new"}
            </Button>
          </>
        ) : run.running ? (
          <>
            <Button color="inherit" onClick={() => window.savestates.cancel()}>
              Stop
            </Button>
            <Tooltip title="Closing doesn't stop it. The header button shows how far along it is.">
              <Button variant="contained" onClick={close}>
                Close
              </Button>
            </Tooltip>
          </>
        ) : (
          <>
            <Button onClick={() => setIsShowingRun(false)}>Another folder</Button>
            <Button variant="contained" onClick={close}>
              Done
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

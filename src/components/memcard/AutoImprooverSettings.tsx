import { useEffect, useState } from "react";
import { Stack, TextField, Tooltip, Typography } from "@mui/material";

const MIN_SECONDS = 2;
const MAX_SECONDS = 20;

/** How far back each Auto-Improover savestate starts, so it no longer takes editing clipper.json. */
export function AutoImprooverSettings() {
  const [saved, setSaved] = useState<number | null>(null);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    window.clipper.getState().then((s) => {
      setSaved(s.seconds);
      setDraft(String(s.seconds));
    });
  }, []);

  const commit = async () => {
    const n = Number(draft);
    if (!Number.isFinite(n) || n < MIN_SECONDS || n > MAX_SECONDS) {
      setDraft(String(saved ?? ""));
      return;
    }
    const s = await window.clipper.setSavestateSeconds(n);
    setSaved(s.seconds);
    setDraft(String(s.seconds));
  };

  return (
    <Stack useFlexGap sx={{ gap: 1.5 }}>
      <Typography variant="subtitle2">Auto-Improover</Typography>
      <Tooltip
        title="Each savestate starts this many seconds before you pressed D-pad down. Applies to new savestates; tick Redo done games in From replays to remake old ones."
        placement="right"
      >
        <TextField
          label="Seconds before each press"
          type="number"
          size="small"
          disabled={saved === null}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          inputProps={{ min: MIN_SECONDS, max: MAX_SECONDS, step: 1 }}
        />
      </Tooltip>
    </Stack>
  );
}

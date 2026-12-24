import { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import { DpadDown } from "@/components/controls/DpadDown";
import { NumberField } from "@/components/controls/NumberField";
import { SettingRow } from "@/components/controls/SettingRow";

const MIN_SECONDS = 2;
const MAX_SECONDS = 20;
const STEP_SECONDS = 0.1;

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
    const n = Math.round(Number(draft) * 10) / 10;
    if (!Number.isFinite(n) || n < MIN_SECONDS || n > MAX_SECONDS) {
      setDraft(String(saved ?? ""));
      return;
    }
    const s = await window.clipper.setSavestateSeconds(n);
    setSaved(s.seconds);
    setDraft(String(s.seconds));
  };

  return (
    <Box>
      <Typography variant="subtitle2" component="h3">
        Auto-Improover
      </Typography>
      <SettingRow
        label="Seconds before each press"
        about={
          <>
            Each scenario starts this many seconds before you pressed <DpadDown />. Applies from now on. To remake old ones, use Redo done games in From replays.
          </>
        }
      >
        <NumberField value={draft} min={MIN_SECONDS} max={MAX_SECONDS} step={STEP_SECONDS} disabled={saved === null} onChange={setDraft} onBlur={() => void commit()} />
      </SettingRow>
    </Box>
  );
}

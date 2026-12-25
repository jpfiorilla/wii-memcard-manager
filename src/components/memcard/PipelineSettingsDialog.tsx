import { useEffect, useState, type ReactNode } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Switch, Typography } from "@mui/material";
import { NumberField } from "@/components/controls/NumberField";
import { SettingRow } from "@/components/controls/SettingRow";
import type { PipelineSettingsState } from "@/types/memcard";
import { EXPORTS_WHAT_YOU_SEE, useSavedToggle } from "@/components/preview/useSavedToggle";
import { MainPicker } from "./MainPicker";
import { WiiSyncSection } from "./WiiSyncSection";
import { AiAppSettings } from "./AiAppSettings";
import { AutoImprooverSettings } from "./AutoImprooverSettings";

type PipelineSettingsDialogProps = {
  open: boolean;
  onClose: () => void;
  pipeline: PipelineSettingsState;
  updatePipeline: (partial: Partial<PipelineSettingsState>) => Promise<void>;
  /** The recordings folder's settings, shown first. */
  recordingsFolder: ReactNode;
};

export function PipelineSettingsDialog({
  open,
  onClose,
  pipeline,
  updatePipeline,
  recordingsFolder,
}: PipelineSettingsDialogProps) {
  const [capDraft, setCapDraft] = useState(String(pipeline.maxReplaysPerCard));
  const [exportsWhatYouSee, toggleExportsWhatYouSee] = useSavedToggle(EXPORTS_WHAT_YOU_SEE);
  useEffect(() => setCapDraft(String(pipeline.maxReplaysPerCard)), [pipeline.maxReplaysPerCard]);

  const commitCap = () => {
    const n = Number(capDraft);
    if (Number.isInteger(n) && n >= 1 && n <= 60) void updatePipeline({ maxReplaysPerCard: n });
    else setCapDraft(String(pipeline.maxReplaysPerCard));
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="settings-title">
      <DialogTitle id="settings-title">Settings</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {recordingsFolder}
          <Divider sx={{ my: "4px" }} />
          <SettingRow label="Scenarios on the card" about="The most a playlist puts on the card.">
            <NumberField value={capDraft} min={1} max={60} onChange={setCapDraft} onBlur={commitCap} />
          </SettingRow>
          <MainPicker ckind={pipeline.mainCharacter} alt={pipeline.mainCostume} onChange={(main) => void updatePipeline(main)} />
          <SettingRow
            label="Sort old scenarios by matchup"
            about="Scenarios that aren't on the card move into a folder like Falco/. Playlists still find them there. Nothing is deleted."
          >
            <Switch checked={pipeline.autoOrganizeGcis} onChange={(_, v) => void updatePipeline({ autoOrganizeGcis: v })} />
          </SettingRow>
          <SettingRow
            label="Export what you see"
            about="MP4s include hitboxes, controller inputs and frame data when you have them on. With this off, they only show the characters and percents."
          >
            <Switch checked={exportsWhatYouSee} onChange={toggleExportsWhatYouSee} />
          </SettingRow>
          <Divider sx={{ my: "4px" }} />
          <AutoImprooverSettings />
          <Divider sx={{ my: "4px" }} />
          <AiAppSettings />
          <WiiSyncSection />
        </Box>
      </DialogContent>
      <DialogActions>
        <Typography sx={{ mr: "auto", color: "text.secondary", fontSize: 12, fontVariantNumeric: "tabular-nums", userSelect: "text" }}>{__APP_VERSION__}</Typography>
        <Button onClick={onClose} variant="contained">
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

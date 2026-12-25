import { useEffect, useState, type ReactNode } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, MenuItem, Switch, TextField } from "@mui/material";
import { NumberField } from "@/components/controls/NumberField";
import { SettingRow } from "@/components/controls/SettingRow";
import type { PipelineSettingsState } from "@/types/memcard";
import { CharacterIcon, characterLabel } from "./CharacterIcon";
import { ColorPicker } from "./ColorPicker";
import { WiiSyncSection } from "./WiiSyncSection";
import { AutoImprooverSettings } from "./AutoImprooverSettings";

type PipelineSettingsDialogProps = {
  open: boolean;
  onClose: () => void;
  pipeline: PipelineSettingsState;
  updatePipeline: (partial: Partial<PipelineSettingsState>) => Promise<void>;
  /** The recordings folder's settings, shown first. */
  recordingsFolder: ReactNode;
};

const CHARACTER_IDS = Array.from({ length: 26 }, (_, i) => i).sort((a, b) =>
  (characterLabel(a) ?? "").localeCompare(characterLabel(b) ?? ""),
);

export function PipelineSettingsDialog({
  open,
  onClose,
  pipeline,
  updatePipeline,
  recordingsFolder,
}: PipelineSettingsDialogProps) {
  const [capDraft, setCapDraft] = useState(String(pipeline.maxReplaysPerCard));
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
          <SettingRow label="You play">
            <TextField
              select
              value={pipeline.mainCharacter}
              onChange={(e) => void updatePipeline({ mainCharacter: Number(e.target.value), mainCostume: null })}
              SelectProps={{ SelectDisplayProps: { "aria-label": "You play" }, MenuProps: { slotProps: { paper: { sx: { maxHeight: 320 } } } } }}
              sx={{ width: 180 }}
            >
              {CHARACTER_IDS.map((id) => (
                <MenuItem key={id} value={id} data-track="Settings > You play: pick character" data-track-detail={characterLabel(id) ?? String(id)}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <CharacterIcon ckind={id} costume={id === pipeline.mainCharacter ? (pipeline.mainCostume ?? 0) : 0} size={18} />
                    {characterLabel(id)}
                  </Box>
                </MenuItem>
              ))}
            </TextField>
          </SettingRow>
          <SettingRow isGroup label="Color" about="Also tells you apart in dittos from replays without connect codes.">
            <ColorPicker ckind={pipeline.mainCharacter} costume={pipeline.mainCostume} onChange={(mainCostume) => void updatePipeline({ mainCostume })} />
          </SettingRow>
          <SettingRow
            label="File older scenarios by opponent"
            about="Scenarios that aren't on the card move into a folder like Falco/. Playlists still find them there. Nothing is deleted."
          >
            <Switch checked={pipeline.autoOrganizeGcis} onChange={(_, v) => void updatePipeline({ autoOrganizeGcis: v })} />
          </SettingRow>
          <Divider sx={{ my: "4px" }} />
          <AutoImprooverSettings />
          <Divider sx={{ my: "4px" }} />
          <WiiSyncSection />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="contained">
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

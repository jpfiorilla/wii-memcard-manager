import { useEffect, useState, type ReactNode } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import type { PipelineSettingsState } from "@/types/memcard";
import { CharacterIcon, characterLabel } from "./CharacterIcon";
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
        <Stack useFlexGap sx={{ gap: 2.5 }}>
          {recordingsFolder}
          <Divider />
          <Tooltip title="The most a playlist puts on the card." placement="right">
            <TextField
              label="Recordings on the card"
              type="number"
              size="small"
              value={capDraft}
              onChange={(e) => setCapDraft(e.target.value)}
              onBlur={commitCap}
              inputProps={{ min: 1, max: 60 }}
            />
          </Tooltip>

          <TextField
            select
            label="You play"
            size="small"
            value={pipeline.mainCharacter}
            onChange={(e) => void updatePipeline({ mainCharacter: Number(e.target.value) })}
          >
            {CHARACTER_IDS.map((id) => (
              <MenuItem key={id} value={id} data-track="Settings > You play: pick character" data-track-detail={characterLabel(id) ?? String(id)}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <CharacterIcon ckind={id} size={18} />
                  {characterLabel(id)}
                </Box>
              </MenuItem>
            ))}
          </TextField>

          <Tooltip
            title="Recordings that aren't on the card move into a folder like Falco/. Playlists still find them there. Nothing is deleted."
            placement="right"
          >
            <Box component="label" sx={{ display: "flex", alignItems: "center", gap: 1.5, cursor: "pointer" }}>
              <Switch
                checked={pipeline.autoOrganizeGcis}
                onChange={(_, v) => void updatePipeline({ autoOrganizeGcis: v })}
                size="small"
              />
              <Typography variant="body1">File older recordings by opponent</Typography>
            </Box>
          </Tooltip>
          <Divider />
          <AutoImprooverSettings />
          <Divider />
          <WiiSyncSection />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="contained">
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

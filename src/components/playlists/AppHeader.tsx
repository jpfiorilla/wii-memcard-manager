import { Box, ButtonBase, Switch, Tooltip, Typography } from "@mui/material";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import { BusySpinner } from "./BusySpinner";
import { UpdateButton } from "./UpdateButton";
import { MessagePill } from "@/components/messages/MessagePill";
import { useExporting, useUpdating } from "@/components/messages/messages";
import { Tip } from "@/components/controls/Tip";
import { DpadDown } from "@/components/controls/Dpad";
import { CONTROL, FOCUS, HOVER, RADIUS, SIZE } from "@/theme/tokens";

const quiet = { height: CONTROL, display: "flex", alignItems: "center", borderRadius: RADIUS.control, fontSize: SIZE.body, color: "text.secondary", "&:hover": { bgcolor: HOVER }, ...FOCUS };

/** On/off switch for Auto-Improover (D-pad-down savestates): the switch that matters most, so it lives in the header. */
function AutoImprooverToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Tooltip
      describeChild
      title={
        <>
          Press <DpadDown /> during a game on the Wii. When the game ends, the seconds before each press become a scenario and go on the card. Set how many seconds in Settings.
        </>
      }
    >
      <Box component="label" sx={{ ...quiet, px: "12px", gap: "10px", color: "text.primary", fontWeight: 600, cursor: "pointer" }}>
        Auto-Improover
        <Switch checked={on} onChange={(_, v) => onChange(v)} inputProps={{ role: "switch", "aria-label": "Auto-Improover" }} />
      </Box>
    </Tooltip>
  );
}

type AppHeaderProps = {
  /** Null until the clipper is loaded, which hides everything that needs it. */
  savestates: boolean | null;
  onSavestatesChange: (on: boolean) => void;
  onOpenSettings: () => void;
  onFromReplays: () => void;
  /** e.g. "Replays 12/36" while a run is going in the background. */
  batchLabel: string | null;
};

export function AppHeader({ savestates, onSavestatesChange, onOpenSettings, onFromReplays, batchLabel }: AppHeaderProps) {
  const updating = useUpdating();
  const isExporting = useExporting() !== null;
  return (
    <Box component="header" sx={{ flex: "none", height: 56, display: "flex", alignItems: "center", gap: "4px" }}>
      <Box sx={{ flex: 1, minWidth: 0, mr: "12px", display: "flex", alignItems: "center" }}>
        <Typography component="h1" sx={{ fontSize: SIZE.title, fontWeight: 700, letterSpacing: "-0.02em", whiteSpace: "nowrap" }}>
          Wii Memcard Manager
        </Typography>
        {/* Always this wide, so a message stays where it is when it's done. Updating and exporting have a bar of their own. */}
        <Box sx={{ flex: "none", width: CONTROL }}>
          {!updating && !isExporting && <BusySpinner />}
        </Box>
        <MessagePill />
      </Box>
      <UpdateButton />
      {savestates !== null && <AutoImprooverToggle on={savestates} onChange={onSavestatesChange} />}
      {savestates !== null && (
        <Tooltip describeChild title="Make scenarios from a folder of replays you already have">
          <ButtonBase
            data-track="Savestates from replays"
            onClick={onFromReplays}
            sx={{ ...quiet, px: "12px", gap: "8px", fontWeight: 600, color: batchLabel ? "text.primary" : "text.secondary" }}
          >
            <FolderOutlinedIcon sx={{ fontSize: 20 }} />
            {batchLabel ?? "From replays…"}
          </ButtonBase>
        </Tooltip>
      )}
      <Tip lines={[{ label: "Settings", hotkeys: ["settings"] }]}>
        <ButtonBase aria-label="Settings" onClick={onOpenSettings} sx={{ ...quiet, width: CONTROL, mr: "-10px" }}>
          <SettingsOutlinedIcon sx={{ fontSize: 20 }} />
        </ButtonBase>
      </Tip>
    </Box>
  );
}

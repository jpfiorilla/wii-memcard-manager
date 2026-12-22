import { Box, ButtonBase, Tooltip, Typography } from "@mui/material";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import TuneIcon from "@mui/icons-material/Tune";
import { FOCUS, LINE, QUIET_HOVER } from "./styles";

/** On/off pill for Auto-Improover (D-pad-down savestates): the switch that matters most, so it lives in the header. */
function AutoImprooverToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Tooltip describeChild title="Press D-pad down during a game on the Wii. When the game ends, a TM:CE savestate of the moments before each press goes into your recordings and onto the card. Set how far back in Settings.">
      <ButtonBase
        role="switch"
        aria-checked={on}
        data-track="Auto-Improover"
        onClick={() => onChange(!on)}
        sx={{
          height: 36,
          pl: "14px",
          pr: "8px",
          gap: "10px",
          borderRadius: "18px",
          border: "1px solid",
          borderColor: on ? "#ff3d9a" : LINE,
          bgcolor: on ? "rgba(255, 20, 147, 0.14)" : "transparent",
          fontSize: 14,
          fontWeight: 600,
          ...FOCUS,
        }}
      >
        Auto-Improover
        <Box sx={{ width: 34, height: 20, p: "3px", boxSizing: "border-box", borderRadius: "10px", bgcolor: on ? "#ff1493" : "#4a3f63", transition: "background-color 120ms" }}>
          <Box sx={{ width: 14, height: 14, borderRadius: "50%", bgcolor: "#fff", transform: on ? "translateX(14px)" : "none", transition: "transform 120ms" }} />
        </Box>
      </ButtonBase>
    </Tooltip>
  );
}

const quiet = { height: 36, borderRadius: "8px", color: "text.secondary", "&:hover": { bgcolor: QUIET_HOVER }, ...FOCUS };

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
  return (
    <Box component="header" sx={{ flex: "none", height: 58, display: "flex", alignItems: "center", gap: "14px" }}>
      <Typography component="h1" sx={{ flex: 1, fontSize: 19, fontWeight: 700, letterSpacing: "-0.02em" }}>
        Wii Memcard Manager
      </Typography>
      {savestates !== null && <AutoImprooverToggle on={savestates} onChange={onSavestatesChange} />}
      {savestates !== null && (
        <Tooltip describeChild title="Make savestates from a folder of replays you already have">
          <ButtonBase
            data-track="Savestates from replays"
            onClick={onFromReplays}
            sx={{ ...quiet, px: "12px", gap: "8px", fontSize: 14, fontWeight: 500, color: batchLabel ? "text.primary" : "text.secondary" }}
          >
            <FolderOutlinedIcon sx={{ fontSize: 19 }} />
            {batchLabel ?? "From replays…"}
          </ButtonBase>
        </Tooltip>
      )}
      <Tooltip title="Settings">
        <ButtonBase aria-label="Settings" onClick={onOpenSettings} sx={{ ...quiet, width: 36 }}>
          <TuneIcon sx={{ fontSize: 21 }} />
        </ButtonBase>
      </Tooltip>
    </Box>
  );
}

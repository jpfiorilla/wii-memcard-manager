import { Box, Button, IconButton, Switch, Tooltip, Typography } from "@mui/material";
import SettingsIcon from "@mui/icons-material/Settings";
import VideoLibraryOutlinedIcon from "@mui/icons-material/VideoLibraryOutlined";

type AutoImprooverToggleProps = { on: boolean; onChange: (on: boolean) => void };

/** Big on/off pill for Auto-Improover (D-pad-down savestates): the switch that matters most, so it lives in the header. */
function AutoImprooverToggle({ on, onChange }: AutoImprooverToggleProps) {
  return (
    <Tooltip title="Press D-pad down during a game on the Wii. When the game ends, a TM:CE savestate of the moments before each press goes into your recordings and onto the card. Set how far back in Settings.">
    <Box
      component="label"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        pl: 2.25,
        pr: 1,
        py: 0.5,
        borderRadius: 999,
        border: "1px solid",
        borderColor: on ? "rgba(255, 20, 147, 0.7)" : "divider",
        bgcolor: on ? "rgba(255, 20, 147, 0.12)" : "rgba(177, 156, 217, 0.06)",
        boxShadow: on ? "0 0 18px rgba(255, 20, 147, 0.35)" : "none",
        cursor: "pointer",
        userSelect: "none",
        transition: "all 150ms ease",
      }}
    >
      <Typography variant="body1" sx={{ fontWeight: 600, color: on ? "text.primary" : "text.secondary" }}>
        Auto-Improover
      </Typography>
      <Switch
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
        inputProps={{ "aria-label": "Auto-Improover" }}
        sx={{
          "& .MuiSwitch-switchBase.Mui-checked": { color: "#ff1493" },
          "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { bgcolor: "#ff1493", opacity: 0.6 },
        }}
      />
    </Box>
    </Tooltip>
  );
}

/** Title, the savestates switch, which playlist the Wii gets, and the settings button. */
export function AppHeader({
  activeName,
  savestates,
  onSavestatesChange,
  onOpenSettings,
  onFromReplays,
  batchLabel,
}: {
  activeName: string | null;
  savestates: boolean | null;
  onSavestatesChange: (on: boolean) => void;
  onOpenSettings: () => void;
  /** Opens "Savestates from replays"; hidden until the clipper is loaded. */
  onFromReplays: () => void;
  /** e.g. "Replays 12/36" while a run is going in the background. */
  batchLabel: string | null;
}) {
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2 }}>
      <Typography
        variant="h5"
        component="h1"
        sx={{
          flex: "1 1 auto",
          minWidth: 0,
          background:
            "linear-gradient(102deg, #ffffff 0%, #d4c4f0 22%, #b19cd9 38%, #ff1493 58%, #7ee8ff 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          backgroundClip: "text",
          filter: "drop-shadow(0 0 18px rgba(255, 20, 147, 0.45)) drop-shadow(0 0 28px rgba(177, 156, 217, 0.25))",
        }}
      >
        Wii Memcard Manager
      </Typography>
      {savestates !== null && <AutoImprooverToggle on={savestates} onChange={onSavestatesChange} />}
      {savestates !== null && (
        <Tooltip title="Make savestates from a folder of replays you already have">
          <Button
            color="inherit"
            data-track="Savestates from replays"
            startIcon={<VideoLibraryOutlinedIcon />}
            onClick={onFromReplays}
            sx={{ borderRadius: 999, px: 2, color: batchLabel ? "text.primary" : "text.secondary" }}
          >
            {batchLabel ?? "From replays…"}
          </Button>
        </Tooltip>
      )}
      {activeName && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.25,
            px: 2,
            py: 1,
            borderRadius: 999,
            border: "1px solid",
            borderColor: "divider",
            bgcolor: "rgba(177, 156, 217, 0.06)",
          }}
        >
          <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "info.main" }} />
          <Typography variant="body2" color="text.secondary">
            Wii gets
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {activeName}
          </Typography>
        </Box>
      )}
      <Tooltip title="Settings">
        <IconButton color="inherit" size="large" onClick={onOpenSettings} aria-label="Settings">
          <SettingsIcon />
        </IconButton>
      </Tooltip>
    </Box>
  );
}

import { Box, ButtonBase, Tooltip } from "@mui/material";
import SystemUpdateAltIcon from "@mui/icons-material/SystemUpdateAlt";
import { useInstallUpdate } from "@/hooks/useInstallUpdate";
import { useUpdates } from "@/hooks/useUpdates";
import { CONTROL, FOCUS, QUIET, RADIUS, SIZE, picked } from "@/theme/tokens";

/** Only there when a new version is downloaded and ready to go. */
export function UpdateButton() {
  const install = useInstallUpdate();
  const update = useUpdates();
  if (update?.status !== "ready") return null;
  return (
    <Tooltip
      describeChild
      title={
        <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span>Closes the app and opens {update.version}</span>
          {update.notes && <Box component="span" sx={{ color: QUIET, whiteSpace: "pre-line" }}>{update.notes}</Box>}
        </Box>
      }
    >
      <ButtonBase data-track="Update the app" onClick={() => void install()} sx={{ height: CONTROL, mr: "8px", px: "14px", gap: "8px", borderRadius: RADIUS.control, fontSize: SIZE.body, fontWeight: 600, ...picked(true), ...FOCUS }}>
        <SystemUpdateAltIcon sx={{ fontSize: 18 }} />
        Restart to update
      </ButtonBase>
    </Tooltip>
  );
}

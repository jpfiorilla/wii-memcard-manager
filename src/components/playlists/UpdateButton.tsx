import { ButtonBase } from "@mui/material";
import SystemUpdateAltIcon from "@mui/icons-material/SystemUpdateAlt";
import { Tip } from "@/components/controls/Tip";
import { useInstallUpdate, useUpdateNow } from "@/hooks/useInstallUpdate";
import { useUpdates } from "@/hooks/useUpdates";
import { useHotkeys } from "@/hotkeys";
import { CONTROL, FOCUS, RADIUS, SIZE, picked } from "@/theme/tokens";

/** Only there when a new version is downloaded and ready to go. Its hotkey always works, and looks for one if there isn't. */
export function UpdateButton() {
  const install = useInstallUpdate();
  const update = useUpdates();
  const updateNow = useUpdateNow();
  useHotkeys({ update: { down: () => void updateNow() } });
  if (update?.status !== "ready") return null;
  return (
    <Tip lines={[{ label: `Closes the app and opens ${update.version}`, hotkeys: ["update"] }]} note={update.notes || undefined}>
      <ButtonBase data-track="Update the app" onClick={() => void install()} sx={{ height: CONTROL, mr: "8px", px: "14px", gap: "8px", borderRadius: RADIUS.control, fontSize: SIZE.body, fontWeight: 600, ...picked(true), ...FOCUS }}>
        <SystemUpdateAltIcon sx={{ fontSize: 18 }} />
        Restart to update
      </ButtonBase>
    </Tip>
  );
}

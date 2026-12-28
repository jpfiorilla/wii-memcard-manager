import { Box, Switch, Typography } from "@mui/material";
import { SettingRow } from "@/components/controls/SettingRow";
import { EXPORTS_WHAT_YOU_SEE, useSavedToggle } from "@/components/preview/useSavedToggle";

/** What goes in an exported MP4 besides the characters and percents. */
export function Mp4ExportSettings() {
  const [isOn, toggle] = useSavedToggle(EXPORTS_WHAT_YOU_SEE);
  return (
    <Box>
      <Typography variant="subtitle2" component="h3">
        MP4 export
      </Typography>
      <SettingRow label="Show hitboxes, DI, drift, inputs and frame data" about="Whichever of them you have on in the player. With this off, MP4s only show the characters and percents.">
        <Switch checked={isOn} onChange={toggle} />
      </SettingRow>
    </Box>
  );
}

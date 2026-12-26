import { Typography } from "@mui/material";
import { DpadRight } from "@/components/controls/Dpad";
import { QUIET, SIZE } from "@/theme/tokens";

/** The Clips tab before there are any. */
export const NoClips = () => (
  <Typography sx={{ m: "auto", px: "20px", fontSize: SIZE.aside, lineHeight: "23px", color: QUIET, textAlign: "center", textWrap: "balance" }}>
    Do something sick, then press <DpadRight />. The last 20 seconds show up here when the game ends.
  </Typography>
);

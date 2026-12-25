import { Box } from "@mui/material";
import { PINK } from "@/theme/tokens";

/** The controller's D-pad with its down arm lit. Sized to the text it sits in. */
export function DpadDownIcon() {
  return (
    <Box component="svg" viewBox="0 0 15 15" aria-hidden sx={{ display: "inline-block", width: "1.0714em", height: "1.0714em", verticalAlign: "-0.16em" }}>
      <path d="M5 1a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v4h4a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H1a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h4z" fill="currentColor" opacity={0.5} />
      <path d="M5 10.75h5V14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" fill={PINK} />
    </Box>
  );
}

/** "D-pad down" with its icon. Use this wherever the app mentions the button, so it always looks the same. */
export function DpadDown() {
  return (
    <Box component="span" sx={{ whiteSpace: "nowrap" }}>
      <DpadDownIcon />
      <Box component="span" sx={{ ml: "0.3em" }}>
        D-pad down
      </Box>
    </Box>
  );
}

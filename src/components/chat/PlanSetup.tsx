import { useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import { QUIET, SIZE } from "@/theme/tokens";

type PlanSetupProps = { isMissing: boolean; onCheck: () => Promise<void>; onUseApp: () => void };

/** Shown when Claude Code is switched on but can't answer yet. Installing it and signing in happen outside this app. */
export function PlanSetup({ isMissing, onCheck, onUseApp }: PlanSetupProps) {
  const [isChecking, setIsChecking] = useState(false);
  const check = async () => {
    setIsChecking(true);
    await onCheck();
    setIsChecking(false);
  };
  return (
    <Box sx={{ m: "auto 0", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
      <Typography sx={{ fontSize: SIZE.title, fontWeight: 700, lineHeight: "24px" }}>{isMissing ? "Claude Code isn't installed" : "Claude Code is signed out"}</Typography>
      <Typography role="status" sx={{ fontSize: SIZE.aside, lineHeight: "23px", color: QUIET, textWrap: "pretty" }}>
        {isMissing ? "Install it from claude.com/claude-code, then check again." : "Run claude auth login in Terminal, then check again."}
      </Typography>
      <Button variant="contained" data-track="Chat: check Claude Code" disabled={isChecking} onClick={() => void check()}>
        Check again
      </Button>
      <Button size="small" data-track="Chat: use the Claude app instead" onClick={onUseApp} sx={{ ml: "-10px", px: "10px", minWidth: 0, color: QUIET, fontWeight: 500 }}>
        Use the Claude app instead
      </Button>
    </Box>
  );
}

import { useState } from "react";
import { Box, Button, Tooltip, Typography } from "@mui/material";
import { QUIET, SIZE } from "@/theme/tokens";

type ConnectAppProps = {
  /** For someone who connected it before the app kept track. */
  onAlready: () => void;
  onUseKey: () => void;
};

/** Shown until the Claude app has connected once. It turns into the chat by itself when it does. */
export function ConnectApp({ onAlready, onUseKey }: ConnectAppProps) {
  const [step, setStep] = useState<"start" | "waiting" | "missing">("start");
  const connect = async () => setStep((await window.assistant.connectClaude()) ? "waiting" : "missing");
  const text = { fontSize: SIZE.aside, lineHeight: "23px", color: QUIET, textWrap: "pretty" };
  return (
    <Box sx={{ m: "auto 0", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
      <Typography sx={{ fontSize: SIZE.title, fontWeight: 700, lineHeight: "24px", textWrap: "balance" }}>Ask Claude about your clips</Typography>
      {step === "start" && <Typography sx={text}>Connect the Claude app once. Your questions open there and use your Claude plan.</Typography>}
      {step === "waiting" && (
        <Typography role="status" sx={text}>
          Press Install in the Claude app. This page changes when it's connected.
        </Typography>
      )}
      {step === "missing" && (
        <Typography role="alert" sx={{ ...text, color: "error.light" }}>
          Couldn't open the Claude app. Install it from claude.com/download, then try again.
        </Typography>
      )}
      <Box sx={{ display: "flex", gap: "8px" }}>
        <Button variant="contained" data-track="Chat: connect the Claude app" onClick={() => void connect()}>
          {step === "start" ? "Connect Claude" : "Try again"}
        </Button>
        {step !== "start" && (
          <Button data-track="Chat: already connected" onClick={onAlready}>
            It's connected
          </Button>
        )}
      </Box>
      <Tooltip describeChild placement="bottom-start" title="Answers show up in this tab instead. You pay Anthropic for each question, apart from any Claude plan.">
        <Button size="small" data-track="Chat: use an API key instead" onClick={onUseKey} sx={{ ml: "-10px", px: "10px", minWidth: 0, color: QUIET, fontWeight: 500 }}>
          Use an API key instead
        </Button>
      </Tooltip>
    </Box>
  );
}

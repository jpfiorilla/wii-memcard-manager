import { Box, Button, Tooltip } from "@mui/material";
import { useSnackbar } from "notistack";
import { CONTROL } from "@/theme/tokens";

/** Connects Claude, or another AI app that supports MCP, so you can sort scenarios by talking to it. */
export function AiAppSettings() {
  const { enqueueSnackbar } = useSnackbar();

  const connectClaude = async () => {
    const isOpen = await window.assistant.connectClaude();
    if (isOpen) enqueueSnackbar("Finish connecting in Claude", { variant: "info" });
    else enqueueSnackbar("Couldn't open Claude. Install its desktop app, then try again.", { variant: "error" });
  };
  const copyConfig = async () => {
    await window.assistant.copyConfig();
    enqueueSnackbar("Copied. Paste it into your AI app's MCP settings.", { variant: "success" });
  };

  return (
    <Box sx={{ minHeight: CONTROL, display: "flex", alignItems: "center", gap: "8px" }}>
      <Tooltip describeChild placement="top-start" title="Ask it to find, rename or delete scenarios, make playlists, and pick what goes on the card. This app has to be open.">
        <Box component="span" sx={{ mr: "auto" }}>
          Organize with AI
        </Box>
      </Tooltip>
      <Tooltip describeChild title="For any AI app that supports MCP: copies the text to paste into its settings.">
        <Button data-track="Copy AI app config" onClick={() => void copyConfig()}>
          Other apps
        </Button>
      </Tooltip>
      <Button variant="outlined" data-track="Connect Claude" onClick={() => void connectClaude()}>
        Connect Claude
      </Button>
    </Box>
  );
}

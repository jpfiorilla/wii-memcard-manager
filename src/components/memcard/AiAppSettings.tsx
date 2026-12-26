import { useEffect, useState } from "react";
import { Box, Button, Switch, Tooltip } from "@mui/material";
import { useSnackbar } from "notistack";
import { SettingRow } from "@/components/controls/SettingRow";
import { CONTROL } from "@/theme/tokens";
import type { ChatSettings } from "@/vite-env";

/** Connects Claude, or another AI app that supports MCP, so you can sort scenarios by talking to it. */
export function AiAppSettings() {
  const { enqueueSnackbar } = useSnackbar();

  const [settings, setSettings] = useState<ChatSettings | null>(null);
  useEffect(() => void window.chat.settings().then(setSettings), []);
  const change = async (next: Partial<ChatSettings>) => setSettings(await window.chat.setSettings(next));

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
    <>
      <Box sx={{ minHeight: CONTROL, display: "flex", alignItems: "center", gap: "8px" }}>
        <Tooltip describeChild placement="top-start" title="Talk about your scenarios in the Claude app or another AI app. This app has to be open.">
          <Box component="span" sx={{ mr: "auto" }}>
            Use with AI apps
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
      {settings && (
        <>
          <SettingRow label="Use your notes" about="AI apps can read the notes from Chat and add what you tell them about your play.">
            <Switch checked={settings.appCanUseNotes} onChange={(_, on) => void change({ appCanUseNotes: on })} />
          </SettingRow>
          <SettingRow label="Make changes" about="AI apps can rename and delete scenarios, make playlists, and pick what goes on the card. With this off, they can only look.">
            <Switch checked={settings.appCanChange} onChange={(_, on) => void change({ appCanChange: on })} />
          </SettingRow>
        </>
      )}
    </>
  );
}

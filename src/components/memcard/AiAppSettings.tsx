import { useEffect, useRef, useState } from "react";
import { Box, Button, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Switch, Tooltip, Typography } from "@mui/material";
import CheckIcon from "@mui/icons-material/CheckRounded";
import CopyIcon from "@mui/icons-material/ContentCopyRounded";
import MoreIcon from "@mui/icons-material/MoreHorizRounded";
import ReconnectIcon from "@mui/icons-material/SyncRounded";
import { useSnackbar } from "notistack";
import { SettingRow } from "@/components/controls/SettingRow";
import { CONTROL, PINK_TEXT } from "@/theme/tokens";
import type { ChatSettings } from "@/vite-env";

const OTHER_APP = "For any app that supports MCP: copies the text to paste into its settings.";

/** Once one has connected, that's all there is to say. Doing it again is rare, so it's in a menu. */
function Connected({ onReconnect, onOtherApp }: { onReconnect: () => void; onOtherApp: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const pick = (does: () => void) => () => {
    setIsOpen(false);
    does();
  };
  return (
    <>
      <Box component="span" sx={{ display: "flex", alignItems: "center", gap: "6px", color: "text.secondary" }}>
        <CheckIcon fontSize="small" sx={{ color: PINK_TEXT }} />
        Connected
      </Box>
      <Tooltip title={isOpen ? "" : "More"}>
        <IconButton ref={ref} aria-label="Claude connection" aria-haspopup="menu" data-track="AI app connection menu" onClick={() => setIsOpen(true)}>
          <MoreIcon />
        </IconButton>
      </Tooltip>
      <Menu open={isOpen} anchorEl={() => ref.current} onClose={() => setIsOpen(false)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
        <MenuItem data-track="Reconnect Claude" onClick={pick(onReconnect)}>
          <ListItemIcon>
            <ReconnectIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Reconnect</ListItemText>
        </MenuItem>
        <Tooltip describeChild placement="left" title={OTHER_APP}>
          <MenuItem data-track="Copy AI app config" onClick={pick(onOtherApp)}>
            <ListItemIcon>
              <CopyIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Connect another app</ListItemText>
          </MenuItem>
        </Tooltip>
      </Menu>
    </>
  );
}

/** Connects Claude, or another app that supports MCP, so you can sort scenarios by talking to it. */
export function AiAppSettings() {
  const { enqueueSnackbar } = useSnackbar();

  const [settings, setSettings] = useState<ChatSettings | null>(null);
  useEffect(() => {
    const refresh = () => void window.chat.settings().then(setSettings);
    refresh();
    return window.chat.onConnected(refresh);
  }, []);
  const change = async (next: Partial<ChatSettings>) => setSettings(await window.chat.setSettings(next));

  const connectClaude = async () => {
    const isOpen = await window.assistant.connectClaude();
    if (isOpen) enqueueSnackbar("Finish connecting in Claude", { variant: "info" });
    else enqueueSnackbar("Couldn't open Claude. Install its desktop app, then try again.", { variant: "error" });
  };
  const copyConfig = async () => {
    await window.assistant.copyConfig();
    enqueueSnackbar("Copied. Paste it into the MCP settings of the app.", { variant: "success" });
  };

  const connect = (
    <>
      <Tooltip describeChild title={OTHER_APP}>
        <Button data-track="Copy AI app config" onClick={() => void copyConfig()}>
          Other apps
        </Button>
      </Tooltip>
      <Button variant="outlined" data-track="Connect Claude" onClick={() => void connectClaude()}>
        Connect
      </Button>
    </>
  );

  return (
    <Box>
      <Typography variant="subtitle2" component="h3">
        Connections
      </Typography>
      <Box sx={{ minHeight: CONTROL, display: "flex", alignItems: "center", gap: "8px" }}>
        <Tooltip describeChild placement="top-start" title="Talk about your scenarios in the Claude app. This app has to be open.">
          <Box component="span" sx={{ mr: "auto" }}>
            Claude
          </Box>
        </Tooltip>
        {settings && (settings.hasApp ? <Connected onReconnect={() => void connectClaude()} onOtherApp={() => void copyConfig()} /> : connect)}
      </Box>
      {settings && (
        <>
          <SettingRow label="Use your notes" about="Connected apps can read the notes from Chat and add what you tell them about your play.">
            <Switch checked={settings.appCanUseNotes} onChange={(_, on) => void change({ appCanUseNotes: on })} />
          </SettingRow>
          <SettingRow label="Make changes" about="Connected apps can rename and delete scenarios, make playlists, and pick what goes on the card. With this off, they can only look.">
            <Switch checked={settings.appCanChange} onChange={(_, on) => void change({ appCanChange: on })} />
          </SettingRow>
        </>
      )}
    </Box>
  );
}

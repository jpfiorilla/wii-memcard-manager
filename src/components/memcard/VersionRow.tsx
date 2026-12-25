import { Box, Button, Tooltip } from "@mui/material";
import { useInstallUpdate } from "@/hooks/useInstallUpdate";
import { useUpdates } from "@/hooks/useUpdates";
import { SIZE } from "@/theme/tokens";
import type { UpdateState } from "@/vite-env";

const says = (s: UpdateState): string =>
  ({
    latest: "Up to date",
    checking: "Checking…",
    downloading: `Downloading ${s.version}, ${Math.round((s.progress ?? 0) * 100)}%`,
    ready: "",
    failed: s.version ? `Couldn't download ${s.version}` : "Couldn't check for updates",
  })[s.status];

/** Which version this is, and what to do about a newer one. */
export function VersionRow() {
  const update = useUpdates();
  const install = useInstallUpdate();
  const canCheck = update?.status === "latest" || update?.status === "failed";
  return (
    <Box sx={{ mr: "auto", display: "flex", alignItems: "center", gap: "8px", color: "text.secondary", fontSize: SIZE.small, fontVariantNumeric: "tabular-nums" }}>
      <Box component="span" sx={{ userSelect: "text" }}>{__APP_VERSION__}</Box>
      {update && update.status !== "ready" && (
        <Tooltip describeChild title={update.error ?? ""}>
          <span role="status">{says(update)}</span>
        </Tooltip>
      )}
      {canCheck && (
        <Button size="small" data-track="Check for updates" onClick={() => void window.updates.check()}>
          {update.status === "failed" ? "Try again" : "Check"}
        </Button>
      )}
      {update?.status === "ready" && (
        <Button size="small" data-track="Update the app from settings" onClick={() => void install()}>
          Restart to update to {update.version}
        </Button>
      )}
    </Box>
  );
}

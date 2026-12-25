import { Box, Button } from "@mui/material";
import { useUpdates } from "@/hooks/useUpdates";
import { SIZE } from "@/theme/tokens";
import type { UpdateState } from "@/vite-env";

const says = (s: UpdateState): string =>
  ({
    latest: "Up to date",
    checking: "Checking…",
    downloading: `Downloading ${s.version}, ${Math.round((s.progress ?? 0) * 100)}%`,
    ready: `${s.version} is ready`,
    failed: "Couldn't check for updates",
  })[s.status];

/** Which version this is, and whether there's a newer one. */
export function VersionRow() {
  const update = useUpdates();
  const isBusy = update?.status === "checking" || update?.status === "downloading";
  return (
    <Box sx={{ mr: "auto", display: "flex", alignItems: "center", gap: "8px", color: "text.secondary", fontSize: SIZE.small, fontVariantNumeric: "tabular-nums" }}>
      <Box component="span" sx={{ userSelect: "text" }}>{__APP_VERSION__}</Box>
      {update && <span role="status">{says(update)}</span>}
      {update && !isBusy && update.status !== "ready" && (
        <Button size="small" data-track="Check for updates" onClick={() => void window.updates.check()}>
          Check
        </Button>
      )}
    </Box>
  );
}

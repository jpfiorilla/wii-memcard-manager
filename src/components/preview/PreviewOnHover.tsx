import { useEffect, useState, type ReactElement } from "react";
import { Box, CircularProgress, Tooltip, Typography } from "@mui/material";
import type { Scene } from "@/vite-env";
import { PREVIEW_SIZE, SavestatePreview } from "./SavestatePreview";

const HOVER_DELAY_MS = 120;

function PreviewLoader({ path }: { path: string }) {
  const [scene, setScene] = useState<Scene | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    window.preview
      .get(path)
      .then((r) => {
        if (!isCurrent) return;
        if (r.ok) setScene(r.scene);
        else setError(r.error);
      })
      .catch(() => isCurrent && setError("Preview unavailable"));
    return () => {
      isCurrent = false;
    };
  }, [path]);

  if (scene) return <SavestatePreview scene={scene} />;
  return (
    <Box sx={{ ...PREVIEW_SIZE, display: "grid", placeItems: "center" }}>
      {error ? (
        <Typography variant="body2" color="text.secondary">
          {error}
        </Typography>
      ) : (
        <CircularProgress size={22} />
      )}
    </Box>
  );
}

/** Shows what a savestate is beside its row while the pointer or keyboard focus is on it. */
export function PreviewOnHover({ path, children }: { path: string; children: ReactElement }) {
  return (
    <Tooltip
      placement="left"
      enterDelay={HOVER_DELAY_MS}
      enterNextDelay={HOVER_DELAY_MS}
      disableInteractive
      describeChild
      title={<PreviewLoader path={path} />}
      slotProps={{
        tooltip: {
          sx: { p: 0, maxWidth: "none", overflow: "hidden", bgcolor: "#101016", border: "1px solid", borderColor: "divider", borderRadius: 1, boxShadow: "0 12px 40px rgba(0,0,0,.6)" },
        },
      }}
    >
      {children}
    </Tooltip>
  );
}

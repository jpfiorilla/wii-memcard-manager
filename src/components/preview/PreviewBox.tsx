import { Box, CircularProgress, Typography } from "@mui/material";
import type { CardRecording } from "@/vite-env";
import { SavestatePreview } from "./SavestatePreview";
import { useScene } from "./useScene";

type PreviewBoxProps = {
  recording: CardRecording;
  size: "still" | "small" | "large";
  isPaused?: boolean;
  isDimmed?: boolean;
};

/** Loads a savestate's preview and fills the (positioned) parent with it. */
export function PreviewBox({ recording, size, isPaused, isDimmed }: PreviewBoxProps) {
  const result = useScene(recording, size === "still");
  if (result && "scene" in result) {
    return <SavestatePreview key={recording.path} scene={result.scene} size={size} isPaused={isPaused} isDimmed={isDimmed} />;
  }
  return (
    <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
      {result ? (
        size !== "still" && <Typography color="text.secondary">{result.error}</Typography>
      ) : (
        size !== "still" && (
          // Only when it's slow, so quick ones don't flicker.
          <CircularProgress size={22} sx={{ "@keyframes appear": { to: { opacity: 1 } }, opacity: 0, animation: "appear 0s 300ms forwards" }} />
        )
      )}
    </Box>
  );
}

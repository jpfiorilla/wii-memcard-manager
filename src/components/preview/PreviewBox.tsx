import type { ComponentProps } from "react";
import { Box, CircularProgress, Typography } from "@mui/material";
import type { CardRecording } from "@/vite-env";
import { SavestatePreview } from "./SavestatePreview";
import { useScene } from "./useScene";

/** How something outside the player sends it to a frame, and knows which one is on screen. */
export type PlayerLink = Pick<ComponentProps<typeof SavestatePreview>, "goTo" | "onLeave" | "frameRef">;

/** The big preview: loads a savestate's clip and fills the (positioned) parent with it. */
export function PreviewBox({ recording, isPaused, link }: { recording: CardRecording; isPaused?: boolean; link?: PlayerLink }) {
  const result = useScene(recording);
  if (result && "scene" in result) {
    return <SavestatePreview key={recording.path} scene={result.scene} size="large" id={recording.id} isPaused={isPaused} {...link} />;
  }
  return (
    <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
      {result ? (
        <Typography color="text.secondary">{result.error}</Typography>
      ) : (
        // Only when it's slow, so quick ones don't flicker.
        <CircularProgress size={22} sx={{ "@keyframes appear": { to: { opacity: 1 } }, opacity: 0, animation: "appear 0s 300ms forwards" }} />
      )}
    </Box>
  );
}

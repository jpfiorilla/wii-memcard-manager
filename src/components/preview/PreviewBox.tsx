import type { ComponentProps } from "react";
import { Box, CircularProgress, Typography } from "@mui/material";
import type { CardRecording } from "@/vite-env";
import { OpeningsMap } from "./OpeningsMap";
import { SavestatePreview } from "./SavestatePreview";
import { useScene } from "./useScene";

/** How something outside the player sends it to a frame, and knows which one is on screen. */
export type PlayerLink = Pick<ComponentProps<typeof SavestatePreview>, "goTo" | "mark" | "ghost" | "onLeave" | "frameRef" | "heldRef" | "resume" | "onPart" | "trimming"> & {
  /** Shows the map of a game in its place. */
  map?: Pick<ComponentProps<typeof OpeningsMap>, "onGoTo" | "onClose"> | null;
};

/** The big preview: loads a savestate's clip and fills the (positioned) parent with it. */
export function PreviewBox({ recording, link: { map, ...link } = {} }: { recording: CardRecording; link?: PlayerLink }) {
  const result = useScene(recording, false, Boolean(link.trimming));
  if (result && "scene" in result) {
    if (map) return <OpeningsMap key={recording.path} scene={result.scene} recording={recording} {...map} />;
    return <SavestatePreview key={`${recording.path} ${link.trimming ? "trimming" : recording.trim ? `${recording.trim.from}-${recording.trim.to}` : ""}`} scene={result.scene} game={recording.game} size="large" id={recording.trim ? `${recording.id} ${recording.trim.from}-${recording.trim.to}` : recording.id} {...link} />;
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

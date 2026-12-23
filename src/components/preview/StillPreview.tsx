import type { ReactNode } from "react";
import type { CardRecording } from "@/vite-env";
import { SavestatePreview } from "./SavestatePreview";
import { useScene } from "./useScene";

/** A savestate's first moment. While `isPlaying` it moves in place. */
export function StillPreview({ recording, isPlaying }: { recording: CardRecording; isPlaying: boolean }) {
  const result = useScene(recording, true);
  const still = result && "scene" in result ? <SavestatePreview scene={result.scene} size="still" /> : null;
  return isPlaying ? <Clip recording={recording} still={still} /> : still;
}

/** Keeps showing the still until the clip is loaded, and for good if its movement isn't known. */
function Clip({ recording, still }: { recording: CardRecording; still: ReactNode }) {
  const clip = useScene(recording);
  return clip && "scene" in clip && clip.scene.frames.length > 1 ? <SavestatePreview key="clip" scene={clip.scene} size="still" /> : still;
}

import { useRef } from "react";
import { say, sayProblem, setExporting, sayWhenDone } from "@/components/messages/messages";
import { exportVideo } from "@/components/preview/exportVideo";
import { SHOWS_FRAME_DATA, SHOWS_HITBOXES, SHOWS_INPUTS, SHOWS_PLUS, isSavedOn, savedDiMode, savedDriftMode, savedFrameDataMode } from "@/components/preview/useSavedToggle";
import { partLabel, type Part } from "@/components/preview/part";
import type { CardRecording } from "@/vite-env";

const FOLDER_APP = /mac/i.test(navigator.platform) ? "Finder" : "folder";

/** Saves a scenario, clip or game, or part of it, as an MP4 in Downloads. One at a time. */
export function useExportVideo() {
  const isBusy = useRef(false);
  return async ({ path, name: scenario, game }: CardRecording, part: Part | null = null) => {
    const name = part ? `${scenario} ${partLabel(part)}` : scenario;
    if (isBusy.current) return;
    isBusy.current = true;
    try {
      const loaded = await window.preview.get(path);
      if (!loaded.ok) throw new Error(loaded.error);
      if (loaded.scene.frames.length < 2) {
        say({ title: "Nothing to export: this one is only a still" });
        return;
      }
      await window.preview.beginExport();
      // The same as in the player, by the buttons over it.
      const video = await exportVideo(loaded.scene, {
        hitboxes: isSavedOn(SHOWS_HITBOXES),
        di: savedDiMode(),
        drift: savedDriftMode(),
        inputs: isSavedOn(SHOWS_INPUTS),
        frameData: isSavedOn(SHOWS_FRAME_DATA) ? (game ? "move" : savedFrameDataMode()) : null,
        plus: isSavedOn(SHOWS_PLUS),
        part,
        onProgress: setExporting,
      });
      const saved = await window.preview.endExport(name, video);
      if (!saved.ok) throw new Error(saved.error);
      await sayWhenDone({ title: `${name} is in Downloads`, action: { label: `Show in ${FOLDER_APP}`, run: () => void window.preview.showExport() } });
    } catch (e) {
      void window.preview.endExport(name);
      sayProblem(`Could not export ${name}`, e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(null);
      isBusy.current = false;
    }
  };
}

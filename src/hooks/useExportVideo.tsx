import { useRef } from "react";
import { say, sayProblem, sayWhenDone } from "@/components/messages/messages";
import { exportVideo } from "@/components/preview/exportVideo";
import { EXPORTS_WHAT_YOU_SEE, SHOWS_FRAME_DATA, SHOWS_HITBOXES, SHOWS_INPUTS, SHOWS_PLUS, isSavedOn, savedDiMode, savedDriftMode, savedFrameDataMode } from "@/components/preview/useSavedToggle";
import { partLabel, type Part } from "@/components/preview/part";
import type { CardRecording } from "@/vite-env";

const FOLDER_APP = /mac/i.test(navigator.platform) ? "Finder" : "folder";

/** Saves a scenario, or part of it, as an MP4 in Downloads. One at a time. */
export function useExportVideo() {
  const isBusy = useRef(false);
  return async ({ path, name: scenario }: CardRecording, part: Part | null = null) => {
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
      const matches = isSavedOn(EXPORTS_WHAT_YOU_SEE);
      const video = await exportVideo(loaded.scene, {
        hitboxes: matches && isSavedOn(SHOWS_HITBOXES),
        di: matches ? savedDiMode() : "off",
        drift: matches ? savedDriftMode() : "off",
        inputs: matches && isSavedOn(SHOWS_INPUTS),
        frameData: matches && isSavedOn(SHOWS_FRAME_DATA) ? savedFrameDataMode() : null,
        plus: isSavedOn(SHOWS_PLUS),
        part,
      });
      const saved = await window.preview.endExport(name, video);
      if (!saved.ok) throw new Error(saved.error);
      await sayWhenDone({ title: `${name} is in Downloads`, action: { label: `Show in ${FOLDER_APP}`, run: () => void window.preview.showExport() } });
    } catch (e) {
      void window.preview.endExport(name);
      sayProblem(`Could not export ${name}`, e instanceof Error ? e.message : String(e));
    } finally {
      isBusy.current = false;
    }
  };
}

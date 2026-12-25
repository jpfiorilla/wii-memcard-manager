import { useRef } from "react";
import { Link } from "@mui/material";
import { useSnackbar } from "notistack";
import { exportVideo } from "@/components/preview/exportVideo";
import { EXPORTS_WHAT_YOU_SEE, SHOWS_FRAME_DATA, SHOWS_HITBOXES, SHOWS_INPUTS, SHOWS_INVUL, isSavedOn, savedFrameDataMode } from "@/components/preview/useSavedToggle";
import { partLabel, type Part } from "@/components/preview/part";
import type { CardRecording } from "@/vite-env";

const FOLDER_APP = /mac/i.test(navigator.platform) ? "Finder" : "folder";

/** Saves a scenario, or part of it, as an MP4 in Downloads. One at a time. */
export function useExportVideo() {
  const { enqueueSnackbar } = useSnackbar();
  const isBusy = useRef(false);
  return async ({ path, name: scenario }: CardRecording, part: Part | null = null) => {
    const name = part ? `${scenario} ${partLabel(part)}` : scenario;
    if (isBusy.current) return;
    isBusy.current = true;
    try {
      const loaded = await window.preview.get(path);
      if (!loaded.ok) throw new Error(loaded.error);
      if (loaded.scene.frames.length < 2) {
        enqueueSnackbar("Nothing to export: this one is only a still", { variant: "info" });
        return;
      }
      await window.preview.beginExport();
      const matches = isSavedOn(EXPORTS_WHAT_YOU_SEE);
      const video = await exportVideo(loaded.scene, {
        hitboxes: matches && isSavedOn(SHOWS_HITBOXES),
        invul: matches && isSavedOn(SHOWS_INVUL),
        inputs: matches && isSavedOn(SHOWS_INPUTS),
        frameData: matches && isSavedOn(SHOWS_FRAME_DATA) ? savedFrameDataMode() : null,
        part,
      });
      const saved = await window.preview.endExport(name, video);
      if (!saved.ok) throw new Error(saved.error);
      enqueueSnackbar(
        <span>
          {name} is in Downloads{" "}
          <Link component="button" data-track="Show exported video" onClick={() => void window.preview.showExport()} sx={{ ml: "8px", font: "inherit", fontWeight: 600, verticalAlign: "baseline" }}>
            Show in {FOLDER_APP}
          </Link>
        </span>,
        { variant: "success", autoHideDuration: 8000 },
      );
    } catch (e) {
      void window.preview.endExport(name);
      enqueueSnackbar(`Could not export ${name}: ${e instanceof Error ? e.message : String(e)}`, { variant: "error" });
    } finally {
      isBusy.current = false;
    }
  };
}

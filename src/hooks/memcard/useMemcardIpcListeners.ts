import { useEffect } from "react";
import type { useSnackbar } from "notistack";

type Enqueue = ReturnType<typeof useSnackbar>["enqueueSnackbar"];

/**
 * Subscribes to main-process memcard events (batch build, SD volume, transfers) and shows toasts
 * when `notificationsEnabled` is on (same setting as system notifications in pipeline settings).
 */
export function useMemcardIpcListeners(enqueueSnackbar: Enqueue) {
  useEffect(() => {
    // Every rename or delete rebuilds the card, so only problems are worth a toast.
    const u1 = window.memcard.onBatchBuilt(async ({ errors }) => {
      const s = await window.memcard.getUserSettings();
      if (!s.notificationsEnabled) return;
      for (const err of errors) {
        enqueueSnackbar(err, { variant: "warning" });
      }
    });
    const u2 = window.memcard.onBatchBuildError(async ({ error }) => {
      const s = await window.memcard.getUserSettings();
      if (!s.notificationsEnabled) return;
      enqueueSnackbar(`Could not build the card: ${error}`, { variant: "error" });
    });
    const u3 = window.memcard.onVolumeMounted(async ({ mountPath, savesDir }) => {
      const s = await window.memcard.getUserSettings();
      if (!s.notificationsEnabled) return;
      enqueueSnackbar(`SD / volume ready: ${mountPath} → ${savesDir}`, {
        variant: "info",
      });
    });
    const u4 = window.memcard.onVolumeUnmounted(async ({ mountPath }) => {
      const s = await window.memcard.getUserSettings();
      if (!s.notificationsEnabled) return;
      enqueueSnackbar(`Volume ejected: ${mountPath}`, { variant: "default" });
    });
    const u5 = window.memcard.onSdTransferDone(async ({ destPath }) => {
      const s = await window.memcard.getUserSettings();
      if (!s.notificationsEnabled) return;
      enqueueSnackbar(`Copied to SD: ${destPath}`, { variant: "success" });
    });
    const u6 = window.memcard.onSdTransferError(async ({ error, localPath }) => {
      const s = await window.memcard.getUserSettings();
      if (!s.notificationsEnabled) return;
      enqueueSnackbar(`SD copy failed (${localPath}): ${error}`, {
        variant: "error",
      });
    });
    const u7 = window.memcard.onWiiSyncDelivered(async ({ remoteAddress }) => {
      const s = await window.memcard.getUserSettings();
      if (!s.notificationsEnabled) return;
      const who = remoteAddress?.replace(/^::ffff:/, "") ?? "Wii";
      enqueueSnackbar(`Sent the card to the Wii (${who})`, {
        variant: "success",
      });
    });
    return () => {
      u7();
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
    };
  }, [enqueueSnackbar]);
}

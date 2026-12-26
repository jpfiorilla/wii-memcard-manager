import { useSnackbar } from "notistack";

/** Restarts in the new version, or says why not yet. */
export function useInstallUpdate() {
  const { enqueueSnackbar } = useSnackbar();
  return async () => {
    const r = await window.updates.install();
    if (!r.ok) enqueueSnackbar(r.error, { variant: "info" });
  };
}

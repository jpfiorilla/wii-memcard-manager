/** The playlists, which one is active, and what it puts on the card. Kept in sync with the main process. */
import { useCallback, useEffect, useRef, useState } from "react";
import { useSnackbar } from "notistack";
import type { CardRecording, CustomPlaylist, PlaylistView } from "@/vite-env";

const FOLDER_REFRESH_DEBOUNCE_MS = 1000;

export function usePlaylists() {
  const { enqueueSnackbar } = useSnackbar();
  const [view, setView] = useState<PlaylistView | null>(null);
  /** Deleted since the window opened, oldest first. */
  const [deleted, setDeleted] = useState<{ path: string; name: string }[]>([]);
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const v = await window.memcard.getPlaylistView();
      if (mine === seq.current) setView(v);
    } catch (e) {
      enqueueSnackbar(`Could not read the scenarios folder: ${e instanceof Error ? e.message : String(e)}`, {
        variant: "error",
      });
    }
  }, [enqueueSnackbar]);

  useEffect(() => {
    void refresh();
    const offChanged = window.memcard.onPlaylistsChanged(() => void refresh());
    let t: ReturnType<typeof setTimeout> | null = null;
    const offFolder = window.memcard.onFolderChanged(() => {
      if (t) clearTimeout(t);
      t = setTimeout(() => void refresh(), FOLDER_REFRESH_DEBOUNCE_MS);
    });
    return () => {
      offChanged();
      offFolder();
      if (t) clearTimeout(t);
    };
  }, [refresh]);

  const select = useCallback(async (id: string) => {
    setView((v) => (v ? { ...v, active: id } : v));
    await window.memcard.setActivePlaylist(id);
  }, []);

  const save = useCallback(
    async (p: Omit<CustomPlaylist, "id"> & { id?: string }) => {
      const r = await window.memcard.savePlaylist(p);
      if (!r.ok) {
        enqueueSnackbar(r.error, { variant: "error" });
        return null;
      }
      return r.playlist;
    },
    [enqueueSnackbar],
  );

  /** Puts a scenario in a hand-picked playlist or takes it out. */
  const setInPlaylist = useCallback(
    async (id: string, recording: CardRecording, isIn: boolean) => {
      const r = await window.memcard.setInPlaylist(id, recording.id, isIn);
      if (!r.ok) enqueueSnackbar(r.error, { variant: "error" });
    },
    [enqueueSnackbar],
  );

  const remove = useCallback(async (id: string) => {
    await window.memcard.deletePlaylist(id);
  }, []);

  /** Deletes a recording (to the Trash); it drops off the card right away and the next one moves up. */
  const trash = useCallback(
    async (filePath: string, name: string) => {
      setView((v) => (v ? { ...v, card: v.card.filter((r) => r.path !== filePath) } : v));
      const r = await window.memcard.trashRecording(filePath);
      if (r.ok) setDeleted((d) => [...d, { path: filePath, name }]);
      else {
        enqueueSnackbar(`Could not delete ${name}: ${r.error}`, { variant: "error" });
        void refresh();
      }
    },
    [enqueueSnackbar, refresh],
  );

  /** Puts back the last deleted recording. Resolves to its path. */
  const undoTrash = useCallback(async () => {
    const last = deleted.at(-1);
    if (!last) return null;
    setDeleted((d) => d.filter((x) => x !== last));
    const r = await window.memcard.undoTrash(last.path);
    if (r.ok) return r.path;
    enqueueSnackbar(`Could not bring back ${last.name}: ${r.error}`, { variant: "error" });
    return null;
  }, [deleted, enqueueSnackbar]);

  /** Renames a recording here and in TM:CE's list. Resolves to its path, which follows the name. */
  const rename = useCallback(
    async (filePath: string, name: string) => {
      const patch = (change: Partial<CardRecording>) =>
        setView((v) => (v ? { ...v, card: v.card.map((r) => (r.path === filePath ? { ...r, ...change } : r)) } : v));
      patch({ name });
      const r = await window.memcard.renameRecording(filePath, name);
      if (r.ok) {
        patch({ name: r.name, path: r.path });
        return r.path;
      }
      enqueueSnackbar(`Could not rename it: ${r.error}`, { variant: "error" });
      void refresh();
      return null;
    },
    [enqueueSnackbar, refresh],
  );

  const setIncludeArchive = useCallback(async (includeArchive: boolean) => {
    setView((v) => (v ? { ...v, includeArchive } : v));
    await window.memcard.mergeUserSettings({ includeArchive });
  }, []);

  return { view, refresh, select, save, setInPlaylist, remove, trash, undoTrash, undoName: deleted.at(-1)?.name ?? null, rename, setIncludeArchive };
}

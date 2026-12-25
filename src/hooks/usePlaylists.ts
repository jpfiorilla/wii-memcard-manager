/** The playlists, which one is active, and what it puts on the card. Kept in sync with the main process. */
import { useCallback, useEffect, useRef, useState } from "react";
import { useSnackbar } from "notistack";
import type { CardRecording, CustomPlaylist, PlaylistView } from "@/vite-env";

const FOLDER_REFRESH_DEBOUNCE_MS = 1000;

export function usePlaylists() {
  const { enqueueSnackbar } = useSnackbar();
  const [view, setView] = useState<PlaylistView | null>(null);
  /** Deleted since the window opened, oldest first; what was deleted together comes back together. */
  const [deleted, setDeleted] = useState<{ path: string; name: string }[][]>([]);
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

  /** Puts scenarios in a hand-picked playlist or takes them out. */
  const setInPlaylist = useCallback(
    async (id: string, recordings: CardRecording[], isIn: boolean) => {
      const r = await window.memcard.setInPlaylist(id, recordings.map((r) => r.id), isIn);
      if (!r.ok) enqueueSnackbar(r.error, { variant: "error" });
    },
    [enqueueSnackbar],
  );

  const remove = useCallback(async (id: string) => {
    await window.memcard.deletePlaylist(id);
  }, []);

  /** Deletes recordings (to the Trash); they drop off the card right away and the next ones move up. */
  const trash = useCallback(
    async (recordings: CardRecording[]) => {
      const paths = recordings.map((r) => r.path);
      setView((v) => (v ? { ...v, card: v.card.filter((r) => !paths.includes(r.path)) } : v));
      const gone: { path: string; name: string }[] = [];
      for (const { path, name } of recordings) {
        const r = await window.memcard.trashRecording(path);
        if (r.ok) gone.push({ path, name });
        else enqueueSnackbar(`Could not delete ${name}: ${r.error}`, { variant: "error" });
      }
      if (gone.length) setDeleted((d) => [...d, gone]);
      if (gone.length < recordings.length) void refresh();
    },
    [enqueueSnackbar, refresh],
  );

  /** Puts back what was deleted last. Resolves to where it is now. */
  const undoTrash = useCallback(async () => {
    const last = deleted.at(-1);
    if (!last) return [];
    setDeleted((d) => d.filter((x) => x !== last));
    const paths: string[] = [];
    for (const { path, name } of last) {
      const r = await window.memcard.undoTrash(path);
      if (r.ok) paths.push(r.path);
      else enqueueSnackbar(`Could not bring back ${name}: ${r.error}`, { variant: "error" });
    }
    return paths;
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

  const last = deleted.at(-1);
  const undoName = !last ? null : last.length === 1 ? last[0].name : `${last.length} scenarios`;

  return { view, refresh, select, save, setInPlaylist, remove, trash, undoTrash, undoName, rename, setIncludeArchive };
}

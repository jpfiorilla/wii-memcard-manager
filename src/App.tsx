import { useState } from "react";
import { Box, Skeleton } from "@mui/material";
import { useSnackbar } from "notistack";
import { useAppSettings } from "@/hooks/useAppSettings";
import { usePlaylists } from "@/hooks/usePlaylists";
import { useClipper } from "@/hooks/useClipper";
import { useSavestateBatch } from "@/hooks/useSavestateBatch";
import { SavestatesFromReplaysDialog } from "@/components/playlists/SavestatesFromReplaysDialog";
import { useMemcardIpcListeners } from "@/hooks/memcard/useMemcardIpcListeners";
import { PipelineSettingsDialog } from "@/components/memcard/PipelineSettingsDialog";
import { AppHeader } from "@/components/playlists/AppHeader";
import { PlaylistBar } from "@/components/playlists/PlaylistBar";
import { CardScreen } from "@/components/playlists/CardScreen";
import { RecordingsFolderSection } from "@/components/memcard/RecordingsFolderSection";
import { Welcome } from "@/components/welcome/Welcome";
import { PlaylistDialog } from "@/components/playlists/PlaylistDialog";
import { useHotkeys } from "@/hotkeys";
import type { CustomPlaylist } from "@/components/playlists/types";

export default function App() {
  const { enqueueSnackbar } = useSnackbar();
  useMemcardIpcListeners(enqueueSnackbar);
  const settings = useAppSettings();
  const playlists = usePlaylists();
  const clipper = useClipper();
  const batch = useSavestateBatch();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fromReplaysOpen, setFromReplaysOpen] = useState(false);
  const [dialog, setDialog] = useState<{ open: boolean; editing: CustomPlaylist | null; first?: string[] }>({ open: false, editing: null });

  const view = playlists.view;
  // Undo delete lives on the main screen, so deleting the last scenario doesn't leave it.
  const isEmpty = view !== null && view.recordingCount + view.archiveCount === 0 && !playlists.undoName;
  useHotkeys({ settings: { down: () => setSettingsOpen(true) } });
  const openEdit = async (id: string) => {
    const s = await window.memcard.getUserSettings();
    const p = s.customPlaylists.find((c) => c.id === id);
    if (p) setDialog({ open: true, editing: p });
  };
  const pickFolder = async () => {
    await settings.pickGciFolder();
    await playlists.refresh();
  };

  return (
    <Box sx={{ height: "100vh", boxSizing: "border-box", overflow: "hidden", bgcolor: "background.default", px: "20px", pb: "20px", display: "flex", flexDirection: "column", fontSize: 14 }}>
      <AppHeader
        savestates={clipper.state && view?.folder ? clipper.state.savestates : null}
        onSavestatesChange={(on) => void clipper.setSavestates(on)}
        onOpenSettings={() => setSettingsOpen(true)}
        onFromReplays={() => setFromReplaysOpen(true)}
        batchLabel={batch?.running ? `Replays ${batch.processed}/${batch.games}` : null}
      />

      <SavestatesFromReplaysDialog open={fromReplaysOpen} onClose={() => setFromReplaysOpen(false)} progress={batch} />

      {settings.pipeline && (
        <PipelineSettingsDialog
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          pipeline={settings.pipeline}
          updatePipeline={settings.updatePipeline}
          recordingsFolder={
            view && (
              <RecordingsFolderSection
                view={view}
                onChangeFolder={() => void pickFolder()}
                onIncludeArchive={(v) => void playlists.setIncludeArchive(v)}
              />
            )
          }
        />
      )}

      {!settings.hydrated || !view ? (
        <Box sx={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr) 292px", gap: "24px", pt: "56px" }}>
          <Skeleton variant="rounded" height="100%" />
          <Skeleton variant="rounded" height="100%" />
        </Box>
      ) : !view.folder ? (
        <Welcome step="folder" clipper={clipper.state} onChooseFolder={() => void pickFolder()} />
      ) : isEmpty ? (
        <Welcome
          step="first scenario"
          clipper={clipper.state}
          onFromReplays={() => setFromReplaysOpen(true)}
          onAutoImproover={() => void clipper.setSavestates(true)}
        />
      ) : (
        <>
          <PlaylistBar
            view={view}
            onSelect={(id) => void playlists.select(id)}
            onNew={() => setDialog({ open: true, editing: null })}
            onEdit={(id) => void openEdit(id)}
          />
          <CardScreen
            view={view}
            undoName={playlists.undoName}
            onRename={playlists.rename}
            onUndo={playlists.undoTrash}
            onDelete={(recordings) => void playlists.trash(recordings)}
            onSetInPlaylist={(id, recordings, isIn) => void playlists.setInPlaylist(id, recordings, isIn)}
            onSetOpponentTag={(recordings, tag) => window.memcard.setOpponentTag(recordings.map((r) => r.id), tag)}
            onNewPlaylist={(recordings) => setDialog({ open: true, editing: null, first: recordings.map((r) => r.id) })}
          />
        </>
      )}

      {view && (
        <PlaylistDialog
          open={dialog.open}
          editing={dialog.editing}
          first={dialog.first}
          view={view}
          onClose={() => setDialog((d) => ({ ...d, open: false }))}
          onSave={async (p) => {
            const saved = await playlists.save(p);
            // Starting one from scenarios doesn't change what's on the card.
            if (saved && !p.id && !dialog.first) await playlists.select(saved.id);
            return Boolean(saved);
          }}
          onDelete={playlists.remove}
        />
      )}
    </Box>
  );
}

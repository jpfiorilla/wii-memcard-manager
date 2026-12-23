import { Switch } from "@mui/material";
import { FolderRow } from "@/components/controls/FolderRow";
import { SettingRow } from "@/components/controls/SettingRow";
import type { PlaylistView } from "@/vite-env";

type RecordingsFolderSectionProps = {
  view: PlaylistView;
  onChangeFolder: () => void;
  onIncludeArchive: (include: boolean) => void;
};

/** Where savestates come from, and whether playlists reach into its archive. */
export function RecordingsFolderSection({ view, onChangeFolder, onIncludeArchive }: RecordingsFolderSectionProps) {
  if (!view.folder) return null;
  return (
    <>
      <FolderRow path={view.folder} detail={`${view.recordingCount} savestates`} changeLabel="Change folder" onChange={onChangeFolder} />
      <SettingRow label={`Include archive${view.archiveCount ? ` (${view.archiveCount})` : ""}`} about="Playlists also use the savestates in the folder's archive.">
        <Switch checked={view.includeArchive} onChange={(_, v) => onIncludeArchive(v)} />
      </SettingRow>
    </>
  );
}

import { Box, Button, Switch, Tooltip, Typography } from "@mui/material";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import type { PlaylistView } from "@/vite-env";

const lastSegment = (p: string) => p.split(/[/\\]/).filter(Boolean).pop() ?? p;

type RecordingsFolderSectionProps = {
  view: PlaylistView;
  onChangeFolder: () => void;
  onIncludeArchive: (include: boolean) => void;
};

/** Where recordings come from, and whether playlists reach into its archive. */
export function RecordingsFolderSection({ view, onChangeFolder, onIncludeArchive }: RecordingsFolderSectionProps) {
  if (!view.folder) return null;
  return (
    <>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        <FolderOutlinedIcon sx={{ color: "text.secondary" }} />
        <Tooltip title={view.folder} placement="top-start">
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap>{lastSegment(view.folder)}</Typography>
            <Typography variant="body2" color="text.secondary">
              {view.recordingCount} recordings
            </Typography>
          </Box>
        </Tooltip>
        <Button variant="outlined" onClick={onChangeFolder} data-track="Change folder">
          Change folder
        </Button>
      </Box>
      <Tooltip title="Playlists also use the recordings in the folder's archive." placement="right">
        <Box component="label" sx={{ display: "flex", alignItems: "center", gap: 1.5, cursor: "pointer" }}>
          <Switch size="small" checked={view.includeArchive} onChange={(_, v) => onIncludeArchive(v)} />
          <Typography variant="body1">Include archive{view.archiveCount ? ` (${view.archiveCount})` : ""}</Typography>
        </Box>
      </Tooltip>
    </>
  );
}

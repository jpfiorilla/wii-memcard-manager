import { Box, Divider, ListSubheader, Menu, MenuItem } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CheckIcon from "@mui/icons-material/Check";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import { Keycaps } from "@/components/controls/Tip";
import type { CardRecording, PlaylistSummary } from "@/vite-env";

export type MenuTarget = {
  recording: CardRecording;
  x: number;
  y: number;
};

type RecordingMenuProps = {
  /** What was right-clicked and where, or null when closed. */
  target: MenuTarget | null;
  playlists: PlaylistSummary[];
  onClose: () => void;
  onDelete: (recording: CardRecording) => void;
  onSetInPlaylist: (id: string, recording: CardRecording, isIn: boolean) => void;
  onNewPlaylist: (recording: CardRecording) => void;
  onWho: (recording: CardRecording) => void;
};

const icon = { width: 20, display: "grid", placeItems: "center", flex: "none" };

/** Everything you can do to one scenario. */
export function RecordingMenu({ target, playlists, onClose, onDelete, onSetInPlaylist, onNewPlaylist, onWho }: RecordingMenuProps) {
  if (!target) return null;
  const { recording } = target;
  const pick = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <Menu
      open
      onClose={onClose}
      anchorReference="anchorPosition"
      anchorPosition={{ left: target.x, top: target.y }}
      transitionDuration={0}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
      slotProps={{ paper: { sx: { minWidth: 200, maxWidth: 300 } }, list: { "aria-label": recording.name } }}
    >
      <ListSubheader sx={{ bgcolor: "transparent", color: "text.secondary", fontSize: 12, lineHeight: "28px", px: "12px" }}>Add to playlist</ListSubheader>
      {playlists
        .filter((p) => p.scenarios)
        .map((p) => {
          const isIn = p.scenarios!.includes(recording.id);
          return (
            <MenuItem
              key={p.id}
              role="menuitemcheckbox"
              aria-checked={isIn}
              data-track={isIn ? "Remove from playlist" : "Add to existing playlist"}
              onClick={pick(() => onSetInPlaylist(p.id, recording, !isIn))}
            >
              <Box component="span" sx={icon}>
                {isIn && <CheckIcon sx={{ fontSize: 20, color: "primary.light" }} />}
              </Box>
              <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                {p.name}
              </Box>
            </MenuItem>
          );
        })}
      <MenuItem data-track="Add to new playlist" onClick={pick(() => onNewPlaylist(recording))}>
        <Box component="span" sx={icon}>
          <AddIcon sx={{ fontSize: 20 }} />
        </Box>
        New playlist…
      </MenuItem>
      <Divider />
      <MenuItem data-track="Who is this" onClick={pick(() => onWho(recording))}>
        <PersonOutlineIcon sx={{ fontSize: 20 }} />
        Who is this?
        <Box component="span" sx={{ ml: "auto", pl: "24px", color: "text.secondary", overflow: "hidden", textOverflow: "ellipsis" }}>
          {recording.against?.tag}
        </Box>
      </MenuItem>
      <MenuItem data-track="Right-click menu > Delete" data-track-detail={recording.name} onClick={pick(() => onDelete(recording))}>
        <DeleteOutlineIcon sx={{ fontSize: 20 }} />
        Delete
        <Box component="span" sx={{ ml: "auto", pl: "24px", display: "flex" }}>
          <Keycaps hotkeys={["delete"]} />
        </Box>
      </MenuItem>
    </Menu>
  );
}

import { Menu, MenuItem } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import type { CardRecording } from "@/vite-env";
import { MENU_PAPER } from "./styles";

export type MenuTarget = { recording: CardRecording; x: number; y: number };

type RecordingMenuProps = {
  /** What was right-clicked and where, or null when closed. */
  target: MenuTarget | null;
  onClose: () => void;
  onDelete: (recording: CardRecording) => void;
};

/** Right-click menu for one savestate. */
export function RecordingMenu({ target, onClose, onDelete }: RecordingMenuProps) {
  if (!target) return null;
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
      slotProps={{ paper: { sx: { ...MENU_PAPER, minWidth: 140 } }, list: { "aria-label": target.recording.name } }}
    >
      <MenuItem
        data-track="Right-click menu > Delete"
        data-track-detail={target.recording.name}
        onClick={() => {
          onClose();
          onDelete(target.recording);
        }}
        sx={{ fontSize: 14, minHeight: 38, gap: "8px" }}
      >
        <DeleteOutlineIcon sx={{ fontSize: 20 }} />
        Delete
      </MenuItem>
    </Menu>
  );
}

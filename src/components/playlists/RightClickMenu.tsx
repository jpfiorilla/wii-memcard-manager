import type { ReactNode } from "react";
import { Menu } from "@mui/material";

type RightClickMenuProps = { at: { x: number; y: number }; label: string; width: { minWidth: number; maxWidth?: number }; onClose: () => void; children: ReactNode };

/** A menu where you right-clicked. Right-clicking again closes it. */
export function RightClickMenu({ at, label, width, onClose, children }: RightClickMenuProps) {
  return (
    <Menu
      open
      onClose={onClose}
      anchorReference="anchorPosition"
      anchorPosition={{ left: at.x, top: at.y }}
      transitionDuration={0}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
      slotProps={{ paper: { sx: width }, list: { "aria-label": label } }}
    >
      {children}
    </Menu>
  );
}

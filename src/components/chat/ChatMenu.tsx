import { useRef, useState } from "react";
import { ButtonBase, Divider, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip } from "@mui/material";
import CheckIcon from "@mui/icons-material/CheckRounded";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import type { ChatLevel } from "@/vite-env";
import { FOCUS, HOVER, QUIET, SIZE } from "@/theme/tokens";

const LEVELS: { level: ChatLevel; label: string; about: string }[] = [
  { level: "clip", label: "This clip", about: "Only the clip in the player, and this chat. It doesn't remember anything for other chats." },
  { level: "notes", label: "This clip and your notes", about: "It also reads your notes, and adds what you tell it about your play." },
  { level: "all", label: "All your scenarios", about: "It can also look at your other clips when a question needs them, and note what it sees in more than one." },
];

type ChatMenuProps = {
  level: ChatLevel;
  hasTurns: boolean;
  onLevel: (level: ChatLevel) => void;
  onNotes: () => void;
  onClear: () => void;
  onRemoveKey: () => void;
};

/** What Claude can look at, always in sight under the box, and the rest of the chat's settings. */
export function ChatMenu({ level, hasTurns, onLevel, onNotes, onClear, onRemoveKey }: ChatMenuProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const pick = (does: () => void) => () => {
    setIsOpen(false);
    does();
  };
  return (
    <>
      <Tooltip describeChild title={isOpen ? "" : "What Claude can look at"} placement="top-start">
        <ButtonBase
          ref={ref}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          data-track="Chat: settings"
          onClick={() => setIsOpen(true)}
          sx={{ alignSelf: "flex-start", height: 28, ml: "-6px", mb: "-4px", px: "6px", gap: "6px", borderRadius: "6px", fontSize: SIZE.small, color: QUIET, "&:hover": { bgcolor: HOVER }, ...FOCUS }}
        >
          <VisibilityOutlinedIcon sx={{ fontSize: 16 }} />
          {LEVELS.find((l) => l.level === level)!.label}
          <ExpandMoreIcon sx={{ fontSize: 16, ml: "-2px" }} />
        </ButtonBase>
      </Tooltip>
      <Menu anchorEl={ref.current} open={isOpen} onClose={() => setIsOpen(false)} anchorOrigin={{ vertical: "top", horizontal: "left" }} transformOrigin={{ vertical: "bottom", horizontal: "left" }}>
        {LEVELS.map((l) => (
          <Tooltip key={l.level} describeChild placement="left" title={l.about}>
            <MenuItem role="menuitemradio" aria-checked={l.level === level} data-track={`Chat: look at ${l.level}`} onClick={pick(() => onLevel(l.level))}>
              <ListItemIcon>{l.level === level && <CheckIcon fontSize="small" />}</ListItemIcon>
              <ListItemText>{l.label}</ListItemText>
            </MenuItem>
          </Tooltip>
        ))}
        <Divider />
        <MenuItem data-track="Chat: open notes" onClick={pick(onNotes)}>
          <ListItemIcon />
          <ListItemText>Your notes…</ListItemText>
        </MenuItem>
        {hasTurns && (
          <MenuItem data-track="Chat: clear" onClick={pick(onClear)}>
            <ListItemIcon />
          <ListItemText>Clear this chat</ListItemText>
          </MenuItem>
        )}
        <MenuItem data-track="Chat: remove API key" onClick={pick(onRemoveKey)}>
          <ListItemIcon />
          <ListItemText>Remove API key</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}

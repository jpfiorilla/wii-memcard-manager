import { useRef, useState } from "react";
import { ButtonBase, Divider, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip } from "@mui/material";
import type { SvgIconComponent } from "@mui/icons-material";
import CheckIcon from "@mui/icons-material/CheckRounded";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ChatBubbleIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import ClearChatIcon from "@mui/icons-material/DeleteSweepOutlined";
import ChangesIcon from "@mui/icons-material/EditOutlined";
import NotesListIcon from "@mui/icons-material/FormatListBulletedRounded";
import ScenariosIcon from "@mui/icons-material/GridViewRounded";
import KeyOffIcon from "@mui/icons-material/KeyOffOutlined";
import KeyIcon from "@mui/icons-material/KeyOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNewRounded";
import ClipIcon from "@mui/icons-material/SmartDisplayOutlined";
import NotesIcon from "@mui/icons-material/StickyNote2Outlined";
import type { ChatLevel, ChatSettings } from "@/vite-env";
import { FOCUS, HOVER, PINK_TEXT, QUIET, SIZE } from "@/theme/tokens";

const PLACES: { place: ChatSettings["answers"]; Icon: SvgIconComponent; label: string; about: string }[] = [
  { place: "plan", Icon: ChatBubbleIcon, label: "Answer here on your plan", about: "Uses the Claude Code on this computer. Counts toward the limits of your Claude plan." },
  { place: "app", Icon: OpenInNewIcon, label: "Answer in the Claude app", about: "Uses your Claude plan. Your question opens there, and you press send." },
  { place: "key", Icon: KeyIcon, label: "Answer here with an API key", about: "You pay Anthropic for each question, apart from any Claude plan." },
];

const LEVELS: { level: ChatLevel; Icon: SvgIconComponent; label: string; about: string }[] = [
  { level: "clip", Icon: ClipIcon, label: "This clip", about: "Only the clip in the player, and this chat. It doesn't remember anything for other chats." },
  { level: "notes", Icon: NotesIcon, label: "This clip and your notes", about: "It also reads your notes, and adds what you tell it about your play." },
  { level: "all", Icon: ScenariosIcon, label: "All your scenarios", about: "It can also look at your other clips when a question needs them, and note what it sees in more than one." },
];

const ALLOWED: { setting: "appCanUseNotes" | "appCanChange"; Icon: SvgIconComponent; label: string; about: string }[] = [
  { setting: "appCanUseNotes", Icon: NotesIcon, label: "Use your notes", about: "The Claude app can read your notes and add what you tell it about your play." },
  { setting: "appCanChange", Icon: ChangesIcon, label: "Make changes", about: "The Claude app can rename and delete scenarios, make playlists, and pick what goes on the card. With this off, it can only look." },
];

type ChatMenuProps = {
  settings: ChatSettings;
  hasTurns: boolean;
  hasKey: boolean;
  onChange: (change: Partial<ChatSettings>) => void;
  onNotes: () => void;
  onClear: () => void;
  onRemoveKey: () => void;
};

/** Where answers come from and what Claude can look at, always in sight under the box. */
export function ChatMenu({ settings, hasTurns, hasKey, onChange, onNotes, onClear, onRemoveKey }: ChatMenuProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const isApp = settings.answers === "app";
  const { Icon: ShownIcon, label: shown } = isApp ? { Icon: OpenInNewIcon, label: "Claude app" } : LEVELS.find((l) => l.level === settings.level)!;
  const pick = (does: () => void) => () => {
    setIsOpen(false);
    does();
  };
  const choice = (key: string, role: string, isOn: boolean, Icon: SvgIconComponent, label: string, about: string, does: () => void) => (
    <Tooltip key={key} describeChild placement="left" title={about}>
      <MenuItem role={role} aria-checked={isOn} data-track={`Chat: ${key}`} onClick={pick(does)}>
        <ListItemIcon>
          <Icon fontSize="small" />
        </ListItemIcon>
        <ListItemText>{label}</ListItemText>
        <CheckIcon fontSize="small" sx={{ ml: "24px", color: PINK_TEXT, visibility: isOn ? "visible" : "hidden" }} />
      </MenuItem>
    </Tooltip>
  );
  const plain = (Icon: SvgIconComponent, label: string, does: () => void) => (
    <MenuItem data-track={`Chat: ${label}`} onClick={pick(does)}>
      <ListItemIcon>
        <Icon fontSize="small" />
      </ListItemIcon>
      <ListItemText>{label}</ListItemText>
    </MenuItem>
  );
  return (
    <>
      <Tooltip describeChild title={isOpen ? "" : isApp ? "Where answers come from" : "What Claude can look at"} placement="top-start">
        <ButtonBase
          ref={ref}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          data-track="Chat: settings"
          onClick={() => setIsOpen(true)}
          sx={{ alignSelf: "flex-start", height: 28, ml: "-6px", mb: "-4px", px: "6px", gap: "6px", borderRadius: "6px", fontSize: SIZE.aside, color: QUIET, "&:hover": { bgcolor: HOVER }, ...FOCUS }}
        >
          <ShownIcon sx={{ fontSize: 16 }} />
          {shown}
          <ExpandMoreIcon sx={{ fontSize: 16, ml: "-2px" }} />
        </ButtonBase>
      </Tooltip>
      <Menu anchorEl={ref.current} open={isOpen} onClose={() => setIsOpen(false)} anchorOrigin={{ vertical: "top", horizontal: "left" }} transformOrigin={{ vertical: "bottom", horizontal: "left" }}>
        {PLACES.filter((p) => p.place !== "plan" || settings.canUsePlan).map((p) => choice(`answer in ${p.place}`, "menuitemradio", p.place === settings.answers, p.Icon, p.label, p.about, () => onChange({ answers: p.place })))}
        <Divider />
        {isApp
          ? ALLOWED.map((a) => choice(a.setting, "menuitemcheckbox", settings[a.setting], a.Icon, a.label, a.about, () => onChange({ [a.setting]: !settings[a.setting] })))
          : LEVELS.map((l) => choice(`look at ${l.level}`, "menuitemradio", l.level === settings.level, l.Icon, l.label, l.about, () => onChange({ level: l.level })))}
        <Divider />
        {plain(NotesListIcon, "Your notes…", onNotes)}
        {hasTurns && plain(ClearChatIcon, "Clear this chat", onClear)}
        {hasKey && plain(KeyOffIcon, "Remove API key", onRemoveKey)}
      </Menu>
    </>
  );
}

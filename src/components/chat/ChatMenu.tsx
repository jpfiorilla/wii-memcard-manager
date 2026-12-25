import { useRef, useState } from "react";
import { ButtonBase, Divider, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip } from "@mui/material";
import CheckIcon from "@mui/icons-material/CheckRounded";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import type { ChatLevel, ChatSettings } from "@/vite-env";
import { FOCUS, HOVER, QUIET, SIZE } from "@/theme/tokens";

const PLACES: { place: ChatSettings["answers"]; label: string; about: string }[] = [
  { place: "plan", label: "Answer here on your plan", about: "Uses the Claude Code on this computer. Counts toward the limits of your Claude plan." },
  { place: "app", label: "Answer in the Claude app", about: "Uses your Claude plan. Your question opens there, and you press send." },
  { place: "key", label: "Answer here with an API key", about: "You pay Anthropic for each question, apart from any Claude plan." },
];

const LEVELS: { level: ChatLevel; label: string; about: string }[] = [
  { level: "clip", label: "This clip", about: "Only the clip in the player, and this chat. It doesn't remember anything for other chats." },
  { level: "notes", label: "This clip and your notes", about: "It also reads your notes, and adds what you tell it about your play." },
  { level: "all", label: "All your scenarios", about: "It can also look at your other clips when a question needs them, and note what it sees in more than one." },
];

const ALLOWED: { setting: "appCanUseNotes" | "appCanChange"; label: string; about: string }[] = [
  { setting: "appCanUseNotes", label: "Use your notes", about: "The Claude app can read your notes and add what you tell it about your play." },
  { setting: "appCanChange", label: "Make changes", about: "The Claude app can rename and delete scenarios, make playlists, and pick what goes on the card. With this off, it can only look." },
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
  const pick = (does: () => void) => () => {
    setIsOpen(false);
    does();
  };
  const choice = (key: string, role: string, isOn: boolean, label: string, about: string, does: () => void) => (
    <Tooltip key={key} describeChild placement="left" title={about}>
      <MenuItem role={role} aria-checked={isOn} data-track={`Chat: ${key}`} onClick={pick(does)}>
        <ListItemIcon>{isOn && <CheckIcon fontSize="small" />}</ListItemIcon>
        <ListItemText>{label}</ListItemText>
      </MenuItem>
    </Tooltip>
  );
  const plain = (label: string, does: () => void) => (
    <MenuItem data-track={`Chat: ${label}`} onClick={pick(does)}>
      <ListItemIcon />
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
          sx={{ alignSelf: "flex-start", height: 28, ml: "-6px", mb: "-4px", px: "6px", gap: "6px", borderRadius: "6px", fontSize: SIZE.small, color: QUIET, "&:hover": { bgcolor: HOVER }, ...FOCUS }}
        >
          {isApp ? <OpenInNewIcon sx={{ fontSize: 16 }} /> : <VisibilityOutlinedIcon sx={{ fontSize: 16 }} />}
          {isApp ? "Claude app" : LEVELS.find((l) => l.level === settings.level)!.label}
          <ExpandMoreIcon sx={{ fontSize: 16, ml: "-2px" }} />
        </ButtonBase>
      </Tooltip>
      <Menu anchorEl={ref.current} open={isOpen} onClose={() => setIsOpen(false)} anchorOrigin={{ vertical: "top", horizontal: "left" }} transformOrigin={{ vertical: "bottom", horizontal: "left" }}>
        {PLACES.filter((p) => p.place !== "plan" || settings.canUsePlan).map((p) => choice(`answer in ${p.place}`, "menuitemradio", p.place === settings.answers, p.label, p.about, () => onChange({ answers: p.place })))}
        <Divider />
        {isApp
          ? ALLOWED.map((a) => choice(a.setting, "menuitemcheckbox", settings[a.setting], a.label, a.about, () => onChange({ [a.setting]: !settings[a.setting] })))
          : LEVELS.map((l) => choice(`look at ${l.level}`, "menuitemradio", l.level === settings.level, l.label, l.about, () => onChange({ level: l.level })))}
        <Divider />
        {plain("Your notes…", onNotes)}
        {hasTurns && plain("Clear this chat", onClear)}
        {hasKey && plain("Remove API key", onRemoveKey)}
      </Menu>
    </>
  );
}

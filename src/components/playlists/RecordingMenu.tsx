import { useEffect, useState } from "react";
import { Box, Divider, ListSubheader, Menu, MenuItem, Tooltip } from "@mui/material";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import AddIcon from "@mui/icons-material/Add";
import CheckIcon from "@mui/icons-material/Check";
import RemoveIcon from "@mui/icons-material/Remove";
import SdCardOutlinedIcon from "@mui/icons-material/SdCardOutlined";
import ContentCutIcon from "@mui/icons-material/ContentCut";
import MovieOutlinedIcon from "@mui/icons-material/MovieOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import UndoIcon from "@mui/icons-material/Undo";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import { Whistle } from "@/components/lessons/Whistle";
import { Keycaps } from "@/components/controls/Tip";
import { partLabel, type Part } from "@/components/preview/part";
import { convertLabel, type ConvertTo } from "@/hooks/useConvert";
import type { CardRecording, PlaylistSummary } from "@/vite-env";

export type MenuTarget = {
  recordings: CardRecording[];
  x: number;
  y: number;
};

type RecordingMenuProps = {
  /** What was right-clicked and where, or null when closed. */
  target: MenuTarget | null;
  /** Null for clips, which don't go on the card. */
  playlists: PlaylistSummary[] | null;
  onClose: () => void;
  onDelete: (recordings: CardRecording[]) => void;
  /** For what's in the Trash. */
  onPutBack: (recordings: CardRecording[]) => void;
  onSetInPlaylist: (id: string, recordings: CardRecording[], isIn: boolean) => void;
  onNewPlaylist: (recordings: CardRecording[]) => void;
  onWho: (recordings: CardRecording[]) => void;
  /** For clips. */
  onTrim: (recording: CardRecording) => void;
  /** Makes scenarios of missed punishes. */
  onToCard: (recordings: CardRecording[]) => void;
  /** To the opposite tab. */
  onConvert: (recordings: CardRecording[], to: ConvertTo) => void;
  onExport: (recording: CardRecording) => void;
  /** Brings scenarios to a lesson that hasn't happened yet. */
  onLesson: (recordings: CardRecording[]) => void;
  /** What part of a scenario would be exported, or null for all of it. */
  partOf: (recording: CardRecording) => Part | null;
};

const icon = { width: 20, display: "grid", placeItems: "center", flex: "none" };

/** Greyed out when none of them can be, with why. */
function ConvertItem({ recordings, to, onConvert }: { recordings: CardRecording[]; to: ConvertTo; onConvert: () => void }) {
  const [whyNot, setWhyNot] = useState<string | null>(null);
  useEffect(() => {
    let isCurrent = true;
    void window.clips.whyNotConvert(recordings.map((r) => r.path)).then((whys) => isCurrent && setWhyNot(whys.every(Boolean) ? whys[0] : null));
    return () => {
      isCurrent = false;
    };
  }, [recordings]);
  return (
    <Tooltip describeChild placement="right" title={whyNot ?? ""}>
      <span>
        <MenuItem disabled={whyNot !== null} data-track={`Right-click menu > Convert to ${to}`} onClick={onConvert}>
          {to === "clips" ? <MovieOutlinedIcon sx={{ fontSize: 20 }} /> : <SdCardOutlinedIcon sx={{ fontSize: 20 }} />}
          {convertLabel(recordings.length, to)}
          <Box component="span" sx={{ ml: "auto", pl: "24px", display: "flex" }}>
            <Keycaps hotkeys={["convert"]} />
          </Box>
        </MenuItem>
      </span>
    </Tooltip>
  );
}

/** Everything you can do to the selected scenarios or clips. */
export function RecordingMenu({ target, playlists, onClose, onDelete, onPutBack, onSetInPlaylist, onNewPlaylist, onWho, onTrim, onToCard, onConvert, onExport, onLesson, partOf }: RecordingMenuProps) {
  if (!target) return null;
  const { recordings } = target;
  const isTrash = Boolean(recordings[0].trashed);
  const part = partOf(recordings[0]);
  const many = recordings.length > 1 ? recordings.length : null;
  const tags = new Set(recordings.map((r) => r.against?.tag));
  const to = playlists ? "clips" : "scenarios";
  const pick = (action: () => void) => () => {
    onClose();
    action();
  };
  const forScenarios = playlists && [
    <ListSubheader key="to" sx={{ bgcolor: "transparent", color: "text.secondary", fontSize: 12, lineHeight: "28px", px: "12px" }}>Add {many && `${many} `}to playlist</ListSubheader>,
    ...playlists
      .filter((p) => p.scenarios)
      .map((p) => {
        const count = recordings.filter((r) => p.scenarios!.includes(r.id)).length;
        const isIn = count === recordings.length;
        return (
          <MenuItem
            key={p.id}
            role="menuitemcheckbox"
            aria-checked={!isIn && count ? "mixed" : isIn}
            data-track={isIn ? "Remove from playlist" : "Add to existing playlist"}
            onClick={pick(() => onSetInPlaylist(p.id, recordings, !isIn))}
          >
            <Box component="span" sx={icon}>
              {isIn && <CheckIcon sx={{ fontSize: 20, color: "primary.light" }} />}
              {!isIn && count > 0 && <RemoveIcon sx={{ fontSize: 20, color: "primary.light" }} />}
            </Box>
            <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
              {p.name}
            </Box>
          </MenuItem>
        );
      }),
    <MenuItem key="new" data-track="Add to new playlist" onClick={pick(() => onNewPlaylist(recordings))}>
      <Box component="span" sx={icon}>
        <AddIcon sx={{ fontSize: 20 }} />
      </Box>
      New playlist…
    </MenuItem>,
    <Divider key="line" />,
    <MenuItem key="who" data-track="Who is this" onClick={pick(() => onWho(recordings))}>
      <PersonOutlineIcon sx={{ fontSize: 20 }} />
      Who is this?
      <Box component="span" sx={{ ml: "auto", pl: "24px", color: "text.secondary", overflow: "hidden", textOverflow: "ellipsis" }}>
        {tags.size === 1 && recordings[0].against?.tag}
      </Box>
    </MenuItem>,
  ];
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
      slotProps={{ paper: { sx: { minWidth: 200, maxWidth: 320 } }, list: { "aria-label": many ? `${many} ${playlists ? "scenarios" : "clips"}` : recordings[0].name } }}
    >
      {isTrash && (
        <MenuItem data-track="Right-click menu > Restore" onClick={pick(() => onPutBack(recordings))}>
          <UndoIcon sx={{ fontSize: 20 }} />
          Restore {many}
          <Box component="span" sx={{ ml: "auto", pl: "24px", display: "flex" }}>
            <Keycaps hotkeys={["putBack"]} />
          </Box>
        </MenuItem>
      )}
      {!isTrash && forScenarios}
      {!isTrash && recordings.every((r) => r.punish) && (
        <MenuItem data-track="Right-click menu > Put on card" onClick={pick(() => onToCard(recordings))}>
          <SdCardOutlinedIcon sx={{ fontSize: 20 }} />
          Put {many ? `${many} ` : ""}on the card
        </MenuItem>
      )}
      {!isTrash && !many && !playlists && (
        <MenuItem data-track="Right-click menu > Trim" onClick={pick(() => onTrim(recordings[0]))}>
          <ContentCutIcon sx={{ fontSize: 20 }} />
          Trim
          <Box component="span" sx={{ ml: "auto", pl: "24px", display: "flex" }}>
            <Keycaps hotkeys={["trim"]} />
          </Box>
        </MenuItem>
      )}
      {!many && (
        <MenuItem data-track="Right-click menu > Export MP4" onClick={pick(() => onExport(recordings[0]))}>
          <FileUploadOutlinedIcon sx={{ fontSize: 20 }} />
          Export {part ? `${partLabel(part)} as MP4` : "MP4"}
          <Box component="span" sx={{ ml: "auto", pl: "24px", display: "flex" }}>
            <Keycaps hotkeys={["exportVideo"]} />
          </Box>
        </MenuItem>
      )}
      {!isTrash && !recordings.some((r) => r.punish) && <ConvertItem recordings={recordings} to={to} onConvert={pick(() => onConvert(recordings, to))} />}
      {!isTrash && playlists && (
        <Tooltip describeChild placement="right" title="Keeps them together for your coach. Add the transcript after, and what they said goes with each one.">
          <MenuItem data-track="Right-click menu > Take to a lesson" onClick={pick(() => onLesson(recordings))}>
            <Whistle size={20} />
            Take {many ? `${many} ` : ""}to a lesson
          </MenuItem>
        </Tooltip>
      )}
      <MenuItem data-track="Right-click menu > Delete" data-track-detail={many ? `${many} scenarios` : recordings[0].name} onClick={pick(() => onDelete(recordings))}>
        <DeleteOutlineIcon sx={{ fontSize: 20 }} />
        Delete {many} {isTrash && "forever"}
        <Box component="span" sx={{ ml: "auto", pl: "24px", display: "flex" }}>
          <Keycaps hotkeys={["delete"]} />
        </Box>
      </MenuItem>
    </Menu>
  );
}

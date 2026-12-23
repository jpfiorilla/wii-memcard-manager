import { useState } from "react";
import { Box, ButtonBase, Tooltip, Typography } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import { PreviewBox } from "@/components/preview/PreviewBox";
import type { CardRecording } from "@/vite-env";
import { FIELD, FOCUS, LINE, QUIET_HOVER, STAGE } from "./styles";

/** Same limits as TM:CE's own keyboard (electron/main/gcmemcard/tmceExportHeader.ts). */
const NAME_MAX = 31;
const UNTYPABLE = /[^A-Za-z0-9 \-,.!%^()]/g;

const button = { height: 44, borderRadius: "9px", border: `1px solid ${LINE}`, "&:hover": { bgcolor: QUIET_HOVER }, "&.Mui-disabled": { opacity: 0.4 }, ...FOCUS };

function NameField({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const next = draft?.trim();
    setDraft(null);
    if (next && next !== name) onRename(next);
  };
  return (
    <Tooltip describeChild title={draft === null ? "The name in TM:CE's list. Rename it here and it changes there." : ""}>
      <Box sx={{ flex: 1, minWidth: 0, position: "relative", display: "flex", alignItems: "center" }}>
        <Box
          component="input"
          aria-label="Name"
          value={draft ?? name}
          maxLength={NAME_MAX}
          spellCheck={false}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft(e.target.value.replace(UNTYPABLE, ""))}
          onBlur={commit}
          onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
            if (e.key === "Escape") setDraft(null);
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          sx={{
            width: "100%",
            height: 44,
            boxSizing: "border-box",
            pl: "12px",
            pr: "40px",
            border: `1px solid ${LINE}`,
            borderRadius: "9px",
            bgcolor: FIELD,
            color: "text.primary",
            font: "700 23px 'DM Sans', sans-serif",
            textOverflow: "ellipsis",
            ...FOCUS,
          }}
        />
        <EditOutlinedIcon sx={{ position: "absolute", right: 12, fontSize: 18, color: "text.secondary", pointerEvents: "none" }} />
      </Box>
    </Tooltip>
  );
}

type PlayerProps = {
  recording: CardRecording | null;
  /** Something is previewing on top of it: hold still and step back. */
  isCovered: boolean;
  /** Name of the last deleted one that can still be brought back. */
  undoName: string | null;
  onMenu: (recording: CardRecording, e: React.MouseEvent) => void;
  onMove: (by: 1 | -1) => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onUndo: () => void;
};

/** The picked savestate, big, with everything you do to one right under it. */
export function Player({ recording, isCovered, undoName, onMenu, onMove, onRename, onDelete, onUndo }: PlayerProps) {
  return (
    <Box component="section" aria-label="Savestate" data-track-area="Player" sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "12px" }}>
      <Box
        role="group"
        onContextMenu={(e) => recording && onMenu(recording, e)}
        aria-label={recording ? `What happens in ${recording.name}` : "Nothing picked"}
        sx={{ flex: 1, minHeight: 0, position: "relative", overflow: "hidden", borderRadius: "12px", bgcolor: STAGE, border: `1px solid ${LINE}` }}
      >
        {recording ? (
          <PreviewBox recording={recording} size="large" isPaused={isCovered} isDimmed={isCovered} />
        ) : (
          <Typography sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "text.secondary" }}>Nothing matches this playlist yet</Typography>
        )}
      </Box>

      <Box sx={{ flex: "none", height: 44, display: "flex", alignItems: "center", gap: "8px" }}>
        <Tooltip describeChild title="Previous (up arrow)">
          <span>
            <ButtonBase aria-label="Previous" disabled={!recording} onClick={() => onMove(-1)} sx={{ ...button, width: 44 }}>
              <KeyboardArrowUpIcon />
            </ButtonBase>
          </span>
        </Tooltip>
        <Tooltip describeChild title="Next (down arrow)">
          <span>
            <ButtonBase aria-label="Next" disabled={!recording} onClick={() => onMove(1)} sx={{ ...button, width: 44 }}>
              <KeyboardArrowDownIcon />
            </ButtonBase>
          </span>
        </Tooltip>
        {recording ? <NameField key={recording.path} name={recording.name} onRename={onRename} /> : <Box sx={{ flex: 1 }} />}
        {undoName !== null && (
          <Tooltip describeChild title={`Bring back ${undoName}`}>
            <ButtonBase data-track="Undo delete" onClick={onUndo} sx={{ ...button, border: 0, px: "12px", fontSize: 14, fontWeight: 600, color: "primary.light", whiteSpace: "nowrap" }}>
              Undo delete
            </ButtonBase>
          </Tooltip>
        )}
        <Tooltip describeChild title="Move to the Trash (delete key)">
          <span>
            <ButtonBase data-track="Delete recording" data-track-detail={recording?.name} disabled={!recording} onClick={onDelete} sx={{ ...button, px: "16px", gap: "8px", fontSize: 14, fontWeight: 600 }}>
              <DeleteOutlineIcon sx={{ fontSize: 20 }} />
              Delete
            </ButtonBase>
          </span>
        </Tooltip>
      </Box>
    </Box>
  );
}

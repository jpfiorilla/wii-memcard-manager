import { useState } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import ScatterPlotOutlinedIcon from "@mui/icons-material/ScatterPlotOutlined";
import SdCardOutlinedIcon from "@mui/icons-material/SdCardOutlined";
import ContentCutIcon from "@mui/icons-material/ContentCut";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import UndoIcon from "@mui/icons-material/Undo";
import { PreviewBox, type PlayerLink } from "@/components/preview/PreviewBox";
import type { Part } from "@/components/preview/part";
import { FPS } from "@/components/preview/useLoop";
import { DpadIcon } from "@/components/controls/Dpad";
import { Tip } from "@/components/controls/Tip";
import type { CardRecording } from "@/vite-env";
import { withoutDate } from "./dateGroups";
import { StocksLeft } from "./GameList";
import { nameOf } from "./sets";
import { CONTROL, FIELD, FOCUS, HOVER, LINE, RADIUS, SIZE, STAGE, picked } from "@/theme/tokens";

/** Same limits as TM:CE's own keyboard (electron/main/gcmemcard/tmceExportHeader.ts). */
const NAME_MAX = 31;
const UNTYPABLE = /[^A-Za-z0-9 \-,.!%^()]/g;

const button = { height: CONTROL, borderRadius: RADIUS.control, border: `1px solid ${LINE}`, fontSize: SIZE.body, fontWeight: 600, "&:hover": { bgcolor: HOVER }, "&.Mui-disabled": { opacity: 0.4 }, ...FOCUS };

/** Without `onRename` it only says the name. */
function NameField({ name, onRename }: { name: string; onRename?: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const next = draft?.trim();
    setDraft(null);
    if (next && next !== name) onRename?.(next);
  };
  return (
    <Box sx={{ flex: 1, minWidth: 0, position: "relative", display: "flex", alignItems: "center" }}>
      <Box
        component="input"
        aria-label="Name"
        value={draft ?? name}
        maxLength={NAME_MAX}
        spellCheck={false}
        readOnly={!onRename}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft(e.target.value.replace(UNTYPABLE, ""))}
        onBlur={commit}
        onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
          if (e.key === "Escape") setDraft(null);
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        sx={{
          width: "100%",
          height: CONTROL,
          boxSizing: "border-box",
          pl: "12px",
          pr: "40px",
          border: `1px solid ${LINE}`,
          borderRadius: RADIUS.control,
          bgcolor: FIELD,
          color: "text.primary",
          font: `700 ${SIZE.big}px "DM Sans", system-ui, sans-serif`,
          textOverflow: "ellipsis",
          ...FOCUS,
        }}
      />
      {onRename && <EditOutlinedIcon sx={{ position: "absolute", right: 12, fontSize: 20, color: "text.secondary", pointerEvents: "none" }} />}
    </Box>
  );
}

type Trimming = { part: Part; total: number; onSave: () => void; onCancel: () => void; onAll: () => void };

const seconds = (frames: number) => (frames / FPS).toFixed(1);

/** What takes the place of the name and the buttons while you pick what to keep. */
function TrimBar({ part, total, onSave, onCancel, onAll }: Trimming) {
  const kept = part.to - part.from;
  return (
    <>
      <Typography data-testid="trim-length" sx={{ flex: 1, minWidth: 0, pl: "4px", fontSize: SIZE.big, fontWeight: 700, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
        {seconds(kept)}{" "}
        <Box component="span" sx={{ color: "text.secondary", fontSize: SIZE.body, fontWeight: 500 }}>
          of {seconds(total)} seconds
        </Box>
      </Typography>
      {kept < total && (
        <Tip lines={[{ label: "Keep the whole clip" }]}>
          <ButtonBase data-track="Trim: keep all" onClick={onAll} sx={{ ...button, border: 0, px: "14px", color: "text.secondary" }}>
            Keep all
          </ButtonBase>
        </Tip>
      )}
      <Tip lines={[{ label: "Leave it as it was", hotkeys: ["wholeClip"] }]}>
        <ButtonBase data-track="Trim: cancel" onClick={onCancel} sx={{ ...button, px: "14px" }}>
          Cancel
        </ButtonBase>
      </Tip>
      <Tip lines={[{ label: "Keep what's between the handles", hotkeys: ["finish"] }]} note="You can trim it again later and get the rest back">
        <ButtonBase data-track="Trim: save" onClick={onSave} sx={{ ...button, px: "18px", gap: "8px", border: 0, bgcolor: "primary.main", color: "primary.contrastText", "&:hover": { bgcolor: "primary.light" } }}>
          <ContentCutIcon sx={{ fontSize: 20 }} />
          Trim
        </ButtonBase>
      </Tip>
    </>
  );
}

/** Who a game was against and how it ended, and what you can make out of it. */
function GameBar({ recording, hasPart, onMake, isMap, onMap }: { recording: CardRecording; hasPart: boolean; onMake: (to: "scenarios" | "clips") => void; isMap: boolean; onMap: () => void }) {
  const name = nameOf(recording);
  return (
    <>
      <Box sx={{ flex: 1, minWidth: 0, pl: "4px", display: "flex", alignItems: "center", gap: "12px", whiteSpace: "nowrap" }}>
        <Typography component="h2" sx={{ fontSize: SIZE.big, fontWeight: 700 }}>
          {withoutDate(recording.name)}
        </Typography>
        {name && <Typography sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", fontSize: SIZE.body, fontWeight: 500, color: "text.secondary" }}>{name}</Typography>}
        <StocksLeft recording={recording} size={20} />
      </Box>
      <Tip lines={[{ label: isMap ? "Back to the game" : "Where every opening happened", hotkeys: ["map"] }]}>
        <ButtonBase data-track="Map of a game" aria-pressed={isMap} onClick={onMap} sx={{ ...button, px: "14px", gap: "8px", ...(isMap && { ...picked(true), borderColor: "transparent" }) }}>
          <ScatterPlotOutlinedIcon sx={{ fontSize: 20 }} />
          Map
        </ButtonBase>
      </Tip>
      <Tip lines={[{ label: hasPart ? "Make a scenario of this part" : "Same as pressing D-pad down here" }]} note={hasPart ? undefined : "It ends on this frame"}>
        <span>
        <ButtonBase data-track="Make a scenario from a game" disabled={isMap} onClick={() => onMake("scenarios")} sx={{ ...button, px: "14px", gap: "8px" }}>
          <DpadIcon />
          Scenario
        </ButtonBase>
        </span>
      </Tip>
      <Tip lines={[{ label: hasPart ? "Keep this part as a clip" : "Same as pressing D-pad right here" }]} note={hasPart ? undefined : "It keeps the whole stock. Shift drag on the timeline to keep only a part"}>
        <span>
        <ButtonBase data-track="Make a clip from a game" disabled={isMap} onClick={() => onMake("clips")} sx={{ ...button, px: "14px", gap: "8px" }}>
          <DpadIcon turn={-90} />
          Clip
        </ButtonBase>
        </span>
      </Tip>
    </>
  );
}

type PlayerProps = {
  recording: CardRecording | null;
  link: PlayerLink;
  onMenu: (recording: CardRecording, e: React.MouseEvent) => void;
  /** Null when it's only looked at, like a scenario in a lesson. */
  onRename: ((name: string) => void) | null;
  /** How many Delete is about. */
  deletes: number;
  isClip: boolean;
  onDelete: (() => void) | null;
  /** Null for scenarios. */
  onTrim: (() => void) | null;
  /** While it's being trimmed. */
  trimming: Trimming | null;
  /** For missed punishes, which can be made into scenarios. */
  onToCard: (() => void) | null;
  /** When it's in the Trash, where deleting is for good. */
  onPutBack: (() => void) | null;
  /** For whole games: keeps the part that's picked, or what the D-pad would have. */
  onMake: ((to: "scenarios" | "clips") => void) | null;
  hasPart: boolean;
  /** Shows the map of a game, or the game again. */
  onMap: () => void;
};

/** The picked scenario or clip, big, with everything you do to one right under it. */
export function Player({ recording, link, onMenu, onRename, deletes, isClip, onDelete, onTrim, trimming, onToCard, onPutBack, onMake, hasPart, onMap }: PlayerProps) {
  return (
    <Box component="section" aria-label={onMake ? "Game" : isClip ? "Clip" : "Scenario"} data-track-area="Player" sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "12px" }}>
      <Box
        role="group"
        onContextMenu={(e) => recording && onMenu(recording, e)}
        aria-label={recording ? `What happens in ${recording.name}` : "Nothing picked"}
        sx={{ flex: 1, minHeight: 0, position: "relative", overflow: "hidden", borderRadius: RADIUS.panel, bgcolor: STAGE, border: `1px solid ${LINE}` }}
      >
        {recording ? (
          <PreviewBox recording={recording} link={link} />
        ) : (
          <Typography sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "text.secondary" }}>No scenarios in this playlist yet</Typography>
        )}
      </Box>

      <Box sx={{ flex: "none", height: CONTROL, display: "flex", alignItems: "center", gap: "8px", containerType: "inline-size" }}>
        {trimming ? <TrimBar {...trimming} /> : onMake && recording ? <GameBar recording={recording} hasPart={hasPart} onMake={onMake} isMap={Boolean(link.map)} onMap={onMap} /> : <>
        {recording ? <NameField key={recording.path} name={recording.name} onRename={onPutBack ? undefined : (onRename ?? undefined)} /> : <Box sx={{ flex: 1 }} />}
        {onPutBack && (
          <Tip lines={[{ label: "Goes back where it was", hotkeys: ["putBack"] }]}>
            <ButtonBase data-track="Restore" onClick={onPutBack} sx={{ ...button, px: "14px", gap: "8px", whiteSpace: "nowrap" }}>
              <UndoIcon sx={{ fontSize: 20 }} />
              Restore {deletes > 1 && deletes}
            </ButtonBase>
          </Tip>
        )}
        {onToCard && (
          <Tip lines={[{ label: "Practice it on your Wii" }]} note="It starts 2 seconds before the hit on shield">
            <ButtonBase data-track="Put missed punish on card" onClick={onToCard} sx={{ ...button, px: "14px", gap: "8px", whiteSpace: "nowrap" }}>
              <SdCardOutlinedIcon sx={{ fontSize: 20 }} />
              Put {deletes > 1 ? `${deletes} ` : ""}on the card
            </ButtonBase>
          </Tip>
        )}
        {onTrim && (
          <Tip lines={[{ label: "Keep only part of it", hotkeys: ["trim"] }]}>
            <ButtonBase data-track="Trim clip" aria-label="Trim" onClick={onTrim} sx={{ ...button, px: "14px", gap: "8px" }}>
              <ContentCutIcon sx={{ fontSize: 20 }} />
              <Box component="span" sx={{ "@container (max-width: 640px)": { display: "none" } }}>
                Trim
              </Box>
            </ButtonBase>
          </Tip>
        )}
        {onDelete && <Tip lines={[{ label: onPutBack ? "Delete forever" : "Move to Trash", hotkeys: ["delete"] }]}>
          <span>
            <ButtonBase data-track="Delete recording" aria-label={onPutBack ? "Delete forever" : undefined} data-track-detail={recording?.name} disabled={!recording} onClick={onDelete} sx={{ ...button, px: "14px", gap: "8px", whiteSpace: "nowrap" }}>
              <DeleteOutlineIcon sx={{ fontSize: 20 }} />
              <Box component="span" sx={onPutBack ? { "@container (max-width: 560px)": { display: "none" } } : undefined}>
                Delete {deletes > 1 && deletes} {onPutBack && "forever"}
              </Box>
            </ButtonBase>
          </span>
        </Tip>}
        </>}
      </Box>
    </Box>
  );
}

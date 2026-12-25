import { useState } from "react";
import { Box } from "@mui/material";
import { CardList } from "./CardList";
import { Player } from "./Player";
import { OpponentDialog } from "./OpponentDialog";
import { RecordingMenu, type MenuTarget } from "./RecordingMenu";
import { useHoldToRepeat } from "@/components/preview/useHoldToRepeat";
import { useHotkeys } from "@/hotkeys";
import type { CardRecording } from "@/vite-env";
import type { PlaylistView } from "./types";

type CardScreenProps = {
  view: PlaylistView;
  undoName: string | null;
  /** Both resolve to where the file is now, or null if it didn't work. */
  onRename: (path: string, name: string) => Promise<string | null>;
  onUndo: () => Promise<string | null>;
  onDelete: (path: string, name: string) => void;
  onSetInPlaylist: (id: string, recording: CardRecording, isIn: boolean) => void;
  /** A new playlist with this in it. */
  onNewPlaylist: (recording: CardRecording) => void;
  onSetOpponentTag: (recording: CardRecording, tag: string) => Promise<void>;
};

/** One savestate playing big beside everything on the card. */
export function CardScreen({ view, undoName, onRename, onUndo, onDelete, onSetInPlaylist, onNewPlaylist, onSetOpponentTag }: CardScreenProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [asking, setAsking] = useState<CardRecording | null>(null);
  const card = view.card;
  const at = Math.max(0, card.findIndex((r) => r.path === picked));
  const selected = card[at] ?? null;
  // The list can change under the pointer: a new playlist, or one deleted on the Wii.
  const hoveredPath = hovered !== selected?.path && card.some((r) => r.path === hovered) ? hovered : null;

  const select = (path: string | null) => {
    setPicked(path);
    setHovered(null);
  };
  const move = (by: 1 | -1) => {
    if (card.length) select(card[(at + by + card.length) % card.length].path);
  };
  const { start: startMoving, stop: stopMoving } = useHoldToRepeat(move);
  /** Deleting the one in the player moves on to the next; deleting any other leaves the player alone. */
  const remove = (recording: CardRecording | null) => {
    if (!recording) return;
    const stays = recording.path === selected?.path ? (card[at + 1] ?? card[at - 1]) : selected;
    select(stays?.path ?? null);
    onDelete(recording.path, recording.name);
  };
  const openMenu = (recording: CardRecording, e: React.MouseEvent) => {
    e.preventDefault();
    setHovered(null);
    setMenu({ recording, x: e.clientX, y: e.clientY });
  };
  const rename = async (name: string) => {
    if (!selected) return;
    const from = selected.path;
    setPicked(from);
    const to = await onRename(from, name);
    if (to) setPicked((now) => (now === from ? to : now));
  };
  const undo = async () => {
    const path = await onUndo();
    if (path) select(path);
  };

  useHotkeys({
    previous: { down: () => startMoving(-1), up: stopMoving },
    next: { down: () => startMoving(1), up: stopMoving },
    delete: { down: () => remove(selected) },
  });

  return (
    <Box component="main" data-track-view="Playlists" sx={{ flex: 1, minHeight: 0, display: "flex", gap: "24px" }}>
      <Player
        recording={selected}
        isPaused={hoveredPath !== null}
        undoName={undoName}
        onRename={(name) => void rename(name)}
        onDelete={() => remove(selected)}
        onMenu={openMenu}
        onUndo={() => void undo()}
      />
      <CardList view={view} selected={selected} hoveredPath={hoveredPath} onHover={setHovered} onSelect={select} menuPath={menu?.recording.path ?? null} onMenu={openMenu} />
      <RecordingMenu
        target={menu}
        playlists={view.playlists}
        onClose={() => setMenu(null)}
        onDelete={remove}
        onSetInPlaylist={onSetInPlaylist}
        onNewPlaylist={onNewPlaylist}
        onWho={setAsking}
      />
      {asking && <OpponentDialog recording={asking} onClose={() => setAsking(null)} onSave={(tag) => onSetOpponentTag(asking, tag)} />}
    </Box>
  );
}

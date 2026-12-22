import { useEffect, useState } from "react";
import { Box } from "@mui/material";
import { CardList, type Peek } from "./CardList";
import { Player } from "./Player";
import { RecordingMenu, type MenuTarget } from "./RecordingMenu";
import type { CardRecording } from "@/vite-env";
import type { PlaylistView } from "./types";

const isBusy = (target: EventTarget | null) =>
  target instanceof Element && Boolean(target.closest('input, textarea, [contenteditable="true"], [role="dialog"], [role="menu"]'));

type CardScreenProps = {
  view: PlaylistView;
  undoName: string | null;
  /** Both resolve to where the file is now, or null if it didn't work. */
  onRename: (path: string, name: string) => Promise<string | null>;
  onUndo: () => Promise<string | null>;
  onDelete: (path: string, name: string) => void;
};

/** One savestate playing big beside everything on the card. */
export function CardScreen({ view, undoName, onRename, onUndo, onDelete }: CardScreenProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const [peek, setPeek] = useState<Peek | null>(null);
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const card = view.card;
  const at = Math.max(0, card.findIndex((r) => r.path === picked));
  const selected = card[at] ?? null;
  // The list can change under the pointer: a new playlist, or one deleted on the Wii.
  const shownPeek = peek && peek.recording.path !== selected?.path && card.some((r) => r.path === peek.recording.path) ? peek : null;

  const select = (path: string | null) => {
    setPicked(path);
    setPeek(null);
  };
  const move = (by: 1 | -1) => card.length && select(card[(at + by + card.length) % card.length].path);
  /** Deleting the one in the player moves on to the next; deleting any other leaves the player alone. */
  const remove = (recording: CardRecording | null) => {
    if (!recording) return;
    const stays = recording.path === selected?.path ? (card[at + 1] ?? card[at - 1]) : selected;
    select(stays?.path ?? null);
    onDelete(recording.path, recording.name);
  };
  const openMenu = (recording: CardRecording, e: React.MouseEvent) => {
    e.preventDefault();
    setPeek(null);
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isBusy(e.target) || document.querySelector('[role="dialog"]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        move(e.key === "ArrowUp" ? -1 : 1);
      } else if ((e.key === "Backspace" || e.key === "Delete") && !e.repeat) {
        e.preventDefault();
        remove(selected);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <Box component="main" data-track-view="Playlists" sx={{ flex: 1, minHeight: 0, display: "flex", gap: "16px" }}>
      <Player
        recording={selected}
        isCovered={shownPeek !== null}
        undoName={undoName}
        onMove={move}
        onRename={(name) => void rename(name)}
        onDelete={() => remove(selected)}
        onMenu={openMenu}
        onUndo={() => void undo()}
      />
      <CardList view={view} selected={selected} peek={shownPeek} onPeek={setPeek} onSelect={select} menuPath={menu?.recording.path ?? null} onMenu={openMenu} />
      <RecordingMenu target={menu} onClose={() => setMenu(null)} onDelete={remove} />
    </Box>
  );
}

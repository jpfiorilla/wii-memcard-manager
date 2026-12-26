import { useCallback, useEffect, useRef, useState } from "react";
import { Box } from "@mui/material";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { useChat } from "@/components/chat/useChat";
import type { Part } from "@/components/preview/part";
import { CardList } from "./CardList";
import { Player } from "./Player";
import { OpponentDialog } from "./OpponentDialog";
import { RecordingMenu, type MenuTarget } from "./RecordingMenu";
import { useHoldToRepeat } from "@/components/preview/useHoldToRepeat";
import { useExportVideo } from "@/hooks/useExportVideo";
import { useHotkeys } from "@/hotkeys";
import { keepState, lastState, type LastState, type Sent } from "@/lastState";
import type { CardRecording } from "@/vite-env";
import { SidePanel, type SideTab } from "./SidePanel";
import { useCardView } from "./useCardView";
import { NOTHING, clicked, onCard, only } from "./selection";
import type { PlaylistView } from "./types";

type CardScreenProps = {
  view: PlaylistView;
  undoName: string | null;
  /** Resolves to where the file is now, or null if it didn't work. */
  onRename: (path: string, name: string) => Promise<string | null>;
  onUndo: () => Promise<string[]>;
  onDelete: (recordings: CardRecording[]) => void;
  onSetInPlaylist: (id: string, recordings: CardRecording[], isIn: boolean) => void;
  /** A new playlist with these in it. */
  onNewPlaylist: (recordings: CardRecording[]) => void;
  onSetOpponentTag: (recordings: CardRecording[], tag: string) => Promise<void>;
};

/** One savestate playing big beside everything on the card. */
export function CardScreen({ view, undoName, onRename, onUndo, onDelete, onSetInPlaylist, onNewPlaylist, onSetOpponentTag }: CardScreenProps) {
  const [picked, setPicked] = useState(lastState?.picked ?? NOTHING);
  const [hovered, setHovered] = useState<string | null>(null);
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [asking, setAsking] = useState<CardRecording[] | null>(null);
  const [tab, setTab] = useState<SideTab>(lastState?.tab ?? "scenarios");
  const [cardView, setCardView] = useCardView();
  /** Where an answer sent the player, until they go somewhere else. */
  const [sent, setSent] = useState<Sent | null>(lastState?.sent ?? null);
  const frameRef = useRef(lastState?.player?.frame ?? 0);
  const heldRef = useRef(lastState?.player?.isHeld ?? false);
  /** How the player was last time, until something else is in it. */
  const [resume, setResume] = useState(lastState?.player ?? null);
  /** Picked on the timeline of the one in the player. */
  const [part, setPart] = useState(lastState?.player?.part ?? null);
  const exportVideo = useExportVideo();
  const card = view.card;
  const paths = card.map((r) => r.path);
  const selection = onCard(picked, paths);
  const at = Math.max(0, paths.indexOf(selection.lead ?? ""));
  const selected = card[at] ?? null;
  if (resume && selected && selected.path !== resume.path) setResume(null);
  const chosen = card.filter((r) => r === selected || selection.others.includes(r.path));
  // The list can change under the pointer: a new playlist, or one deleted on the Wii.
  const hoveredPath = hovered !== selected?.path && card.some((r) => r.path === hovered) ? hovered : null;

  const chat = useChat(selected, tab === "chat");
  const isThere = sent !== null && sent.path === selected?.path;
  const goTo = isThere ? sent.part : null;
  const mark = (isThere && sent.mark) || null;
  const partOf = (r: CardRecording) => (r.path === selected?.path ? part : null);
  const leave = useCallback(() => setSent(null), []);
  const stateNow = (): LastState => ({
    picked: selection,
    tab,
    sent,
    player: selected && { path: selected.path, frame: frameRef.current, isHeld: heldRef.current, part },
  });
  const stateRef = useRef(stateNow);
  useEffect(() => {
    stateRef.current = stateNow;
  });
  useEffect(() => keepState(() => stateRef.current()), []);
  // The Claude app wants to show something.
  useEffect(
    () =>
      window.chat.onShow(({ path, from, to }) => {
        setPicked(only(path));
        setHovered(null);
        setSent({ path, part: { from, to } });
      }),
    [],
  );
  const openTab = (next: SideTab) => {
    setTab(next);
    setHovered(null);
  };

  const select = (path: string | null) => {
    setPicked(only(path));
    setHovered(null);
  };
  const move = (by: 1 | -1) => {
    if (card.length) select(card[(at + by + card.length) % card.length].path);
  };
  const { start: startMoving, stop: stopMoving } = useHoldToRepeat(move);
  /** Deleting the one in the player moves on to the next that's left; deleting any other leaves the player alone. */
  const remove = (recordings: CardRecording[]) => {
    if (!recordings.length) return;
    const isLeft = (r: CardRecording) => !recordings.includes(r);
    const stays = card.slice(at).find(isLeft) ?? card.slice(0, at).findLast(isLeft);
    select(stays?.path ?? null);
    onDelete(recordings);
  };
  const openMenu = (recording: CardRecording, e: React.MouseEvent) => {
    e.preventDefault();
    setHovered(null);
    // On one of the selected, it's about all of them.
    setMenu({ recordings: chosen.includes(recording) ? chosen : [recording], x: e.clientX, y: e.clientY });
  };
  const rename = async (name: string) => {
    if (!selected) return;
    const from = selected.path;
    const to = await onRename(from, name);
    if (to) setPicked((now) => (now.lead === from || now.lead === null ? { ...now, lead: to, anchor: to } : now));
  };
  const undo = async () => {
    const [first, ...others] = await onUndo();
    if (first) setPicked({ lead: first, anchor: first, others });
  };

  useHotkeys({
    previous: { down: () => startMoving(-1), up: stopMoving },
    next: { down: () => startMoving(1), up: stopMoving },
    delete: { down: () => remove(chosen) },
    chat: { down: () => openTab(tab === "chat" ? "scenarios" : "chat") },
    exportVideo: { down: () => selected && void exportVideo(selected, part) },
  });

  return (
    <Box component="main" data-track-view="Playlists" sx={{ flex: 1, minHeight: 0, display: "flex", gap: "24px" }}>
      <Player
        recording={selected}
        link={{ goTo, mark, onLeave: leave, frameRef, heldRef, resume, onPart: setPart }}
        undoName={undoName}
        onRename={(name) => void rename(name)}
        deletes={chosen.length}
        onDelete={() => remove(chosen)}
        onMenu={openMenu}
        onUndo={() => void undo()}
      />
      <SidePanel tab={tab} onTab={openTab} view={view} cardView={cardView} onCardView={setCardView} selectedCount={chosen.length}>
        {tab === "scenarios" ? (
          <CardList
            view={view}
            cardView={cardView}
            selected={selected}
            chosen={chosen}
            hoveredPath={hoveredPath}
            onHover={setHovered}
            onSelect={(path, keys) => {
              setPicked(clicked(selection, path, keys, paths));
              setHovered(null);
            }}
            menuPaths={menu?.recordings.map((r) => r.path) ?? []}
            onMenu={openMenu}
          />
        ) : (
          selected && <ChatPanel key={selected.id} recording={selected} chat={chat} pointer={{ goTo, mark, onGoTo: (part, mark) => setSent({ path: selected.path, part, mark }), onLeave: leave, frameRef }} />
        )}
      </SidePanel>
      <RecordingMenu
        target={menu}
        playlists={view.playlists}
        onClose={() => setMenu(null)}
        onDelete={remove}
        onSetInPlaylist={onSetInPlaylist}
        onNewPlaylist={onNewPlaylist}
        onWho={setAsking}
        partOf={partOf}
        onExport={(recording) => void exportVideo(recording, partOf(recording))}
      />
      {asking && <OpponentDialog recordings={asking} onClose={() => setAsking(null)} onSave={(tag) => onSetOpponentTag(asking, tag)} />}
    </Box>
  );
}

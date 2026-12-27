import { useCallback, useEffect, useRef, useState } from "react";
import { Box } from "@mui/material";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { useChat } from "@/components/chat/useChat";
import { momentOf, type Mark } from "@/components/preview/marks";
import type { Part } from "@/components/preview/part";
import { partOfTry } from "@/components/preview/tries";
import { CardList } from "./CardList";
import { Player } from "./Player";
import { OpponentDialog } from "./OpponentDialog";
import { RecordingMenu, type MenuTarget } from "./RecordingMenu";
import { useHoldToRepeat } from "@/components/preview/useHoldToRepeat";
import { useExportVideo } from "@/hooks/useExportVideo";
import { useHotkeys } from "@/hotkeys";
import { keepState, lastState, type LastState, type Sent } from "@/lastState";
import type { CardRecording } from "@/vite-env";
import { useClips } from "@/hooks/useClips";
import { useConvert } from "@/hooks/useConvert";
import { useToCard } from "@/hooks/useToCard";
import { NoClips } from "./NoClips";
import { SidePanel, type SideTab, type Source } from "./SidePanel";
import { useCardView } from "./useCardView";
import { NOTHING, clicked, onCard, only, type Selection } from "./selection";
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

/** One scenario or clip playing big beside the list it's from. */
export function CardScreen({ view, undoName, onRename, onUndo, onDelete, onSetInPlaylist, onNewPlaylist, onSetOpponentTag }: CardScreenProps) {
  const [tab, setTab] = useState<SideTab>(lastState?.tab ?? "scenarios");
  /** Which list the player is on. Chat is about whichever was open before it. */
  const [source, setSource] = useState<Source>(lastState?.source ?? "scenarios");
  const [pickedIn, setPickedIn] = useState(lastState?.picked ?? { scenarios: NOTHING, clips: NOTHING });
  const setPicked = (next: Selection | ((now: Selection) => Selection), list = source) =>
    setPickedIn((now) => ({ ...now, [list]: typeof next === "function" ? next(now[list]) : next }));
  const [hovered, setHovered] = useState<string | null>(null);
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [asking, setAsking] = useState<CardRecording[] | null>(null);
  const [cardView, setCardView] = useCardView();
  /** Where an answer sent the player, until they go somewhere else. */
  const [sent, setSent] = useState<Sent | null>(lastState?.sent ?? null);
  const frameRef = useRef(lastState?.player?.frame ?? 0);
  const heldRef = useRef(lastState?.player?.isHeld ?? false);
  /** How the player was last time, until something else is in it. */
  const [resume, setResume] = useState(lastState?.player ?? null);
  /** Picked on the timeline of the one in the player. */
  const [part, setPart] = useState(lastState?.player?.part ?? null);
  /** The clip that's being trimmed, how much of it there is, and how the player starts out. */
  const [trimming, setTrimming] = useState<{ path: string; total: number; from: Part; frame: number } | null>(null);
  const exportVideo = useExportVideo();
  const mine = useClips();
  const toCard = useToCard();
  const { convert, undo: undoConvert, forget: forgetConvert, undoable: converted } = useConvert((to, [first, ...others]) => {
    setTrimming(null);
    setTab(to);
    setSource(to);
    setHovered(null);
    setPicked({ lead: first, anchor: first, others }, to);
  });
  // Without any clips the scenario stays in the player.
  const isClips = source === "clips" && (!mine.isLoaded || mine.clips.length > 0 || mine.undoName !== null);
  const card = isClips ? mine.clips : view.card;
  const paths = card.map((r) => r.path);
  const selection = onCard(pickedIn[isClips ? "clips" : "scenarios"], paths);
  const at = Math.max(0, paths.indexOf(selection.lead ?? ""));
  const selected = card[at] ?? null;
  if (resume && selected && selected.path !== resume.path) setResume(null);
  // Going somewhere else is the same as Cancel.
  if (trimming && trimming.path !== selected?.path) setTrimming(null);
  const chosen = card.filter((r) => r === selected || selection.others.includes(r.path));
  // The list can change under the pointer: a new playlist, or one deleted on the Wii.
  const hoveredPath = hovered !== selected?.path && card.some((r) => r.path === hovered) ? hovered : null;

  const chat = useChat(selected, tab === "chat");
  const isThere = sent !== null && sent.path === selected?.path;
  const goTo = isThere ? sent.part : null;
  const mark = (isThere && sent.mark) || null;
  const ghost = (isThere && sent.ghost) || null;
  const sending = useRef(0);
  /** A move that never happened has to be worked out before there's anything to see. */
  const sendTo = async (path: string, part: Part, mark?: Mark) => {
    const mine = ++sending.current;
    if (mark?.does !== "try") return setSent({ path, part, mark });
    const ghost = await window.preview.whatIf(path, mark.who, mark.move, mark.at);
    if (!ghost || mine !== sending.current) return;
    const played = partOfTry(mark.at, ghost.on);
    setSent({ path, part: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? momentOf(played) : played, mark, ghost });
  };
  const deletedName = isClips ? mine.undoName : undoName;
  const partOf = (r: CardRecording) => (r.path === selected?.path ? part : null);
  const leave = useCallback(() => {
    sending.current++;
    setSent(null);
  }, []);
  const stateNow = (): LastState => {
    // Nothing to say about a clip that isn't there yet.
    if (isClips && !mine.isLoaded && lastState) return lastState;
    return {
      picked: { ...pickedIn, [isClips ? "clips" : "scenarios"]: selection },
      source,
      tab,
      sent,
      // While trimming they're counted in the whole clip.
      player: selected && { path: selected.path, frame: trimming ? 0 : frameRef.current, isHeld: heldRef.current, part: trimming ? null : part },
    };
  };
  const stateRef = useRef(stateNow);
  useEffect(() => {
    stateRef.current = stateNow;
  });
  useEffect(() => keepState(() => stateRef.current()), []);
  // The Claude app wants to show something.
  useEffect(
    () =>
      window.chat.onShow(({ path, from, to }) => {
        setSource("scenarios");
        setTab((now) => (now === "clips" ? "scenarios" : now));
        setPickedIn((now) => ({ ...now, scenarios: only(path) }));
        setHovered(null);
        setSent({ path, part: { from, to } });
      }),
    [],
  );
  const openTab = (next: SideTab) => {
    // You'd be asking about the clip before it's trimmed.
    if (next === "chat") setTrimming(null);
    setTab(next);
    if (next !== "chat") setSource(next);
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
    forgetConvert();
    if (isClips) mine.remove(recordings);
    else onDelete(recordings);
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
    const to = await (isClips ? mine.rename(from, name) : onRename(from, name));
    if (to) setPicked((now) => (now.lead === from || now.lead === null ? { ...now, lead: to, anchor: to } : now));
  };
  const trim = async (recording: CardRecording) => {
    const isInPlayer = recording.path === selected?.path;
    if (!isInPlayer) select(recording.path);
    leave();
    if (tab === "chat") setTab("clips");
    const whole = await window.preview.get(recording.path, false, true);
    if (!whole.ok) return;
    const total = whole.scene.frames.length;
    const now = recording.trim ?? { from: 0, to: total };
    // What's picked on the timeline is a good guess at what to keep.
    const picked = isInPlayer && part ? { from: now.from + part.from, to: now.from + part.to } : now;
    setTrimming({ path: recording.path, total, from: picked, frame: now.from + (isInPlayer ? frameRef.current : 0) });
  };
  const stopTrimming = () => setTrimming(null);
  const saveTrim = async () => {
    if (!trimming || !part) return;
    await mine.trim(trimming.path, part);
    stopTrimming();
  };
  const undo = async () => {
    if (converted) return undoConvert();
    const [first, ...others] = await (isClips ? mine.undo() : onUndo());
    if (first) setPicked({ lead: first, anchor: first, others });
  };

  useHotkeys({
    ...(isClips && selected && { trim: { down: () => (trimming ? stopTrimming() : void trim(selected)) } }),
    ...(trimming && { finish: { down: () => void saveTrim() }, wholeClip: { down: stopTrimming } }),
    previous: { down: () => startMoving(-1), up: stopMoving },
    next: { down: () => startMoving(1), up: stopMoving },
    delete: { down: () => remove(chosen) },
    chat: { down: () => openTab(tab === "chat" ? source : "chat") },
    scenarios: { down: () => openTab("scenarios") },
    clips: { down: () => openTab("clips") },
    ...(chosen.length > 0 && !trimming && !chosen.some((r) => r.punish) && { [isClips ? "toScenario" : "toClip"]: { down: () => void convert(chosen, isClips ? "scenarios" : "clips") } }),
    exportVideo: { down: () => selected && !trimming && void exportVideo(selected, part) },
  });

  return (
    <Box component="main" data-track-view="Playlists" sx={{ flex: 1, minHeight: 0, display: "flex", gap: "24px" }}>
      <Player
        recording={selected}
        link={{ goTo, mark, ghost, onLeave: leave, frameRef, heldRef, resume: trimming ? { frame: trimming.frame, isHeld: false, part: null } : resume, onPart: setPart, trimming: trimming?.from }}
        onTrim={isClips && selected && chosen.length === 1 ? () => void trim(selected) : null}
        trimming={
          trimming && {
            part: part ?? trimming.from,
            total: trimming.total,
            onSave: () => void saveTrim(),
            onCancel: stopTrimming,
            onAll: () => void mine.trim(trimming.path, null).then(stopTrimming),
          }
        }
        undoable={converted ? { label: "Undo convert", tip: `Put ${converted.name} back in ${converted.to === "clips" ? "Scenarios" : "Clips"}` } : deletedName !== null ? { label: "Undo delete", tip: `Bring back ${deletedName}` } : null}
        isClip={isClips}
        onRename={(name) => void rename(name)}
        deletes={chosen.length}
        onDelete={() => remove(chosen)}
        onToCard={chosen.length && chosen.every((r) => r.punish) ? () => void toCard(chosen) : null}
        onMenu={openMenu}
        onUndo={() => void undo()}
      />
      <SidePanel tab={tab} onTab={openTab} view={view} source={source} clipCount={mine.clips.length} cardView={cardView} onCardView={setCardView} selectedCount={chosen.length}>
        {tab === "clips" && mine.isLoaded && !mine.clips.length ? (
          <NoClips />
        ) : tab !== "chat" ? (
          <CardList
            key={tab}
            card={card}
            isByDate={isClips}
            onSelectAll={(all) => {
              // The one in the player stays there if it's one of them.
              const lead = selected && all.includes(selected.path) ? selected.path : all[0];
              setPicked({ lead, anchor: lead, others: all.filter((p) => p !== lead) });
              setHovered(null);
            }}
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
          selected && <ChatPanel key={selected.id} recording={selected} chat={chat} pointer={{ goTo, mark, onGoTo: (part, mark) => void sendTo(selected.path, part, mark), onLeave: leave, frameRef }} />
        )}
      </SidePanel>
      <RecordingMenu
        target={menu}
        playlists={isClips ? null : view.playlists}
        onClose={() => setMenu(null)}
        onDelete={remove}
        onSetInPlaylist={onSetInPlaylist}
        onNewPlaylist={onNewPlaylist}
        onWho={setAsking}
        onTrim={(recording) => void trim(recording)}
        onToCard={(recordings) => void toCard(recordings)}
        partOf={partOf}
        onConvert={(recordings, to) => void convert(recordings, to)}
        onExport={(recording) => void exportVideo(recording, partOf(recording))}
      />
      {asking && <OpponentDialog recordings={asking} onClose={() => setAsking(null)} onSave={(tag) => onSetOpponentTag(asking, tag)} />}
    </Box>
  );
}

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
import type { Trash } from "@/hooks/useTrash";
import { say, sayProblem, sayWhenDone, setGoTo, goTo, type Place } from "@/components/messages/messages";
import { sayWithUndo, undoLast } from "@/undo";
import { DeleteForGoodDialog } from "./DeleteForGoodDialog";
import { NoClips } from "./NoClips";
import { SidePanel, type SideTab, type Source } from "./SidePanel";
import { useCardView } from "./useCardView";
import { NOTHING, clicked, onCard, only, type Selection } from "./selection";
import type { PlaylistView } from "./types";

const LATEST = "latest";
/** They only show up in the list when they're on the card, and Latest has them when the playlist you're on doesn't. */
async function putOnCard(paths: string[]) {
  const { card, active } = await window.memcard.getPlaylistView();
  if (active !== LATEST && !card.some((r) => paths.includes(r.path))) await window.memcard.setActivePlaylist(LATEST);
}

type CardScreenProps = {
  view: PlaylistView;
  trash: Trash;
  /** Resolves to where the file is now, or null if it didn't work. */
  onRename: (path: string, name: string) => Promise<string | null>;
  /** Resolves to what they're called in the Trash. */
  onDelete: (recordings: CardRecording[]) => Promise<string[]>;
  onSetInPlaylist: (id: string, recordings: CardRecording[], isIn: boolean) => void;
  /** A new playlist with these in it. */
  onNewPlaylist: (recordings: CardRecording[]) => void;
  onSetOpponentTag: (recordings: CardRecording[], tag: string) => Promise<void>;
};

/** One scenario or clip playing big beside the list it's from. */
export function CardScreen({ view, trash, onRename, onDelete, onSetInPlaylist, onNewPlaylist, onSetOpponentTag }: CardScreenProps) {
  const [tab, setTab] = useState<SideTab>(lastState?.tab ?? "scenarios");
  /** Which list the player is on. Chat is about whichever was open before it. */
  const [source, setSource] = useState<Source>(lastState?.source ?? "scenarios");
  const [pickedIn, setPickedIn] = useState<Record<Source, Selection>>({ scenarios: NOTHING, clips: NOTHING, trash: NOTHING, ...lastState?.picked });
  const [hovered, setHovered] = useState<string | null>(null);
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [asking, setAsking] = useState<CardRecording[] | null>(null);
  /** From the Trash, once you say so. */
  const [deletingForGood, setDeletingForGood] = useState<CardRecording[] | null>(null);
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
  /** Goes to them, wherever they are now. */
  const showThem = async (to: "scenarios" | "clips", [first, ...others]: string[]) => {
    if (!first) return;
    if (to === "scenarios") await putOnCard([first, ...others]);
    setTrimming(null);
    setTab(to);
    setSource(to);
    setHovered(null);
    setPickedIn((now) => ({ ...now, [to]: { lead: first, anchor: first, others } }));
  };
  const convert = useConvert((to, paths) => void showThem(to, paths));
  // Without any clips the scenario stays in the player, and with nothing in the Trash it's still on what you were on.
  const hasClips = !mine.isLoaded || mine.clips.length > 0;
  const under = source === "trash" ? tab : source;
  const list: Source = source === "trash" && trash.items.length ? "trash" : under === "clips" && hasClips ? "clips" : "scenarios";
  const isClips = list === "clips";
  const isTrash = list === "trash";
  const card = isTrash ? trash.items : isClips ? mine.clips : view.card;
  const setPicked = (next: Selection | ((now: Selection) => Selection)) => setPickedIn((now) => ({ ...now, [list]: typeof next === "function" ? next(now[list]) : next }));
  const paths = card.map((r) => r.path);
  const selection = onCard(pickedIn[list], paths);
  const at = Math.max(0, paths.indexOf(selection.lead ?? ""));
  const selected = card[at] ?? null;
  if (resume && selected && selected.path !== resume.path) setResume(null);
  // Going somewhere else is the same as Cancel.
  if (trimming && trimming.path !== selected?.path) setTrimming(null);
  const chosen = card.filter((r) => r === selected || selection.others.includes(r.path));
  // The list can change under the pointer: a new playlist, or one deleted on the Wii.
  const hoveredPath = hovered !== selected?.path && card.some((r) => r.path === hovered) ? hovered : null;

  const chat = useChat(selected, tab === "chat", ({ path, recordingId, name }, error) => {
    if (tab === "chat" && selected?.id === recordingId && document.hasFocus()) return;
    const action = { label: "Show", run: () => goTo({ to: "chat", about: path }) };
    if (error) sayProblem(`Claude couldn't answer about ${name}`, error, action);
    else void sayWhenDone({ title: `Claude answered about ${name}`, action });
  });
  const isThere = sent !== null && sent.path === selected?.path;
  const sentTo = isThere ? sent.part : null;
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
  const partOf = (r: CardRecording) => (r.path === selected?.path ? part : null);
  const leave = useCallback(() => {
    sending.current++;
    setSent(null);
  }, []);
  const stateNow = (): LastState => {
    // Nothing to say about a clip that isn't there yet.
    if (isClips && !mine.isLoaded && lastState) return lastState;
    return {
      picked: { scenarios: pickedIn.scenarios, clips: pickedIn.clips, ...(!isTrash && { [list]: selection }) },
      source: isClips ? "clips" : "scenarios",
      tab,
      sent,
      // While trimming they're counted in the whole clip.
      player: selected && !isTrash ? { path: selected.path, frame: trimming ? 0 : frameRef.current, isHeld: heldRef.current, part: trimming ? null : part } : null,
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
    // The chat is about what's in the list the Trash was over.
    else if (source === "trash") setSource(under === "clips" ? "clips" : "scenarios");
    setHovered(null);
  };

  const openTrash = () => {
    if (source === "trash") return openTab(tab);
    setTrimming(null);
    setTab(source);
    setSource("trash");
    setHovered(null);
    leave();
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
    if (isTrash) return setDeletingForGood(recordings);
    takeOut(recordings);
    const what = recordings.length > 1 ? `${recordings.length} ${list}` : recordings[0].name;
    void (isClips ? mine.remove(recordings) : onDelete(recordings)).then((gone) => {
      if (!gone.length) return;
      const title = `${gone.length < recordings.length ? `${gone.length} of ${what}` : what} ${gone.length > 1 ? "are" : "is"} in the Trash`;
      sayWithUndo({ title, isInTrash: true }, async () => {
        const back = await trash.putBack(gone);
        if (back.length) await showThem(back[0].to, back.map((b) => b.path));
      });
    });
  };
  const putBack = async (recordings: CardRecording[]) => {
    if (!recordings.length) return;
    takeOut(recordings);
    const back = await trash.putBack(recordings.map((r) => r.path));
    if (!back.length) return;
    const isBoth = new Set(back.map((b) => b.to)).size > 1;
    const { to } = back[0];
    const there = back.filter((b) => b.to === to).map((b) => b.path);
    const what = back.length > 1 ? `${back.length} are` : `${recordings[0].name} is`;
    say({ title: `${what} back${isBoth ? "" : ` in ${to === "clips" ? "Clips" : "Scenarios"}`}`, action: { label: "Show", run: () => void showThem(to, there) } });
  };
  const takeOut = (recordings: CardRecording[]) => {
    const isLeft = (r: CardRecording) => !recordings.includes(r);
    const stays = card.slice(at).find(isLeft) ?? card.slice(0, at).findLast(isLeft);
    select(stays?.path ?? null);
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
  const goRef = useRef<(place: Place) => void>(() => {});
  useEffect(() => {
    goRef.current = (place) => {
      if (place.to === "trash") return source === "trash" ? undefined : openTrash();
      if (place.to !== "chat") return void showThem(place.to, place.paths);
      const isAboutClip = mine.clips.some((c) => c.path === place.about);
      void showThem(isAboutClip ? "clips" : "scenarios", [place.about]).then(() => setTab("chat"));
    };
  });
  useEffect(() => setGoTo((place) => goRef.current(place)), []);

  useHotkeys({
    ...(isClips && selected && { trim: { down: () => (trimming ? stopTrimming() : void trim(selected)) } }),
    ...(trimming && { finish: { down: () => void saveTrim() }, wholeClip: { down: stopTrimming } }),
    previous: { down: () => startMoving(-1), up: stopMoving },
    next: { down: () => startMoving(1), up: stopMoving },
    delete: { down: () => remove(chosen) },
    chat: { down: () => openTab(tab === "chat" && source !== "trash" ? source : "chat") },
    trash: { down: openTrash },
    undo: { down: undoLast },
    ...(isTrash && { putBack: { down: () => void putBack(chosen) } }),
    scenarios: { down: () => openTab("scenarios") },
    clips: { down: () => openTab("clips") },
    ...(chosen.length > 0 && !trimming && !isTrash && !chosen.some((r) => r.punish) && { [isClips ? "toScenario" : "toClip"]: { down: () => void convert(chosen, isClips ? "scenarios" : "clips") } }),
    exportVideo: { down: () => selected && !trimming && void exportVideo(selected, part) },
  });

  return (
    <Box component="main" data-track-view="Playlists" sx={{ flex: 1, minHeight: 0, display: "flex", gap: "24px" }}>
      <Player
        recording={selected}
        link={{ goTo: sentTo, mark, ghost, onLeave: leave, frameRef, heldRef, resume: trimming ? { frame: trimming.frame, isHeld: false, part: null } : resume, onPart: setPart, trimming: trimming?.from }}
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
        onPutBack={isTrash ? () => void putBack(chosen) : null}
        isClip={isClips}
        onRename={(name) => void rename(name)}
        deletes={chosen.length}
        onDelete={() => remove(chosen)}
        onToCard={!isTrash && chosen.length && chosen.every((r) => r.punish) ? () => void toCard(chosen) : null}
        onMenu={openMenu}
      />
      <SidePanel tab={tab} onTab={openTab} view={view} source={source} trashCount={trash.items.length} isTrashOpen={source === "trash"} onTrash={openTrash} clipCount={mine.clips.length} cardView={cardView} onCardView={setCardView} selectedCount={chosen.length}>
        {source === "trash" && !trash.items.length ? (
          <Box sx={{ flex: 1, display: "grid", placeItems: "center", color: "text.secondary" }}>Nothing in here</Box>
        ) : source !== "trash" && tab === "clips" && mine.isLoaded && !mine.clips.length ? (
          <NoClips />
        ) : tab !== "chat" ? (
          <CardList
            key={source === "trash" ? "trash" : tab}
            card={card}
            isByDate={isClips || isTrash}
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
          selected && <ChatPanel key={selected.id} recording={selected} chat={chat} pointer={{ goTo: sentTo, mark, onGoTo: (part, mark) => void sendTo(selected.path, part, mark), onLeave: leave, frameRef }} />
        )}
      </SidePanel>
      <RecordingMenu
        target={menu}
        playlists={isClips ? null : view.playlists}
        onClose={() => setMenu(null)}
        onDelete={remove}
        onPutBack={(recordings) => void putBack(recordings)}
        onSetInPlaylist={onSetInPlaylist}
        onNewPlaylist={onNewPlaylist}
        onWho={setAsking}
        onTrim={(recording) => void trim(recording)}
        onToCard={(recordings) => void toCard(recordings)}
        partOf={partOf}
        onConvert={(recordings, to) => void convert(recordings, to)}
        onExport={(recording) => void exportVideo(recording, partOf(recording))}
      />
      {deletingForGood && (
        <DeleteForGoodDialog
          recordings={deletingForGood}
          onClose={() => setDeletingForGood(null)}
          onDelete={() => {
            takeOut(deletingForGood);
            void trash.remove(deletingForGood.map((r) => r.path));
          }}
        />
      )}
      {asking && <OpponentDialog recordings={asking} onClose={() => setAsking(null)} onSave={(tag) => onSetOpponentTag(asking, tag)} />}
    </Box>
  );
}

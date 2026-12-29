import { useCallback, useEffect, useRef, useState } from "react";
import { Box } from "@mui/material";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { useChat } from "@/components/chat/useChat";
import { momentOf, type Mark } from "@/components/preview/marks";
import type { Part } from "@/components/preview/part";
import { partOfTry } from "@/components/preview/tries";
import { AddLessonDialog, type NewLesson } from "@/components/lessons/AddLessonDialog";
import { LessonView } from "@/components/lessons/LessonView";
import { partAround, placesIn } from "@/components/lessons/places";
import { useLessons } from "@/hooks/useLessons";
import type { LessonPlace } from "@/vite-env";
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
import { useGames } from "@/hooks/useGames";
import { useToCard } from "@/hooks/useToCard";
import type { Trash } from "@/hooks/useTrash";
import { say, sayProblem, sayWhenDone, setGoTo, goTo, type Place } from "@/components/messages/messages";
import { sayWithUndo, undoLast } from "@/undo";
import { DeleteForeverDialog } from "./DeleteForeverDialog";
import { EmptyTrash } from "./EmptyTrash";
import { GameList } from "./GameList";
import { GameMenu } from "./GameMenu";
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
  const [pickedIn, setPickedIn] = useState<Record<Source, Selection>>({ scenarios: NOTHING, clips: NOTHING, games: NOTHING, trash: NOTHING, ...lastState?.picked });
  const [hovered, setHovered] = useState<string | null>(null);
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [asking, setAsking] = useState<CardRecording[] | null>(null);
  /** From the Trash, once you say so. */
  const [deletingForever, setDeletingForever] = useState<CardRecording[] | null>(null);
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
  /** Games show their map, whichever one you go to. */
  const [isMap, setIsMap] = useState(false);
  const exportVideo = useExportVideo();
  const mine = useClips();
  const { games, isLoaded: hasReadGames, make } = useGames();
  const toCard = useToCard();
  const lessons = useLessons();
  /** The one that's open over the list of games. */
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [adding, setAdding] = useState<NewLesson | null>(null);
  const [goneTo, setGoneTo] = useState<LessonPlace | null>(null);
  const lesson = lessons.find((l) => l.id === lessonId) ?? null;
  /** Goes to them, wherever they are now. */
  const showThem = async (to: "scenarios" | "clips" | "games", [first, ...others]: string[]) => {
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
  const list: Source = source === "trash" && trash.items.length ? "trash" : under === "clips" && hasClips ? "clips" : under === "games" && (!hasReadGames || games.length || lesson) ? "games" : "scenarios";
  const isClips = list === "clips";
  const isGames = list === "games";
  const isTrash = list === "trash";
  const card = isTrash ? trash.items : isClips ? mine.clips : isGames ? (lesson && lesson.games.length + lesson.scenarios.length ? [...lesson.games, ...lesson.scenarios] : games) : view.card;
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
    setIsMap(false);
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
    setGoneTo(null);
  }, []);
  const stateNow = (): LastState => {
    // Nothing to say about a clip that isn't there yet.
    if (((isClips && !mine.isLoaded) || (isGames && !hasReadGames)) && lastState) return lastState;
    return {
      picked: { scenarios: pickedIn.scenarios, clips: pickedIn.clips, games: pickedIn.games, ...(!isTrash && { [list]: selection }) },
      source: isTrash ? "scenarios" : list,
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
        setTab((now) => (now === "clips" || now === "games" ? "scenarios" : now));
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
    else if (source === "trash") setSource(under === "clips" || under === "games" ? under : "scenarios");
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
    if (!recordings.length || isGames) return;
    if (isTrash) return setDeletingForever(recordings);
    takeOut(recordings);
    const what = recordings.length > 1 ? `${recordings.length} ${list}` : recordings[0].name;
    void (isClips ? mine.remove(recordings) : onDelete(recordings)).then((gone) => {
      if (!gone.length) return;
      const title = `Deleted ${gone.length < recordings.length ? `${gone.length} of ${what}` : what}`;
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
    const { to } = back[0];
    const there = back.filter((b) => b.to === to).map((b) => b.path);
    say({ title: `Restored ${back.length > 1 ? back.length : recordings[0].name}`, action: { label: "Show", run: () => void showThem(to, there) } });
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
    // It stops on what you were looking at, not on where it got to while the rest of it was read.
    const frame = isInPlayer ? frameRef.current : 0;
    if (!isInPlayer) select(recording.path);
    leave();
    if (tab === "chat") setTab("clips");
    const whole = await window.preview.get(recording.path, false, true);
    if (!whole.ok) return;
    const total = whole.scene.frames.length;
    const now = recording.trim ?? { from: 0, to: total };
    // What's picked on the timeline is a good guess at what to keep.
    const picked = isInPlayer && part ? { from: now.from + part.from, to: now.from + part.to } : now;
    setTrimming({ path: recording.path, total, from: picked, frame: now.from + frame });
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
      const has = (r: CardRecording) => r.path === place.about;
      void showThem(mine.clips.some(has) ? "clips" : games.some(has) ? "games" : "scenarios", [place.about]).then(() => setTab("chat"));
    };
  });
  useEffect(() => setGoTo((place) => goRef.current(place)), []);

  const exportOf = (recording: CardRecording) => {
    const picked = partOf(recording);
    if (recording.game && !picked) return say({ title: "Pick a part to export first", body: "Shift drag on the timeline" });
    void exportVideo(recording, picked);
  };
  const openLesson = (id: string | null) => {
    leave();
    setLessonId(id);
    // Start on the one they talked about.
    const first = lessons.find((l) => l.id === id)?.takeaways.flatMap((t) => t.places)[0];
    if (first) select(first.in);
  };
  const goToPlace = (place: LessonPlace) => {
    select(place.in);
    setGoneTo(place);
    void sendTo(place.in, partAround(place));
  };
  const takeToLesson = async (recordings: CardRecording[]) => {
    const { activeName, card: all } = view;
    const r = await window.lessons.add({ scenarios: recordings.map((x) => x.id), title: recordings.length === all.length && recordings.length > 1 ? activeName : recordings.length === 1 ? recordings[0].name : "" });
    if (!r.ok) return sayProblem("Could not start a lesson", r.error);
    openTab("games");
    openLesson(r.id);
  };
  const showsMap = isMap && isGames && Boolean(selected?.game);
  const turnMap = () => {
    if (!isGames || !selected?.game) return;
    // It carries on from where it was.
    if (!showsMap) setResume({ path: selected.path, frame: frameRef.current, isHeld: heldRef.current, part });
    setIsMap(!showsMap);
  };
  const goToOpening = (part: Part) => {
    if (!selected) return;
    setResume(null);
    void sendTo(selected.path, part);
  };
  const makeFrom = (to: "scenarios" | "clips", game: CardRecording) => void make(to, game, frameRef.current, partOf(game));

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
    games: { down: () => openTab("games") },
    ...(chosen.length > 0 && !trimming && !isTrash && !isGames && !chosen.some((r) => r.punish) && { convert: { down: () => void convert(chosen, isClips ? "scenarios" : "clips") } }),
    ...(isGames && { map: { down: turnMap } }),
    exportVideo: { down: () => selected && !trimming && exportOf(selected) },
  });

  return (
    <Box component="main" data-track-view="Playlists" sx={{ flex: 1, minHeight: 0, display: "flex", gap: "24px" }}>
      <Player
        recording={selected}
        link={{ lesson: lesson && isGames && selected ? placesIn(lesson, selected.path) : undefined, goTo: sentTo, mark, ghost, onLeave: leave, frameRef, heldRef, resume: trimming ? { frame: trimming.frame, isHeld: true, part: null } : resume, onPart: setPart, trimming: trimming?.from, map: showsMap ? { onGoTo: goToOpening, onClose: turnMap } : null }}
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
        onRename={isGames ? null : (name) => void rename(name)}
        deletes={chosen.length}
        onDelete={isGames ? null : () => remove(chosen)}
        onToCard={!isTrash && chosen.length && chosen.every((r) => r.punish) ? () => void toCard(chosen) : null}
        onMenu={openMenu}
        onMake={isGames && selected?.game ? (to) => makeFrom(to, selected) : null}
        hasPart={part !== null}
        onMap={turnMap}
      />
      <SidePanel tab={tab} onTab={openTab} view={view} source={source} trashCount={trash.items.length} isTrashOpen={source === "trash"} onTrash={openTrash} clipCount={mine.clips.length} gameCount={games.length} cardView={cardView} onCardView={setCardView} selectedCount={chosen.length}>
        {source === "trash" && !trash.items.length ? (
          <EmptyTrash />
        ) : source !== "trash" && tab === "clips" && mine.isLoaded && !mine.clips.length ? (
          <NoClips />
        ) : source !== "trash" && tab === "games" ? (
          lesson ? (
            <LessonView
              key={lesson.id}
              lesson={lesson}
              selected={isGames ? selected : null}
              goneTo={goneTo}
              onGoTo={goToPlace}
              onSelect={(path) => {
                leave();
                select(path);
              }}
              onBack={() => openLesson(null)}
              onAdd={() => setAdding({ to: lesson })}
              onShow={(made) => void showThem("scenarios", made)}
            />
          ) : games.length || hasReadGames ? (
            <GameList
              games={games}
              lessons={lessons}
              onLesson={openLesson}
              onAddLesson={(files) => setAdding({ files })}
              selected={isGames ? selected : null}
              onSelect={(path) => {
                leave();
                select(path);
              }}
              menuPath={menu?.recordings[0].path ?? null}
              onMenu={openMenu}
            />
          ) : null
        ) : tab !== "chat" ? (
          <CardList
            key={source === "trash" ? "trash" : tab}
            card={card}
            list={isClips || isTrash ? "" : view.activeName}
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
      <GameMenu
        target={menu?.recordings[0].game ? menu : null}
        playing={selected}
        hasPart={part !== null}
        onClose={() => setMenu(null)}
        onAsk={(game) => {
          select(game.path);
          openTab("chat");
        }}
        onMake={makeFrom}
        onExport={exportOf}
        onLesson={(game) => setAdding({ games: [game] })}
      />
      {adding && <AddLessonDialog start={adding} onClose={() => setAdding(null)} onAdded={openLesson} />}
      <RecordingMenu
        onLesson={(recordings) => void takeToLesson(recordings)}
        target={isGames ? null : menu}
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
      {deletingForever && (
        <DeleteForeverDialog
          recordings={deletingForever}
          onClose={() => setDeletingForever(null)}
          onDelete={() => {
            takeOut(deletingForever);
            void trash.remove(deletingForever.map((r) => r.path));
          }}
        />
      )}
      {asking && <OpponentDialog recordings={asking} onClose={() => setAsking(null)} onSave={(tag) => onSetOpponentTag(asking, tag)} />}
    </Box>
  );
}

import { useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, IconButton, Menu, MenuItem, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import NotesIcon from "@mui/icons-material/Notes";
import RefreshIcon from "@mui/icons-material/Refresh";
import StarOutlineIcon from "@mui/icons-material/StarOutline";
import { DpadIcon } from "@/components/controls/Dpad";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import { say, sayProblem } from "@/components/messages/messages";
import { shortDate, withoutDate } from "@/components/playlists/dateGroups";
import { clock } from "@/components/preview/clock";
import { sayWithUndo } from "@/undo";
import { CONTROL, FIELD, FOCUS, FOCUS_BLUE, HOVER, LINE, QUIET, RADIUS, SIZE, TEXT, picked } from "@/theme/tokens";
import type { CardRecording, Lesson, LessonPlace, LessonTakeaway } from "@/vite-env";
import { scenarioCount } from "./places";
import { Transcript } from "./Transcript";
import { Whistle } from "./Whistle";

type LessonViewProps = {
  lesson: Lesson;
  /** The one in the player, and the place it was sent to. */
  selected: CardRecording | null;
  goneTo: LessonPlace | null;
  onGoTo: (place: LessonPlace) => void;
  onSelect: (path: string) => void;
  onBack: () => void;
  onAdd: () => void;
  /** Goes to scenarios that were made from it. */
  onShow: (paths: string[]) => void;
};

const isSame = (a: LessonPlace | null, b: LessonPlace) => a !== null && a.in === b.in && a.frame === b.frame;
const row = { width: "calc(100% + 16px)", minHeight: 44, justifyContent: "flex-start", textAlign: "left", borderRadius: RADIUS.small, fontSize: SIZE.aside, color: QUIET, px: "8px", mx: "-8px", "&:hover": { bgcolor: HOVER }, "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "-2px" } } as const;

/** One lesson: the few things to work on, where each one happened, and everything else a click away. */
export function LessonView({ lesson, selected, goneTo, onGoTo, onSelect, onBack, onAdd, onShow }: LessonViewProps) {
  const [showsMore, setShowsMore] = useState(false);
  /** Reading what was said, with these lines of it pointed out. */
  const [reading, setReading] = useState<LessonTakeaway["lines"] | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; takeaway?: LessonTakeaway } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [isMaking, setIsMaking] = useState(false);
  const { takeaways } = lesson;
  const main = takeaways.filter((t) => t.isMain);
  const more = takeaways.filter((t) => !t.isMain);
  const recordings = [...lesson.games, ...lesson.scenarios];
  const count = scenarioCount(lesson);
  const change = (next: LessonTakeaway[]) => window.lessons.setTakeaways(lesson.id, next);
  const edit = (id: string, to: Partial<LessonTakeaway>) => void change(takeaways.map((t) => (t.id === id ? { ...t, ...to } : t)));
  const pick = (action: () => void) => () => {
    setMenu(null);
    action();
  };
  const remove = (t: LessonTakeaway) => {
    void change(takeaways.filter((x) => x !== t));
    sayWithUndo({ title: `Took out ${t.text}` }, () => change(takeaways));
  };
  const removeLesson = () => {
    onBack();
    void window.lessons.setDeleted(lesson.id, true);
    sayWithUndo({ title: `Deleted ${lesson.title || "the lesson"}` }, () => window.lessons.setDeleted(lesson.id, false));
  };
  const make = async () => {
    if (lesson.made.length) return onShow(lesson.made);
    setIsMaking(true);
    const r = await window.lessons.makeScenarios(lesson.id);
    setIsMaking(false);
    if (!r.ok) return sayProblem("Could not make the scenarios", r.error);
    say({ title: `Saved ${r.paths.length} ${r.paths.length === 1 ? "scenario" : "scenarios"} from ${lesson.title || "the lesson"}`, action: { label: "Show", run: () => onShow(r.paths) } });
  };
  /** Which recording it's in only has to be said when there are more of them. */
  const labelOf = (p: LessonPlace) => {
    const r = recordings.find((x) => x.path === p.in);
    if (!r) return null;
    const [, stage] = r.name.split(" ");
    return r.game ? `${lesson.games.length > 1 && stage ? `${stage} ` : ""}${clock(p.frame)}` : withoutDate(r.name);
  };

  const takeawayRow = (t: LessonTakeaway) => (
    <Box
      key={t.id}
      onContextMenu={(e) => {
        e.preventDefault();
        setMenu({ x: e.clientX, y: e.clientY, takeaway: t });
      }}
      data-testid="takeaway"
      sx={{ py: "13px", borderTop: `1px solid ${LINE}`, "&:hover .more, .more:focus-visible": { opacity: 1 } }}
    >
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
        {editing === t.id ? (
          <Box
            component="textarea"
            aria-label="Takeaway"
            autoFocus
            defaultValue={t.text}
            rows={2}
            onBlur={(e: React.FocusEvent<HTMLTextAreaElement>) => {
              setEditing(null);
              const text = e.target.value.trim();
              if (text && text !== t.text) edit(t.id, { text });
            }}
            onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
              if (e.key === "Escape") e.currentTarget.value = t.text;
              if (e.key === "Enter" || e.key === "Escape") {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            sx={{ flex: 1, resize: "none", p: "6px 8px", m: "-7px 0 -7px -9px", border: `1px solid ${LINE}`, borderRadius: RADIUS.small, bgcolor: FIELD, color: TEXT, font: `500 ${SIZE.aside}px/22px "DM Sans", system-ui, sans-serif`, ...FOCUS }}
          />
        ) : (
          <Box sx={{ flex: 1, minWidth: 0, fontSize: SIZE.aside, lineHeight: "22px", fontWeight: 500, color: TEXT, textWrap: "pretty" }}>{t.text}</Box>
        )}
        <IconButton className="more" size="small" aria-label={`More for ${t.text}`} onClick={(e) => setMenu({ x: e.clientX, y: e.clientY, takeaway: t })} sx={{ my: "-4px", opacity: 0, color: QUIET }}>
          <MoreHorizIcon sx={{ fontSize: 20 }} />
        </IconButton>
      </Box>
      {t.places.some((p) => labelOf(p)) && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: "7px", mt: "9px" }}>
          {t.places.map((p) => {
            const label = labelOf(p);
            const isHere = isSame(goneTo, p);
            return (
              label && (
                <Tooltip describeChild key={`${p.in} ${p.frame}`} title={isHere ? "" : p.said}>
                  <ButtonBase data-track="Lesson: go to a place" aria-pressed={isHere} onClick={() => onGoTo(p)} sx={{ height: 30, px: "10px", borderRadius: RADIUS.small, border: `1px solid ${LINE}`, fontSize: SIZE.body, color: TEXT, fontVariantNumeric: "tabular-nums", ...picked(isHere), ...(isHere && { borderColor: "transparent" }), ...FOCUS }}>
                    {label}
                  </ButtonBase>
                </Tooltip>
              )
            );
          })}
        </Box>
      )}
    </Box>
  );
  const link = (text: string, onClick: () => void, track: string, isOpen = false) => (
    <Box sx={{ borderTop: `1px solid ${LINE}`, py: "3px" }}>
      <ButtonBase data-track={track} onClick={onClick} sx={row}>
        {text}
        <ArrowForwardIosIcon sx={{ ml: "auto", fontSize: 13, transform: isOpen ? "rotate(90deg)" : undefined }} />
      </ButtonBase>
    </Box>
  );
  const note = (text: React.ReactNode, action?: React.ReactNode) => (
    <Box role="status" sx={{ py: "16px", borderTop: `1px solid ${LINE}`, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "12px", fontSize: SIZE.aside, lineHeight: "23px", color: QUIET, textWrap: "pretty" }}>
      {text}
      {action}
    </Box>
  );

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <Box sx={{ flex: "none", height: 46, display: "flex", alignItems: "center", gap: "8px" }}>
        <IconButton aria-label={reading ? "Back to the lesson" : "Back to Games"} data-track="Lesson: back" size="small" onClick={() => (reading ? setReading(null) : onBack())} sx={{ ml: "-6px", color: QUIET }}>
          <ArrowBackIcon sx={{ fontSize: 20 }} />
        </IconButton>
        <Whistle size={20} />
        <Box component="h2" title={`${lesson.title || "Lesson"}, ${shortDate(lesson.at)}`} sx={{ flex: 1, minWidth: 0, m: 0, fontSize: SIZE.aside, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {lesson.title || "Lesson"}
        </Box>
        <IconButton aria-label="More for this lesson" size="small" onClick={(e) => setMenu({ x: e.clientX, y: e.clientY })} sx={{ mr: "-6px", color: QUIET }}>
          <MoreHorizIcon sx={{ fontSize: 20 }} />
        </IconButton>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", mx: "-11px", px: "11px" }}>
        {reading ? (
          <Transcript id={lesson.id} lit={reading} />
        ) : (
          <>
            {lesson.isReading &&
              note(
                <Box sx={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <CircularProgress size={18} />
                  Going through it. An hour takes a few minutes.
                </Box>,
                <Button size="small" onClick={() => void window.lessons.stop(lesson.id)} sx={{ ml: "-8px", color: QUIET }}>
                  Stop
                </Button>,
              )}
            {!lesson.isReading && lesson.problem && note(<Box sx={{ color: "error.light" }}>{lesson.problem}</Box>, <Button variant="outlined" onClick={() => void window.lessons.read(lesson.id)}>Try again</Button>)}
            {!lesson.hasTranscript && note("After the lesson, add the transcript to get what to work on.", <Button variant="outlined" data-track="Lesson: add the transcript" onClick={onAdd}>Add the transcript</Button>)}
            {lesson.hasTranscript && !lesson.isRead && !lesson.isReading && !lesson.problem && (lesson.canRead
              ? note("Claude can go through it for what to work on.", <Button variant="outlined" data-track="Lesson: read" onClick={() => void window.lessons.read(lesson.id)}>Go through it</Button>)
              : note("To get what to work on out of it, Claude has to answer in the Chat tab here. The Claude app can't do this one."))}
            {lesson.who && !lesson.isReading && (
              <Box sx={{ py: "14px", borderTop: `1px solid ${LINE}` }}>
                <Box sx={{ mb: "10px", fontSize: SIZE.aside, fontWeight: 500 }}>Which one is you?</Box>
                {([lesson.who.you, lesson.who.coach] as const).map((quote) => (
                  <ButtonBase key={quote} data-track="Lesson: say who I am" onClick={() => void window.lessons.read(lesson.id, quote)} sx={{ display: "block", width: "100%", textAlign: "left", p: "10px 12px", mb: "8px", border: `1px solid ${LINE}`, borderRadius: RADIUS.control, fontSize: SIZE.body, lineHeight: "20px", color: TEXT, "&:hover": { bgcolor: HOVER }, ...FOCUS }}>
                    “{quote}”
                  </ButtonBase>
                ))}
              </Box>
            )}
            {main.map(takeawayRow)}
            {more.length > 0 && link(`${more.length} more`, () => setShowsMore(!showsMore), "Lesson: more", showsMore)}
            {showsMore && more.map(takeawayRow)}
            {lesson.hasTranscript && link("Everything that was said", () => setReading([]), "Lesson: read the transcript")}
            {(!lesson.isRead || lesson.scenarios.length > 0 || lesson.games.length > 1) && recordings.length > 0 && (
              <Box sx={{ borderTop: `1px solid ${LINE}`, py: "6px" }}>
                {recordings.map((r) => (
                  <ButtonBase key={r.path} data-track="Lesson: play one" aria-current={r.path === selected?.path} onClick={() => onSelect(r.path)} sx={{ ...row, gap: "10px", color: TEXT, ...picked(r.path === selected?.path) }}>
                    {r.opponent !== null && <CharacterIcon ckind={r.opponent} costume={r.opponentCostume} size={18} />}
                    {withoutDate(r.name)}
                    {r.game && (
                      <Box component="span" sx={{ ml: "auto", fontSize: SIZE.small, color: QUIET, fontVariantNumeric: "tabular-nums" }}>
                        {clock(r.game.length)}
                      </Box>
                    )}
                  </ButtonBase>
                ))}
              </Box>
            )}
          </>
        )}
      </Box>
      {!reading && count > 0 && (
        <Tooltip describeChild title={lesson.made.length ? "They're in a playlist named after the lesson" : "One for each place, a few seconds before it, in a playlist named after the lesson"}>
          <ButtonBase data-track="Lesson: make scenarios" disabled={isMaking} onClick={() => void make()} sx={{ flex: "none", height: CONTROL, mt: "8px", mb: "3px", gap: "9px", border: `1px solid ${LINE}`, borderRadius: RADIUS.control, fontSize: SIZE.body, fontWeight: 600, "&:hover": { bgcolor: HOVER }, "&.Mui-disabled": { opacity: 0.5 }, ...FOCUS }}>
            <DpadIcon />
            {lesson.made.length ? `Show ${lesson.made.length} ${lesson.made.length === 1 ? "scenario" : "scenarios"}` : `${isMaking ? "Making" : "Make"} ${count} ${count === 1 ? "scenario" : "scenarios"}`}
          </ButtonBase>
        </Tooltip>
      )}
      <Menu open={Boolean(menu)} onClose={() => setMenu(null)} anchorReference="anchorPosition" anchorPosition={menu ? { left: menu.x, top: menu.y } : undefined} transitionDuration={0} slotProps={{ paper: { sx: { minWidth: 220 } } }}>
        {menu?.takeaway
          ? [
              menu.takeaway.lines.length > 0 && (
                <MenuItem key="said" onClick={pick(() => setReading(menu.takeaway!.lines))}>
                  <NotesIcon sx={{ fontSize: 20 }} />
                  Show what was said
                </MenuItem>
              ),
              <MenuItem key="edit" onClick={pick(() => setEditing(menu.takeaway!.id))}>
                <EditOutlinedIcon sx={{ fontSize: 20 }} />
                Edit
              </MenuItem>,
              <MenuItem key="main" onClick={pick(() => edit(menu.takeaway!.id, { isMain: !menu.takeaway!.isMain }))}>
                <StarOutlineIcon sx={{ fontSize: 20 }} />
                {menu.takeaway.isMain ? "Move to the others" : "Work on this one"}
              </MenuItem>,
              <MenuItem key="remove" onClick={pick(() => remove(menu.takeaway!))}>
                <DeleteOutlineIcon sx={{ fontSize: 20 }} />
                Take it out
              </MenuItem>,
            ]
          : [
              <MenuItem key="add" onClick={pick(onAdd)}>
                <AddIcon sx={{ fontSize: 20 }} />
                Add replays or scenarios…
              </MenuItem>,
              lesson.hasTranscript && lesson.canRead && (
                <MenuItem key="again" onClick={pick(() => void window.lessons.read(lesson.id))}>
                  <RefreshIcon sx={{ fontSize: 20 }} />
                  Go through it again
                </MenuItem>
              ),
              <MenuItem key="delete" onClick={pick(removeLesson)}>
                <DeleteOutlineIcon sx={{ fontSize: 20 }} />
                Delete
              </MenuItem>,
            ]}
      </Menu>
    </Box>
  );
}

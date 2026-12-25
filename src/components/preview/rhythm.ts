/** A scenario's inputs as a rhythm: what was pressed when, and what's been changed to practice it. Pure, so it's unit-tested. */
import type { ControllerInput } from "@/vite-env";

export type Row = "stick" | "press";
export type Note = {
  /** Stays the same for the same input, so changes can be saved against it. */
  id: string;
  row: Row;
  /** What it shows: a letter, or an arrow for the stick and C-stick. */
  glyph: string;
  isCStick?: boolean;
  /** The frame it really was on, counted from the start of the clip. */
  was: number;
  at: number;
  isOut: boolean;
  isAdded: boolean;
};

/** Changes to a scenario's rhythm, by note id. */
export type RhythmEdits = {
  moved: Record<string, number>;
  out: string[];
  added: { id: string; row: Row; glyph: string; at: number }[];
};
export const NO_EDITS: RhythmEdits = { moved: {}, out: [], added: [] };
export const isEdited = (e: RhythmEdits) => Object.keys(e.moved).length + e.out.length + e.added.length > 0;

/** Part of a clip, from its first frame up to but not including `to`. */
export type Part = { from: number; to: number };
export const MIN_PART = 10;

/** Button bits as in Controller.tsx. */
const BUTTONS: [string, number][] = [["A", 0x40], ["B", 0x20], ["X", 0x10], ["Y", 0x08], ["Z", 0x01], ["L", 0x04], ["R", 0x02]];
const DIGITAL_TRIGGER = 0x06;
const Z = 0x01;
/** Out of 80: Melee's own deadzone, and far enough for the C-stick to do something. */
const STICK_FROM = 23;
const C_STICK_FROM = 53;
/** Out of 140: where a shield comes out. */
const TRIGGER_FROM = 43;
/** A direction the stick only passes through on its way somewhere isn't one you play. */
const STICK_STAYS = 3;
const ARROWS = ["→", "↗", "↑", "↖", "←", "↙", "↓", "↘"];

const direction = (x: number, y: number, from: number): string | null =>
  Math.hypot(x, y) < from ? null : ARROWS[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8];

export function notesFrom(inputs: (ControllerInput | null)[]): Note[] {
  const notes: Note[] = [];
  const add = (row: Row, glyph: string, at: number, isCStick = false) =>
    notes.push({ id: `${isCStick ? "c" : row}${glyph}${at}`, row, glyph, at, was: at, isOut: false, isAdded: false, ...(isCStick && { isCStick }) });
  const sticks = inputs.map((i) => (i ? direction(i[1], i[2], STICK_FROM) : null));
  let last: string | null = null;
  inputs.forEach((input, at) => {
    const before = inputs[at - 1];
    if (!input) return;
    const [buttons, , , cx, cy, trigger] = input;
    for (const [name, bit] of BUTTONS) if (buttons & bit && !((before?.[0] ?? 0) & bit)) add("press", name, at);
    const c = direction(cx, cy, C_STICK_FROM);
    if (c && c !== (before ? direction(before[3], before[4], C_STICK_FROM) : null)) add("press", c, at, true);
    // A light press. Z does one too, and the end of a full one is still going through it.
    if (trigger >= TRIGGER_FROM && (before?.[5] ?? 0) < TRIGGER_FROM && !(buttons & (DIGITAL_TRIGGER | Z))) add("press", "L", at);
    const dir = sticks[at];
    if (dir === null) last = null;
    else if (dir !== last && sticks.slice(at, at + STICK_STAYS).every((d) => d === dir)) {
      add("stick", dir, at);
      last = dir;
    }
  });
  return notes;
}

export function withEdits(notes: Note[], edits: RhythmEdits): Note[] {
  const own = notes.map((n) => ({ ...n, at: edits.moved[n.id] ?? n.at, isOut: edits.out.includes(n.id) }));
  const added = edits.added.map((a) => ({ ...a, was: a.at, isOut: false, isAdded: true }));
  return [...own, ...added];
}

export function moveNote(edits: RhythmEdits, note: Note, at: number): RhythmEdits {
  if (note.isAdded) return { ...edits, added: edits.added.map((a) => (a.id === note.id ? { ...a, at } : a)) };
  const { [note.id]: _, ...others } = edits.moved;
  return { ...edits, moved: at === note.was ? others : { ...others, [note.id]: at } };
}

/** Leaves it out, or brings it back. One you added is just gone. */
export function toggleNote(edits: RhythmEdits, note: Note): RhythmEdits {
  if (note.isAdded) return { ...edits, added: edits.added.filter((a) => a.id !== note.id) };
  return { ...edits, out: note.isOut ? edits.out.filter((id) => id !== note.id) : [...edits.out, note.id] };
}

export function addNote(edits: RhythmEdits, row: Row, glyph: string, at: number): RhythmEdits {
  const next = Math.max(0, ...edits.added.map((a) => Number(a.id.slice(1)))) + 1;
  return { ...edits, added: [...edits.added, { id: `+${next}`, row, glyph, at }] };
}

const NAMES: Record<string, string> = { "→": "right", "↗": "up and right", "↑": "up", "↖": "up and left", "←": "left", "↙": "down and left", "↓": "down", "↘": "down and right" };
export const nameOf = (n: Pick<Note, "glyph" | "isCStick">) => (NAMES[n.glyph] ? `${n.isCStick ? "C-stick" : "Stick"} ${NAMES[n.glyph]}` : n.glyph);

/** How far it is from where it really was. */
export function changeOf(n: Note): string {
  if (n.isAdded) return "added";
  const by = n.at - n.was;
  if (by === 0) return "where it was";
  return `${Math.abs(by)} frame${Math.abs(by) === 1 ? "" : "s"} ${by < 0 ? "earlier" : "later"}`;
}

/** The part between two frames, whichever way it was dragged; null when it's too short to mean it. */
export function partBetween(a: number, b: number, count: number): Part | null {
  const from = Math.max(0, Math.min(a, b));
  const to = Math.min(count, Math.max(a, b) + 1);
  return to - from < MIN_PART ? null : { from, to };
}

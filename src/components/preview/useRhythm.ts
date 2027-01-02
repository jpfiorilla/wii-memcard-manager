/** The changes to one scenario's rhythm, kept between visits. */
import { useMemo, useState } from "react";
import type { Scene } from "@/vite-env";
import { NO_EDITS, isEdited, notesFrom, withEdits, type RhythmEdits } from "./rhythm";
import type { Part } from "./part";

type Saved = { edits: RhythmEdits; part: Part | null };
const keyFor = (id: string) => `rhythm.${id}`;

function load(id: string): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(id)) ?? "null") as Partial<Saved> | null;
    return { edits: { ...NO_EDITS, ...saved?.edits }, part: saved?.part ?? null };
  } catch {
    return { edits: NO_EDITS, part: null };
  }
}

function store(id: string, saved: Saved) {
  if (isEdited(saved.edits)) localStorage.setItem(keyFor(id), JSON.stringify(saved));
  else localStorage.removeItem(keyFor(id));
}

export function useRhythm(id: string | undefined, scene: Scene) {
  const [edits, setEdits] = useState(() => (id ? load(id).edits : NO_EDITS));
  const own = useMemo(() => notesFrom(scene.frames.map((f) => f.inputs?.[0] ?? null)), [scene]);
  const notes = useMemo(() => withEdits(own, edits), [own, edits]);
  /** The part it was last worked on in goes with it. */
  const change = (next: RhythmEdits, part: Part | null) => {
    setEdits(next);
    if (id) store(id, { edits: next, part });
  };
  return { notes, edits, change };
}

export const savedPart = (id: string | undefined): Part | null => (id ? load(id).part : null);
